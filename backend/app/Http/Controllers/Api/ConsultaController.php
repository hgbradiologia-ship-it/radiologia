<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreConsultaRequest;
use App\Http\Requests\UpdateConsultaRequest;
use App\Models\Consulta;
use App\Models\Especialidade;
use App\Models\MedicoHorario;
use App\Models\Hospital;
use App\Models\SolicitacaoExameLaboratorio;
use App\Models\VagaExtra;
use App\Services\SmsService;
use App\Services\RupeService;
use App\Services\ConsultaService;
use App\Traits\PreparaDadosPdf;
use App\Traits\Auditable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Carbon\Carbon;
use Barryvdh\DomPDF\Facade\Pdf;

class ConsultaController extends Controller
{
    use PreparaDadosPdf, Auditable;

    protected $consultaService;

    public function __construct(ConsultaService $consultaService)
    {
        $this->consultaService = $consultaService;
    }

    public function index(Request $request)
    {
        try {
            // Cancelar automaticamente consultas agendadas com data passada
            $this->cancelarConsultasAgendadasVencidas();
            
            // Carregar relacionamentos de forma otimizada
            // IMPORTANTE: Cada consulta deve ter seus próprios exames solicitados isolados
            $query = Consulta::with([
                'paciente:id,nome,nif,email,telefone',
                'medico:id,nome,especialidade,crm,hospital_id',
                'medico.hospital:id,nome,tipo',
                'sala:id,nome',
                'hospital:id,nome,tipo',
                'hospitalDestino:id,nome,tipo',
                'campanhas' => function($q) {
                    $q->select('campanhas.id', 'campanhas.nome', 'campanhas.tipo', 'campanhas.especialidade', 'campanhas.status')
                      ->withPivot('atendida_na_campanha', 'hospital_criador_id');
                },
                // Carregar exames solicitados - cada consulta tem seus próprios exames (filtrados por consulta_id)
                'solicitacoesExames.exame',
                'solicitacoesExames.medicoSolicitante'
            ]);

            // Se o usuário for gestor, filtrar apenas consultas do seu hospital municipal
            $user = auth()->user();
            
            // Se não houver usuário autenticado, retornar erro 401
            if (!$user) {
                return $this->unauthorizedResponse('Não autenticado.');
            }
        
        if ($user->isAdminMaster()) {
            // Não aplicar filtro - admin_master vê tudo
        } elseif ($user->isGestor() && $user->hospital_id) {
            $query->where('hospital_id', $user->hospital_id);
        } elseif ($user->isAdminOnly()) {
            // Admin normal vê apenas consultas do seu hospital
            // Consultas relacionadas ao hospital do admin:
            // 1. O hospital_destino_id da consulta é o hospital do admin, OU
            // 2. O hospital_id da consulta é o hospital do admin
            // IMPORTANTE: Não considerar o hospital do médico, apenas o hospital da consulta
            if ($user->hospital_id) {
                $query->where(function($q) use ($user) {
                    $q->where('hospital_destino_id', $user->hospital_id)
                      ->orWhere('hospital_id', $user->hospital_id);
                });
            }
            // Se admin não tem hospital_id, não vê nenhuma consulta (segurança)
        } elseif ($user->role === 'atendente' && $user->hospital_id) {
            // Atendente vê apenas consultas do seu hospital
            $query->where('hospital_id', $user->hospital_id);
        } elseif ($user->isMedico() && $user->medico_id) {
            // Médico vê apenas suas consultas do hospital selecionado
            $query->where('medico_id', $user->medico_id);
            if ($user->hospital_id) {
                // Filtrar por hospital selecionado (pode ser hospital_id ou hospital_destino_id)
                $query->where(function($q) use ($user) {
                    $q->where('hospital_id', $user->hospital_id)
                      ->orWhere('hospital_destino_id', $user->hospital_id);
                });
            }
        }

        if ($request->has('status')) {
            $query->where('status', $request->status);
        }

        if ($request->has('data')) {
            $query->whereDate('data_consulta', $request->data);
        }

        // Filtro por intervalo de datas
        if ($request->has('data_inicio')) {
            $query->whereDate('data_consulta', '>=', $request->data_inicio);
        }

        if ($request->has('data_fim')) {
            $query->whereDate('data_consulta', '<=', $request->data_fim);
        }

        // Filtro por estado do RUPE
        if ($request->has('estado_rupe')) {
            if ($request->estado_rupe === 'sem_rupe') {
                // Consultas sem RUPE gerado
                $query->where(function($q) {
                    $q->where('rupe_gerado', false)
                      ->orWhereNull('rupe_gerado')
                      ->orWhere('numero_rupe', '')
                      ->orWhereNull('numero_rupe');
                });
            } else {
                // Consultas com RUPE no estado especificado
                $query->where('estado_rupe', $request->estado_rupe)
                      ->where(function($q) {
                          $q->where('rupe_gerado', true)
                            ->orWhereNotNull('numero_rupe');
                      });
            }
        }

        if ($request->has('medico_id')) {
            $query->where('medico_id', $request->medico_id);
        }

        if ($request->has('paciente_id')) {
            $query->where('paciente_id', $request->paciente_id);
        }

        if ($request->has('tipo_consulta')) {
            $query->where('tipo_consulta', $request->tipo_consulta);
        }

        // Excluir tipos específicos (ex: excluir consultas de urgência do módulo normal)
        if ($request->has('excluir_tipo')) {
            $query->where('tipo_consulta', '!=', $request->excluir_tipo);
        }

        if ($request->has('search')) {
            $search = $request->search;
            $query->where(function($q) use ($search) {
                $q->where('tipo_consulta', 'like', "%{$search}%")
                  ->orWhereHas('paciente', function($q) use ($search) {
                      $q->where('nome', 'like', "%{$search}%")
                        ->orWhere('nif', 'like', "%{$search}%");
                  })
                  ->orWhereHas('medico', function($q) use ($search) {
                      $q->where('nome', 'like', "%{$search}%");
                  });
            });
        }

            // Filtro por origem (Portal vs Hospital)
            // Portal não é um hospital, é apenas a origem (site) indicada por agendada_online = true
            if ($request->has('origem') && $request->origem !== 'todos') {
                if ($request->origem === 'portal') {
                    // Portal = consultas agendadas pelo site (agendada_online = true)
                    $query->where('agendada_online', true);
                } elseif ($request->origem === 'municipal' || $request->origem === 'hospital') {
                    // Hospital = consultas agendadas diretamente no hospital (agendada_online = false)
                    $query->where('agendada_online', false);
                }
            }

        // Se o usuário for médico, filtrar consultas agendadas, confirmadas e realizadas do médico
        // Médicos podem ver agendadas mas não podem atendê-las (só confirmadas ou realizadas)
        if ($user->isMedico() && $user->medico_id) {
            $query->where('medico_id', $user->medico_id)
                  ->whereIn('status', ['agendada', 'confirmada', 'realizada']);
        }

        // Se o usuário for contabilista, filtrar apenas consultas agendadas e confirmadas do seu hospital
        // SEM filtro de 2 dias - contabilista vê todas as consultas agendadas e confirmadas do seu hospital
        if (method_exists($user, 'isContabilista') && $user->isContabilista() && $user->hospital_id) {
            $query->whereIn('status', ['agendada', 'confirmada'])
                  ->where(function($q) use ($user) {
                      // Consultas do hospital do contabilista
                      // IMPORTANTE: Não considerar o hospital do médico, apenas o hospital da consulta
                      $q->where('hospital_id', $user->hospital_id)
                        ->orWhere('hospital_destino_id', $user->hospital_id);
                  });
        }

        // Se não for solicitado especificamente consultas de campanha, excluir consultas que estão em campanhas
        if (!$request->has('incluir_campanhas') || $request->incluir_campanhas !== 'true') {
            // Se for solicitado apenas consultas de campanha, mostrar apenas essas
            if ($request->has('apenas_campanhas') && $request->apenas_campanhas === 'true') {
                $query->whereHas('campanhas');
            } else {
                // Caso contrário, excluir consultas de campanha da listagem normal
                $query->whereDoesntHave('campanhas');
            }
        }

        // Paginação
        $perPage = $request->get('per_page', 5);
            // Limitar per_page máximo para evitar problemas de memória
            if ($perPage > 1000) {
                $perPage = 1000;
            }
            
        $consultas = $query->orderBy('data_consulta', 'desc')
            ->orderBy('hora_consulta', 'asc')
            ->paginate($perPage);

            // Serializar manualmente para garantir que todos os relacionamentos sejam incluídos
            $data = $consultas->items();
            $serializedData = [];
            
            foreach ($data as $consulta) {
                try {
                    // Garantir que o relacionamento hospital está carregado para calcular origem
                    if (!$consulta->relationLoaded('hospital') && $consulta->hospital_id) {
                        $consulta->load('hospital');
                    }
                    
                    // Garantir que o relacionamento hospitalDestino está carregado
                    if (!$consulta->relationLoaded('hospitalDestino') && $consulta->hospital_destino_id) {
                        $consulta->load('hospitalDestino');
                    }
                    
                    // Garantir que o relacionamento campanhas está carregado (com pivot)
                    if (!$consulta->relationLoaded('campanhas')) {
                        $consulta->load(['campanhas' => function($q) {
                            $q->select('campanhas.id', 'campanhas.nome', 'campanhas.tipo', 'campanhas.especialidade', 'campanhas.status')
                              ->withPivot('atendida_na_campanha', 'hospital_criador_id');
                        }]);
                    }
                    
                    // Calcular origem de forma segura
                    $origem = 'Não especificado';
                    try {
                        $origem = $consulta->origem;
                    } catch (\Exception $e) {
                        // Se houver erro ao calcular origem, usar fallback
                        if ($consulta->agendada_online) {
                            $origem = 'Portal';
                        } elseif ($consulta->hospital) {
                            $origem = $consulta->hospital->nome;
                        }
                    }
                    
                    // Calcular is_agendada_portal de forma segura
                    $isAgendadaPortal = false;
                    try {
                        $isAgendadaPortal = $consulta->isAgendadaPortal();
                    } catch (\Exception $e) {
                        $isAgendadaPortal = $consulta->agendada_online === true;
                    }
                    
                    $item = [
                        'id' => $consulta->id,
                        'paciente_id' => $consulta->paciente_id,
                        'medico_id' => $consulta->medico_id,
                        'hospital_id' => $consulta->hospital_id,
                        'hospital_destino_id' => $consulta->hospital_destino_id,
                        'sala_id' => $consulta->sala_id,
                        'data_consulta' => $consulta->data_consulta?->format('Y-m-d'),
                        'hora_consulta' => $consulta->hora_consulta,
                        'tipo_consulta' => $consulta->tipo_consulta,
                        'status' => $consulta->status,
                        'agendada_online' => $consulta->agendada_online,
                        'consulta_online' => $consulta->consulta_online,
                        'link_videoconferencia' => $consulta->link_videoconferencia,
                        'sala_videoconferencia' => $consulta->sala_videoconferencia,
                        'observacoes' => $consulta->observacoes,
                        'origem' => $origem, // Portal ou Municipal
                        'is_agendada_portal' => $isAgendadaPortal,
                        'rupe_gerado' => $consulta->rupe_gerado ?? false,
                        'numero_rupe' => $consulta->numero_rupe ?? null,
                        'numero_dc' => $consulta->numero_dc ?? null,
                        'valor_rupe' => $consulta->valor_rupe ?? null,
                        'codigo_imposto_rupe' => $consulta->codigo_imposto_rupe ?? null,
                        'data_vencimento_rupe' => ($consulta->data_vencimento_rupe && $consulta->data_vencimento_rupe instanceof \Carbon\Carbon) ? $consulta->data_vencimento_rupe->format('Y-m-d') : ($consulta->data_vencimento_rupe ? $consulta->data_vencimento_rupe : null),
                        'rupe_pago' => $consulta->rupe_pago ?? false,
                        'estado_rupe' => $consulta->estado_rupe ?? null,
                        'estado_rupe_descricao' => $consulta->estado_rupe_descricao ?? null,
                        'data_geracao_rupe' => ($consulta->data_geracao_rupe && $consulta->data_geracao_rupe instanceof \Carbon\Carbon) ? $consulta->data_geracao_rupe->format('Y-m-d H:i:s') : ($consulta->data_geracao_rupe ? $consulta->data_geracao_rupe : null),
                        // Campos de anamnese
                        'queixa_principal' => $consulta->queixa_principal ?? null,
                        'historia_doenca_atual' => $consulta->historia_doenca_atual ?? null,
                        'historia_patologica_pregressa' => $consulta->historia_patologica_pregressa ?? null,
                        'historia_familiar' => $consulta->historia_familiar ?? null,
                        'historia_social' => $consulta->historia_social ?? null,
                        'exame_fisico' => $consulta->exame_fisico ?? null,
                        'pressao_arterial' => $consulta->pressao_arterial ?? null,
                        'frequencia_cardiaca' => $consulta->frequencia_cardiaca ?? null,
                        'frequencia_respiratoria' => $consulta->frequencia_respiratoria ?? null,
                        'temperatura' => $consulta->temperatura ?? null,
                        'peso' => $consulta->peso ?? null,
                        'altura' => $consulta->altura ?? null,
                        'diagnostico' => $consulta->diagnostico ?? null,
                        'conduta' => $consulta->conduta ?? null,
                        'prescricao' => $consulta->prescricao ?? null,
                        'exames_complementares' => $consulta->exames_complementares ?? null,
                        // Campos específicos por especialidade (Cardiologia, etc)
                        'fatores_risco' => $consulta->fatores_risco ?? null,
                        'saturacao_oxigenio' => $consulta->saturacao_oxigenio ?? null,
                        'ritmo_cardiaco' => $consulta->ritmo_cardiaco ?? null,
                        'sopros' => $consulta->sopros ?? null,
                        'edema' => $consulta->edema ?? null,
                        'pulso_periferico' => $consulta->pulso_periferico ?? null,
                    ];

                // Incluir paciente se existir
                if ($consulta->paciente) {
                    $item['paciente'] = [
                        'id' => $consulta->paciente->id,
                        'nome' => $consulta->paciente->nome,
                        'nif' => $consulta->paciente->nif,
                        'email' => $consulta->paciente->email,
                        'telefone' => $consulta->paciente->telefone,
                    ];
                }

                // Incluir médico se existir
                if ($consulta->medico) {
                    $medicoData = [
                        'id' => $consulta->medico->id,
                        'nome' => $consulta->medico->nome,
                        'especialidade' => $consulta->medico->especialidade,
                        'crm' => $consulta->medico->crm,
                    ];
                    
                    if ($consulta->medico->hospital) {
                        $medicoData['hospital'] = [
                            'id' => $consulta->medico->hospital->id,
                            'nome' => $consulta->medico->hospital->nome,
                            'tipo' => $consulta->medico->hospital->tipo,
                        ];
                    }
                    
                    $item['medico'] = $medicoData;
                }

                // Incluir hospital se existir
                if ($consulta->hospital) {
                    $item['hospital'] = [
                        'id' => $consulta->hospital->id,
                        'nome' => $consulta->hospital->nome,
                        'tipo' => $consulta->hospital->tipo,
                    ];
                }

                // Incluir hospital destino se existir
                if ($consulta->relationLoaded('hospitalDestino') && $consulta->hospitalDestino) {
                    $item['hospital_destino'] = [
                        'id' => $consulta->hospitalDestino->id,
                        'nome' => $consulta->hospitalDestino->nome,
                        'tipo' => $consulta->hospitalDestino->tipo,
                    ];
                } elseif ($consulta->hospital_destino_id && !$consulta->relationLoaded('hospitalDestino')) {
                    // Tentar carregar se não estiver carregado mas houver hospital_destino_id
                    try {
                        $consulta->load('hospitalDestino');
                        if ($consulta->hospitalDestino) {
                            $item['hospital_destino'] = [
                                'id' => $consulta->hospitalDestino->id,
                                'nome' => $consulta->hospitalDestino->nome,
                                'tipo' => $consulta->hospitalDestino->tipo,
                            ];
                        }
                    } catch (\Exception $e) {
                        // Ignorar erro ao carregar relacionamento
                        \Log::warning('Erro ao carregar hospitalDestino', [
                            'consulta_id' => $consulta->id,
                            'error' => $e->getMessage()
                        ]);
                    }
                }

                // Incluir sala se existir
                if ($consulta->sala) {
                    $item['sala'] = [
                        'id' => $consulta->sala->id,
                        'nome' => $consulta->sala->nome,
                    ];
                }

                // Incluir campanhas se existirem
                $campanhasData = [];
                if ($consulta->campanhas && $consulta->campanhas->count() > 0) {
                    foreach ($consulta->campanhas as $campanha) {
                        $campanhasData[] = [
                            'id' => $campanha->id,
                            'nome' => $campanha->nome,
                            'tipo' => $campanha->tipo,
                            'especialidade' => $campanha->especialidade,
                            'status' => $campanha->status,
                            'atendida_na_campanha' => $campanha->pivot->atendida_na_campanha ?? false,
                        ];
                    }
                }
                $item['campanhas'] = $campanhasData;
                $item['em_campanha'] = count($campanhasData) > 0;

                $serializedData[] = $item;
                } catch (\Exception $e) {
                    // Log do erro para debug, mas continue processando outras consultas
                    \Log::error('Erro ao serializar consulta', [
                        'consulta_id' => $consulta->id ?? 'unknown',
                        'error' => $e->getMessage(),
                        'trace' => $e->getTraceAsString()
                    ]);
                    // Pular esta consulta e continuar com as próximas
                    continue;
                }
            }

        // Garantir que $serializedData é sempre um array
        if (!is_array($serializedData)) {
            $serializedData = [];
        }
        
        // Retornar estrutura de paginação compatível com frontend existente
        return response()->json([
                'data' => $serializedData,
            'current_page' => $consultas->currentPage(),
            'last_page' => $consultas->lastPage(),
            'per_page' => $consultas->perPage(),
            'total' => $consultas->total(),
            'from' => $consultas->firstItem(),
            'to' => $consultas->lastItem(),
        ], 200, [], JSON_UNESCAPED_UNICODE);
        } catch (\Illuminate\Auth\AuthenticationException $e) {
            return response()->json([
                'message' => 'Não autenticado.'
            ], 401);
        } catch (\Exception $e) {
            Log::error('Erro ao buscar consultas', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
                'request' => $request->all(),
                'user_id' => auth()->id(),
                'user_role' => auth()->user()?->role ?? 'unknown',
            ]);
            
            // Retornar estrutura compatível com frontend mesmo em caso de erro
            return response()->json([
                'data' => [],
                'current_page' => 1,
                'last_page' => 1,
                'per_page' => 5,
                'total' => 0,
                'from' => null,
                'to' => null,
                'error' => config('app.debug') ? $e->getMessage() : 'Erro ao buscar consultas',
            ], 500);
        }
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'paciente_id' => 'required|exists:pacientes,id',
            'medico_id' => 'nullable|exists:medicos,id',
            'hospital_id' => 'nullable|exists:hospitais,id',
            'hospital_destino_id' => 'nullable|exists:hospitais,id',
            'sala_id' => 'nullable|exists:salas_consultas,id',
            'data_consulta' => ['required', 'date', function ($attribute, $value, $fail) {
                // Converter para Carbon e comparar apenas a data (ignorar hora)
                try {
                    $dataConsulta = \Carbon\Carbon::parse($value)->startOfDay();
                    $hoje = \Carbon\Carbon::today()->startOfDay();
                    if ($dataConsulta->lt($hoje)) {
                        $fail('A data da consulta não pode ser no passado.');
                    }
                } catch (\Exception $e) {
                    $fail('A data da consulta é inválida.');
                }
            }],
            'hora_consulta' => 'nullable|date_format:H:i',
            'tipo_consulta' => 'required|string|max:255',
            'observacoes' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        // Definir hospital_id automaticamente com base no hospital do usuário
        // A origem sempre será o hospital do usuário que está marcando a consulta
        $user = auth()->user();
        
        // Admin_master não deve criar consultas diretamente
        if ($user && $user->isAdminMaster()) {
            return response()->json([
                'errors' => ['role' => ['Administrador Master não pode criar consultas diretamente. Use um administrador do hospital.']]
            ], 403);
        }
        
        // Para todos os outros usuários, definir hospital_id automaticamente
        if ($user && $user->hospital_id) {
            $request->merge(['hospital_id' => $user->hospital_id]);
        } elseif ($user && !$user->hospital_id) {
            // Se usuário não tem hospital_id, não pode marcar consulta
            return response()->json([
                'errors' => ['hospital_id' => ['Usuário não está associado a um hospital. Não é possível marcar consulta.']]
            ], 422);
        }
        
        // Configurações específicas por tipo de usuário
            $tipoConsulta = $request->tipo_consulta ?? '';
        
        if ($user && $user->isAdminOnly()) {
            // Quando admin marca consulta, a origem é o próprio hospital (não Portal)
            $request->merge(['agendada_online' => false]);
        } elseif ($user && $user->role === 'atendente') {
            // Atendente marca consulta no próprio hospital (não Portal)
            $request->merge(['agendada_online' => false]);
        }

        // Se médico não foi fornecido, atribuir automaticamente baseado no tipo de consulta
        $data = $request->all();
        
        // Garantir que hospital_id está definido nos dados (já foi definido acima, mas garantir aqui também)
        if ($user && $user->hospital_id && empty($data['hospital_id'])) {
            $data['hospital_id'] = $user->hospital_id;
        }
        
        // Se admin ou atendente marcou consulta, garantir que agendada_online seja false (origem é o próprio hospital)
        if ($user && ($user->isAdminOnly() || $user->role === 'atendente')) {
            $data['agendada_online'] = false;
        }
        
        // Se for Consulta Geral, buscar médico do hospital municipal
        if (empty($data['medico_id']) && $tipoConsulta === 'Consulta Geral' && $user && $user->isGestor() && $user->hospital_id) {
            $medico = $this->atribuirMedicoMunicipal($user->hospital_id, $request->data_consulta ?? null);
            if ($medico) {
                $data['medico_id'] = $medico->id;
            } else {
                return response()->json([
                    'errors' => ['medico_id' => ['Nenhum médico disponível no hospital municipal para esta data']]
                ], 422);
            }
        }
        // Se for Consulta de Especialidade, buscar médico do hospital destino (se fornecido) ou hospital central
        elseif (empty($data['medico_id']) && $request->has('especialidade') && $request->has('data_consulta')) {
            $hospitalDestinoId = $data['hospital_destino_id'] ?? null;
            $medico = $this->atribuirMedicoAutomatico($request->especialidade, $request->data_consulta, $hospitalDestinoId);
            if ($medico) {
                $data['medico_id'] = $medico->id;
            } else {
                return response()->json([
                    'errors' => ['medico_id' => ['Nenhum médico disponível para esta especialidade na data selecionada']]
                ], 422);
            }
        }
        
        // Se gestor marcou Consulta de Especialidade e não forneceu hospital_destino_id, validar
        if ($user && $user->isGestor() && $tipoConsulta === 'Consulta de Especialidade' && empty($data['hospital_destino_id'])) {
            return response()->json([
                'errors' => ['hospital_destino_id' => ['É necessário selecionar o hospital destino para consultas de especialidade']]
            ], 422);
        }

        if (empty($data['medico_id'])) {
            return response()->json([
                'errors' => ['medico_id' => ['É necessário selecionar um médico ou uma especialidade']]
            ], 422);
        }

        // Verificar se paciente já tem consulta da mesma especialidade no mesmo dia NO MESMO HOSPITAL
        // Esta verificação deve funcionar mesmo quando apenas o médico é selecionado (sem especialidade no request)
        if ($request->has('data_consulta') && $request->has('paciente_id') && !empty($data['medico_id'])) {
            $medicoConsulta = \App\Models\Medico::find($data['medico_id']);
            
            if (!$medicoConsulta) {
                return response()->json([
                    'errors' => ['medico_id' => ['Médico não encontrado']]
                ], 422);
            }
            
            // Obter especialidade do médico se não vier no request
            $especialidadeConsulta = $request->has('especialidade') 
                ? $request->especialidade 
                : ($medicoConsulta->especialidade ?? null);
            
            if (!$especialidadeConsulta) {
                // Se não temos especialidade nem do request nem do médico, não podemos verificar
                // Continuar sem verificação
            } else {
                // Determinar qual hospital usar para verificação
                $hospitalIdParaVerificacao = $data['hospital_id'] ?? $data['hospital_destino_id'] ?? null;
                if (!$hospitalIdParaVerificacao && $medicoConsulta && $medicoConsulta->hospital_id) {
                    $hospitalIdParaVerificacao = $medicoConsulta->hospital_id;
                }
                
                $queryConsultaExistente = Consulta::where('paciente_id', $request->paciente_id)
                    ->whereDate('data_consulta', $request->data_consulta)
                    ->whereIn('status', ['agendada', 'confirmada'])
                    ->whereHas('medico', function($query) use ($especialidadeConsulta) {
                        $query->where('especialidade', $especialidadeConsulta);
                    });
                
                // Se temos hospital_id, filtrar por ele
                if ($hospitalIdParaVerificacao) {
                    $queryConsultaExistente->where(function($query) use ($hospitalIdParaVerificacao) {
                        $query->where('hospital_id', $hospitalIdParaVerificacao)
                              ->orWhere('hospital_destino_id', $hospitalIdParaVerificacao);
                    });
                }
                
                $consultaExistente = $queryConsultaExistente->first();

                if ($consultaExistente) {
                    try {
                        $consultaExistente->load(['paciente:id,nome', 'medico:id,nome,especialidade', 'sala:id,nome']);
                    } catch (\Exception $e) {
                        \Log::warning('Erro ao carregar relacionamentos da consulta existente', ['error' => $e->getMessage()]);
                    }
                    
                    $hospitalNome = 'este hospital';
                    try {
                        if ($consultaExistente->hospital) {
                            $hospitalNome = $consultaExistente->hospital->nome;
                        } elseif ($consultaExistente->hospitalDestino) {
                            $hospitalNome = $consultaExistente->hospitalDestino->nome;
                        }
                    } catch (\Exception $e) {
                        \Log::warning('Erro ao obter nome do hospital', ['error' => $e->getMessage()]);
                    }
                    
                    $consultaExistenteData = [
                        'id' => $consultaExistente->id,
                        'data_consulta' => $consultaExistente->data_consulta ? $consultaExistente->data_consulta->format('Y-m-d') : null,
                        'hora_consulta' => $consultaExistente->hora_consulta,
                        'status' => $consultaExistente->status,
                    ];
                    
                    if ($consultaExistente->paciente) {
                        $consultaExistenteData['paciente'] = [
                            'id' => $consultaExistente->paciente->id,
                            'nome' => $consultaExistente->paciente->nome,
                        ];
                    }
                    
                    if ($consultaExistente->medico) {
                        $consultaExistenteData['medico'] = [
                            'id' => $consultaExistente->medico->id,
                            'nome' => $consultaExistente->medico->nome,
                            'especialidade' => $consultaExistente->medico->especialidade,
                        ];
                    }
                    
                    if ($consultaExistente->sala) {
                        $consultaExistenteData['sala'] = [
                            'id' => $consultaExistente->sala->id,
                            'nome' => $consultaExistente->sala->nome,
                        ];
                    }
                    
                    return response()->json([
                        'message' => 'O paciente já possui uma consulta agendada desta especialidade para esta data neste hospital',
                        'errors' => [
                            'data_consulta' => [
                                'Você já possui uma consulta agendada da especialidade "' . $especialidadeConsulta . '" para o dia ' . \Carbon\Carbon::parse($request->data_consulta)->format('d/m/Y') . ' no ' . $hospitalNome
                            ]
                        ],
                        'consulta_existente' => $consultaExistenteData,
                    ], 422);
                }
            }
        }

        // Se sala não foi fornecida, mas temos especialidade e data, atribuir automaticamente
        if (empty($data['sala_id']) && $request->has('especialidade') && $request->has('data_consulta')) {
            $sala = $this->atribuirSalaAutomatico($request->especialidade, $request->data_consulta);
            if ($sala) {
                $data['sala_id'] = $sala->id;
            }
            // Se não houver sala disponível, continuar sem sala (não é obrigatório)
        }

        // Verificar limite de vagas se temos especialidade e data
        if ($request->has('especialidade') && $request->has('data_consulta')) {
            $medico = \App\Models\Medico::find($data['medico_id']);
            if ($medico && $medico->especialidade === $request->especialidade) {
                $vagasDisponiveis = $this->verificarVagasDisponiveis($request->especialidade, $request->data_consulta);
                if ($vagasDisponiveis <= 0) {
                    return response()->json([
                        'message' => 'Não há vagas disponíveis para esta especialidade na data selecionada',
                        'errors' => [
                            'data_consulta' => ['Todas as vagas para esta especialidade nesta data já foram preenchidas']
                        ],
                    ], 422);
                }
            }
        }

        // Garantir que campos de RUPE sejam inicializados como NULL/false para novas consultas
        $data['rupe_gerado'] = false;
        $data['rupe_pago'] = false;
        $data['numero_rupe'] = null;
        $data['numero_dc'] = null;
        $data['valor_rupe'] = null;
        $data['codigo_imposto_rupe'] = null;
        $data['data_vencimento_rupe'] = null;
        $data['data_geracao_rupe'] = null;
        $data['estado_rupe'] = null;
        $data['estado_rupe_descricao'] = null;

        try {
            $consulta = Consulta::create($data);
        } catch (\Exception $e) {
            \Log::error('Erro ao criar consulta', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
                'data' => $data
            ]);
            return response()->json([
                'message' => 'Erro ao criar consulta',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
        
        // Carregar relacionamentos necessários
        try {
            $consulta->load(['paciente', 'medico', 'hospital', 'hospitalDestino']);
        } catch (\Exception $e) {
            \Log::warning('Erro ao carregar relacionamentos básicos da consulta', [
                'error' => $e->getMessage(),
                'consulta_id' => $consulta->id
            ]);
        }

        // Lógica para determinar qual hospital usar para cobrança:
        // Se há hospital_destino_id (hospital central) e o hospital origem é municipal,
        // verificar se o hospital destino cobra. Se cobrar, usar os dados dele.
        $hospitalId = null;
        $hospitalCobra = false;
        $rupeGerado = false;
        
        // Verificar se há hospital destino e se é um caso de municipal -> central
        if ($consulta->hospital_destino_id && $consulta->hospital && $consulta->hospitalDestino) {
            $hospitalOrigem = $consulta->hospital;
            $hospitalDestino = $consulta->hospitalDestino;
            
            // Se origem é municipal e destino é central, verificar se destino cobra
            if ($hospitalOrigem->tipo === 'municipal' && $hospitalDestino->tipo === 'central') {
                $hospitalCobraDestino = \App\Models\ConfiguracaoSistema::getValor('hospital_cobra_consulta', $hospitalDestino->id, false);
                
                if ($hospitalCobraDestino) {
                    // Usar dados do hospital destino (central)
                    // Isso inclui: valor da consulta, código de imposto E credenciais da API RUPE
                    $hospitalId = $hospitalDestino->id;
                    $hospitalCobra = true;
                    \Log::info('Consulta municipal com destino central - usando dados de cobrança e credenciais RUPE do hospital destino', [
                        'consulta_id' => $consulta->id,
                        'hospital_origem_id' => $hospitalOrigem->id,
                        'hospital_origem_nome' => $hospitalOrigem->nome,
                        'hospital_destino_id' => $hospitalDestino->id,
                        'hospital_destino_nome' => $hospitalDestino->nome,
                        'hospital_id_rupe' => $hospitalId, // ID usado para buscar credenciais RUPE
                    ]);
                } else {
                    // Hospital destino não cobra, verificar se origem cobra
                    $hospitalCobraOrigem = \App\Models\ConfiguracaoSistema::getValor('hospital_cobra_consulta', $hospitalOrigem->id, false);
                    if ($hospitalCobraOrigem) {
                        $hospitalId = $hospitalOrigem->id;
                        $hospitalCobra = true;
                    }
                }
            } else {
                // Caso padrão: verificar hospital origem ou destino
                $hospitalId = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? null;
                if ($hospitalId) {
                    $hospitalCobra = \App\Models\ConfiguracaoSistema::getValor('hospital_cobra_consulta', $hospitalId, false);
                }
            }
        } else {
            // Caso padrão: verificar hospital origem ou destino
            $hospitalId = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? null;
            if ($hospitalId) {
                $hospitalCobra = \App\Models\ConfiguracaoSistema::getValor('hospital_cobra_consulta', $hospitalId, false);
            }
        }
        
        if ($hospitalId && $hospitalCobra) {
            
            // Buscar NIF do paciente e NIF do hospital (para usar como fallback)
            $nifPaciente = $consulta->paciente ? $consulta->paciente->nif : null;
            $hospital = \App\Models\Hospital::find($hospitalId);
            $nifHospital = $hospital ? $hospital->nif : null;
            
            // Usar NIF do paciente se disponível, senão usar NIF do hospital (fallback)
            $nifParaRupe = $nifPaciente ?? $nifHospital;
            
            // Gerar RUPE se paciente ou hospital tiver NIF
            if ($hospitalCobra && $consulta->paciente && $nifParaRupe) {
                try {
                    // Gerar RUPE automaticamente
                    // O RupeService vai buscar automaticamente as credenciais da API RUPE
                    // específicas do hospital destino (se municipal -> central) ou do hospital origem
                    $rupeService = new RupeService($hospitalId);
                    
                    \Log::info('Criando RupeService com credenciais do hospital', [
                        'consulta_id' => $consulta->id,
                        'hospital_id_rupe' => $hospitalId,
                        'hospital_origem_id' => $consulta->hospital_id,
                        'hospital_destino_id' => $consulta->hospital_destino_id,
                    ]);
                    
                    // Formatar data_consulta corretamente
                    $dataReferencia = date('Y-m-d');
                    if ($consulta->data_consulta) {
                        if (is_string($consulta->data_consulta)) {
                            $dataReferencia = date('Y-m-d', strtotime($consulta->data_consulta));
                        } elseif (method_exists($consulta->data_consulta, 'format')) {
                            $dataReferencia = $consulta->data_consulta->format('Y-m-d');
                        }
                    }
                    
                    // $hospital já foi buscado acima para obter NIF
                    
                    // Buscar valor da consulta (do request ou nível do hospital)
                    // TODOS os hospitais devem ter nível - buscar valor do nível
                    $valorConsulta = $request->input('valor_consulta');
                    if (!$valorConsulta || $valorConsulta <= 0) {
                        // Buscar do nível do hospital (obrigatório)
                        if (!$hospital || !$hospital->nivel) {
                            \Log::error('Hospital sem nível configurado - todos os hospitais devem ter nível', [
                                'hospital_id' => $hospitalId,
                                'consulta_id' => $consulta->id,
                            ]);
                            $valorConsulta = null;
                        } else {
                            $valorConsulta = $hospital->getValorConsulta();
                        }
                    }
                    
                    // Buscar código de imposto do nível do hospital (obrigatório)
                    $codigoImposto = null;
                    if ($hospital && $hospital->nivel) {
                        $codigoImposto = $hospital->getCodigoImposto();
                    }
                    
                    // Se não encontrou código de imposto do nível, buscar da configuração do sistema como fallback
                    if (empty($codigoImposto)) {
                        $codigoImposto = \App\Models\ConfiguracaoSistema::getValor('codigo_imposto_padrao', $hospitalId);
                    }
                    
                    // Validar se temos valores necessários para gerar RUPE
                    if (!$valorConsulta || $valorConsulta <= 0) {
                        \Log::error('Não foi possível gerar RUPE: valor da consulta não configurado', [
                            'consulta_id' => $consulta->id,
                            'hospital_id' => $hospitalId,
                        ]);
                        // Não gerar RUPE se não tiver valor configurado
                        $rupeGerado = false;
                    } elseif (empty($codigoImposto)) {
                        \Log::error('Não foi possível gerar RUPE: código de imposto não configurado', [
                            'consulta_id' => $consulta->id,
                            'hospital_id' => $hospitalId,
                        ]);
                        // Não gerar RUPE se não tiver código de imposto configurado
                        $rupeGerado = false;
                    } else {
                        // Gerar RUPE apenas se tiver todos os valores necessários
                        // Sistema origem será obtido das configurações do hospital pelo RupeService
                        // Não passar sistema_origem aqui para usar o configurado pelo admin master
                        // Usar NIF do paciente se disponível, senão usar NIF do hospital (fallback)
                        $dadosRupe = [
                            'consulta_id' => $consulta->id,
                            'nif' => $nifParaRupe, // NIF do paciente ou NIF do hospital (fallback)
                            'valor' => $valorConsulta,
                            'codigo_imposto' => $codigoImposto,
                            'observacao' => 'Pagamento de consulta médica - ' . ($consulta->tipo_consulta ?? 'Consulta'),
                            'data_referencia' => $dataReferencia,
                            // sistema_origem não informado - será usado o configurado pelo admin master
                        ];
                        
                        \Log::info('Dados RUPE preparados', [
                            'consulta_id' => $consulta->id,
                            'nif_usado' => $nifParaRupe,
                            'nif_origem' => $nifPaciente ? 'paciente' : 'hospital', // NIF do paciente ou hospital (fallback)
                            'hospital_id' => $hospitalId,
                            'paciente_id' => $consulta->paciente_id,
                        ]);
                        
                        $resultado = $rupeService->gerarRupe($dadosRupe);
                        
                        if ($resultado['success']) {
                            $rupeGerado = true;
                            
                            // Consultar estado do RUPE
                            $estadoRupe = 'E';
                            $estadoRupeDescricao = 'EMITIDA';
                            
                            if ($resultado['numero_rupe']) {
                                try {
                                    $consultaEstado = $rupeService->consultarRupe($resultado['numero_rupe']);
                                    if ($consultaEstado['success'] && isset($consultaEstado['data']['DC']['DCItem'][0])) {
                                        $dcItem = $consultaEstado['data']['DC']['DCItem'][0];
                                        $estadoRupe = $dcItem['sitDC'] ?? 'E';
                                        $estadoRupeDescricao = $dcItem['sitDescr'] ?? 'EMITIDA';
                                    }
                                } catch (\Exception $e) {
                                    \Log::warning('Erro ao consultar estado do RUPE após geração automática: ' . $e->getMessage());
                                }
                            }
                            
                            // Atualizar consulta com dados do RUPE
                            $consulta->rupe_gerado = true;
                            $consulta->numero_rupe = $resultado['numero_rupe'] ?? null;
                            $consulta->numero_dc = $resultado['numero_dc'] ?? null;
                            $consulta->valor_rupe = $resultado['valor'] ?? $valorConsulta;
                            $consulta->codigo_imposto_rupe = $codigoImposto;
                            $consulta->data_vencimento_rupe = $resultado['data_vencimento'] ?? null;
                            $consulta->data_geracao_rupe = Carbon::now();
                            $consulta->estado_rupe = $estadoRupe;
                            $consulta->estado_rupe_descricao = $estadoRupeDescricao;
                            $consulta->rupe_pago = ($estadoRupe === 'P');
                            $consulta->save();
                            
                            \Log::info('RUPE gerado automaticamente ao criar consulta', [
                                'consulta_id' => $consulta->id,
                                'numero_rupe' => $consulta->numero_rupe,
                                'hospital_id' => $hospitalId,
                            ]);
                            
                            // Se o RUPE está PAGA e a consulta está agendada, confirmar automaticamente
                            if ($estadoRupe === 'P' && $consulta->status === 'agendada') {
                                $consulta->status = 'confirmada';
                                $consulta->save();
                                \Log::info('Consulta confirmada automaticamente após geração de RUPE (PAGA)', [
                                    'consulta_id' => $consulta->id,
                                    'numero_rupe' => $consulta->numero_rupe,
                                ]);
                            }
                        } else {
                            \Log::warning('Erro ao gerar RUPE automaticamente ao criar consulta', [
                                'consulta_id' => $consulta->id,
                                'erro' => $resultado['message'] ?? 'Erro desconhecido',
                            ]);
                        }
                    }
                } catch (\Exception $e) {
                    \Log::error('Exceção ao gerar RUPE automaticamente ao criar consulta: ' . $e->getMessage(), [
                        'consulta_id' => $consulta->id,
                        'trace' => $e->getTraceAsString(),
                    ]);
                    // Não bloquear a criação da consulta se houver erro ao gerar RUPE
                }
            }
        }

        // SMS só é enviado quando a consulta for CONFIRMADA (não ao agendar).

        // Serializar manualmente para evitar problemas de JSON
        try {
            $consulta->load(['paciente:id,nome,nif,email,telefone', 'medico:id,nome,especialidade,crm,hospital_id', 'medico.hospital:id,nome,tipo', 'sala:id,nome', 'hospital:id,nome,tipo', 'hospitalDestino:id,nome,tipo']);
        } catch (\Exception $e) {
            \Log::warning('Erro ao carregar relacionamentos da consulta criada', ['error' => $e->getMessage(), 'consulta_id' => $consulta->id]);
        }
        
        $consultaData = [
            'id' => $consulta->id,
            'paciente_id' => $consulta->paciente_id,
            'medico_id' => $consulta->medico_id,
            'hospital_id' => $consulta->hospital_id,
            'hospital_destino_id' => $consulta->hospital_destino_id,
            'sala_id' => $consulta->sala_id,
            'data_consulta' => $consulta->data_consulta ? $consulta->data_consulta->format('Y-m-d') : null,
            'hora_consulta' => $consulta->hora_consulta,
            'tipo_consulta' => $consulta->tipo_consulta,
            'status' => $consulta->status,
            'agendada_online' => $consulta->agendada_online,
            'consulta_online' => $consulta->consulta_online,
            'observacoes' => $consulta->observacoes,
        ];
        
        if ($consulta->paciente) {
            $consultaData['paciente'] = [
                'id' => $consulta->paciente->id,
                'nome' => $consulta->paciente->nome,
                'nif' => $consulta->paciente->nif,
                'email' => $consulta->paciente->email,
                'telefone' => $consulta->paciente->telefone,
            ];
        }
        
        if ($consulta->medico) {
            $consultaData['medico'] = [
                'id' => $consulta->medico->id,
                'nome' => $consulta->medico->nome,
                'especialidade' => $consulta->medico->especialidade,
                'crm' => $consulta->medico->crm,
            ];
            
            if ($consulta->medico->hospital) {
                $consultaData['medico']['hospital'] = [
                    'id' => $consulta->medico->hospital->id,
                    'nome' => $consulta->medico->hospital->nome,
                    'tipo' => $consulta->medico->hospital->tipo,
                ];
            }
        }
        
        if ($consulta->sala) {
            $consultaData['sala'] = [
                'id' => $consulta->sala->id,
                'nome' => $consulta->sala->nome,
            ];
        }
        
        if ($consulta->hospital) {
            $consultaData['hospital'] = [
                'id' => $consulta->hospital->id,
                'nome' => $consulta->hospital->nome,
                'tipo' => $consulta->hospital->tipo,
            ];
        }
        
        if ($consulta->hospitalDestino) {
            $consultaData['hospital_destino'] = [
                'id' => $consulta->hospitalDestino->id,
                'nome' => $consulta->hospitalDestino->nome,
                'tipo' => $consulta->hospitalDestino->tipo,
            ];
        }
        
        return response()->json($consultaData, 201);
    }

    /**
     * Buscar hospital central
     */
    private function getHospitalCentral()
    {
        return Hospital::where('tipo', 'central')->first();
    }

    /**
     * Atribuir médico do hospital municipal para Consulta Geral
     */
    private function atribuirMedicoMunicipal($hospitalId, $data = null)
    {
        // Buscar médicos do hospital municipal (incluindo vinculados via pivot)
        $medicos = \App\Models\Medico::where(function($q) use ($hospitalId) {
            // Médicos com hospital_id direto igual ao hospital
            $q->where('hospital_id', $hospitalId)
              // OU médicos vinculados via tabela pivot médico_hospital
              ->orWhereHas('hospitais', function($subQuery) use ($hospitalId) {
                  $subQuery->where('hospitais.id', $hospitalId)
                           ->where('medico_hospital.ativo', true);
              });
        })->get();
        
        if ($medicos->isEmpty()) {
            return null;
        }

        // Se data foi fornecida, buscar médicos disponíveis na data
        // Filtrar por hospital - cada hospital tem sua própria agenda
        if ($data) {
            $medicosDisponiveis = \App\Models\MedicoHorario::whereIn('medico_id', $medicos->pluck('id'))
                ->where('hospital_id', $hospitalId)
                ->where('data', $data)
                ->where('disponivel', true)
                ->pluck('medico_id')
                ->unique();

            if ($medicosDisponiveis->isNotEmpty()) {
                $medicoId = $medicosDisponiveis->random();
                return \App\Models\Medico::find($medicoId);
            }
        }

        // Se não há horários ou data não foi fornecida, retornar qualquer médico do hospital
        return $medicos->random();
    }

    private function atribuirMedicoAutomatico($especialidade, $data, $hospitalDestinoId = null)
    {
        // Se hospital_destino_id foi fornecido, usar ele; caso contrário, buscar hospital central
        if ($hospitalDestinoId) {
            $hospitalDestino = Hospital::find($hospitalDestinoId);
            if (!$hospitalDestino || $hospitalDestino->tipo !== 'central') {
                \Log::warning('Hospital destino não é central. Buscando médicos sem filtro de hospital.');
                $medicos = \App\Models\Medico::with('hospital:id,nome,tipo')
                    ->where('especialidade', $especialidade)
                    ->get();
            } else {
                // Buscar médicos do hospital destino (incluindo vinculados via pivot)
                $medicos = \App\Models\Medico::with('hospital:id,nome,tipo')
                    ->where('especialidade', $especialidade)
                    ->where(function($q) use ($hospitalDestinoId) {
                        // Médicos com hospital_id direto igual ao hospital destino
                        $q->where('hospital_id', $hospitalDestinoId)
                          // OU médicos vinculados via tabela pivot médico_hospital
                          ->orWhereHas('hospitais', function($subQuery) use ($hospitalDestinoId) {
                              $subQuery->where('hospitais.id', $hospitalDestinoId)
                                       ->where('medico_hospital.ativo', true);
                          });
                    })
                    ->get();
            }
        } else {
        // Buscar hospital central
        $hospitalCentral = $this->getHospitalCentral();
        
        if (!$hospitalCentral) {
            \Log::warning('Hospital central não encontrado. Buscando médicos sem filtro de hospital.');
            // Se não houver hospital central, buscar todos os médicos (compatibilidade)
            $medicos = \App\Models\Medico::where('especialidade', $especialidade)->get();
        } else {
            // Buscar apenas médicos do hospital central (incluindo vinculados via pivot)
            $hospitalId = $hospitalCentral->id;
            $medicos = \App\Models\Medico::with('hospital:id,nome,tipo')
                ->where('especialidade', $especialidade)
                ->where(function($q) use ($hospitalId) {
                    // Médicos com hospital_id direto igual ao hospital central
                    $q->where('hospital_id', $hospitalId)
                      // OU médicos vinculados via tabela pivot médico_hospital
                      ->orWhereHas('hospitais', function($subQuery) use ($hospitalId) {
                          $subQuery->where('hospitais.id', $hospitalId)
                                   ->where('medico_hospital.ativo', true);
                      });
                })
                ->get();
            }
        }
        
        if ($medicos->isEmpty()) {
            return null;
        }

        // Determinar qual hospital usar para filtrar horários
        $hospitalIdParaHorarios = null;
        if ($hospitalDestinoId) {
            $hospitalDestino = Hospital::find($hospitalDestinoId);
            if ($hospitalDestino && $hospitalDestino->tipo === 'central') {
                $hospitalIdParaHorarios = $hospitalDestinoId;
            }
        } else {
            $hospitalCentral = $this->getHospitalCentral();
            if ($hospitalCentral) {
                $hospitalIdParaHorarios = $hospitalCentral->id;
            }
        }

        // Buscar médicos disponíveis na data
        // Filtrar por hospital - cada hospital tem sua própria agenda
        $horariosQuery = \App\Models\MedicoHorario::whereIn('medico_id', $medicos->pluck('id'))
            ->where('data', $data)
            ->where('disponivel', true);
        
        if ($hospitalIdParaHorarios) {
            $horariosQuery->where('hospital_id', $hospitalIdParaHorarios);
        }
        
        $medicosDisponiveis = $horariosQuery->pluck('medico_id')
            ->unique();

        if ($medicosDisponiveis->isEmpty()) {
            return null;
        }

        // Selecionar um médico aleatoriamente dos disponíveis
        $medicoId = $medicosDisponiveis->random();
        return \App\Models\Medico::find($medicoId);
    }

    /**
     * Verificar vagas disponíveis para uma especialidade em uma data específica
     */
    private function verificarVagasDisponiveis($especialidadeNome, $data)
    {
        // Buscar hospital central
        $hospitalCentral = $this->getHospitalCentral();
        
        if (!$hospitalCentral) {
            \Log::warning('Hospital central não encontrado. Buscando médicos sem filtro de hospital.');
            // Se não houver hospital central, buscar todos os médicos (compatibilidade)
            $medicos = \App\Models\Medico::with('hospital:id,nome,tipo')
                ->where('especialidade', $especialidadeNome)
                ->get();
        } else {
            // Buscar apenas médicos do hospital central (incluindo vinculados via pivot)
            $hospitalId = $hospitalCentral->id;
            $medicos = \App\Models\Medico::with('hospital:id,nome,tipo')
                ->where('especialidade', $especialidadeNome)
                ->where(function($q) use ($hospitalId) {
                    // Médicos com hospital_id direto igual ao hospital central
                    $q->where('hospital_id', $hospitalId)
                      // OU médicos vinculados via tabela pivot médico_hospital
                      ->orWhereHas('hospitais', function($subQuery) use ($hospitalId) {
                          $subQuery->where('hospitais.id', $hospitalId)
                                   ->where('medico_hospital.ativo', true);
                      });
                })
                ->get();
        }
        
        if ($medicos->isEmpty()) {
            return 0;
        }

        $medicoIds = $medicos->pluck('id')->toArray();

        // Buscar médicos que trabalham nesta data específica
        // Buscar médicos que trabalham na data, filtrando por hospital se necessário
        $horariosQuery = MedicoHorario::whereIn('medico_id', $medicoIds)
            ->where('data', $data)
            ->where('disponivel', true);
        
        // Se houver hospital central, filtrar por ele
        $hospitalCentral = $this->getHospitalCentral();
        if ($hospitalCentral) {
            $horariosQuery->where('hospital_id', $hospitalCentral->id);
        }
        
        $medicosQueTrabalhamIds = $horariosQuery->pluck('medico_id')
            ->unique()
            ->toArray();

        $medicosQueTrabalham = count($medicosQueTrabalhamIds);

        if ($medicosQueTrabalham == 0) {
            return 0;
        }

        // Buscar capacidade da especialidade
        $especialidade = Especialidade::where('nome', $especialidadeNome)->first();
        $capacidadePorMedico = $especialidade && $especialidade->capacidade_diaria 
            ? $especialidade->capacidade_diaria 
            : 10;

        // Contar consultas já agendadas APENAS dos médicos que trabalham neste dia
        $consultasMarcadas = Consulta::whereIn('medico_id', $medicosQueTrabalhamIds)
            ->whereDate('data_consulta', $data)
            ->whereIn('status', ['agendada', 'confirmada'])
            ->count();

        // Calcular vagas disponíveis
        $totalVagas = $medicosQueTrabalham * $capacidadePorMedico;
        $vagasDisponiveis = $totalVagas - $consultasMarcadas;

        // Adicionar vagas extras por especialidade
        $hospitalCentral = $this->getHospitalCentral();
        $hospitalId = $hospitalCentral ? $hospitalCentral->id : null;
        $vagasExtrasEspecialidade = VagaExtra::buscarPorEspecialidade($especialidadeNome, $data, $hospitalId);
        $vagasDisponiveis += $vagasExtrasEspecialidade;

        // Adicionar vagas extras individuais por médico
        foreach ($medicosQueTrabalhamIds as $medicoId) {
            $vagasExtrasMedico = VagaExtra::buscarPorMedico($medicoId, $data, $hospitalId);
            $vagasDisponiveis += $vagasExtrasMedico;
        }

        return max(0, $vagasDisponiveis);
    }

    private function atribuirSalaAutomatico($especialidade, $data)
    {
        // Buscar especialidade pelo nome
        $especialidadeModel = \App\Models\Especialidade::where('nome', $especialidade)->first();
        
        if (!$especialidadeModel) {
            return null;
        }

        // Buscar salas disponíveis para esta especialidade
        $salas = $especialidadeModel->salas()
            ->where('disponivel', true)
            ->get();

        if ($salas->isEmpty()) {
            return null;
        }

        // Contar consultas agendadas por sala na data selecionada
        $consultasPorSala = Consulta::whereDate('data_consulta', $data)
            ->whereIn('sala_id', $salas->pluck('id'))
            ->whereIn('status', ['agendada', 'confirmada'])
            ->selectRaw('sala_id, COUNT(*) as total')
            ->groupBy('sala_id')
            ->pluck('total', 'sala_id')
            ->toArray();

        // Encontrar a sala com menos consultas (mais vagas disponíveis)
        $salaComMenosConsultas = null;
        $menorNumeroConsultas = PHP_INT_MAX;

        foreach ($salas as $sala) {
            $numeroConsultas = $consultasPorSala[$sala->id] ?? 0;
            
            if ($numeroConsultas < $menorNumeroConsultas) {
                $menorNumeroConsultas = $numeroConsultas;
                $salaComMenosConsultas = $sala;
            }
        }

        // Se todas têm o mesmo número de consultas, selecionar aleatoriamente
        if ($salaComMenosConsultas) {
            $salasComMesmoNumero = $salas->filter(function($sala) use ($consultasPorSala, $menorNumeroConsultas) {
                return ($consultasPorSala[$sala->id] ?? 0) === $menorNumeroConsultas;
            });

            if ($salasComMesmoNumero->count() > 1) {
                return $salasComMesmoNumero->random();
            }

            return $salaComMenosConsultas;
        }

        // Se não encontrou nenhuma, retornar a primeira disponível
        return $salas->first();
    }

    public function show($id)
    {
        try {
            $user = auth()->user();
            $query = Consulta::with([
                'paciente', 
                'medico' => function($query) {
                    $query->with('hospital');
                },
                'sala', 
                'hospital', 
                'hospitalDestino',
                'campanhas' => function($q) {
                    $q->select('campanhas.id', 'campanhas.nome', 'campanhas.tipo', 'campanhas.especialidade', 'campanhas.status')
                      ->withPivot('atendida_na_campanha', 'hospital_criador_id');
                },
                'solicitacoesExames.exame', 
                'solicitacoesExames.medicoSolicitante'
            ]);
            
            // Aplicar filtros de permissão baseado no papel do usuário
            if ($user && !$user->isAdminMaster()) {
                if ($user->isGestor() && $user->hospital_id) {
                    $query->where('hospital_id', $user->hospital_id);
                } elseif ($user->isAdminOnly() && $user->hospital_id) {
                    $query->where(function($q) use ($user) {
                        $q->where('hospital_destino_id', $user->hospital_id)
                          ->orWhere('hospital_id', $user->hospital_id);
                    });
                } elseif ($user->role === 'atendente' && $user->hospital_id) {
                    $query->where('hospital_id', $user->hospital_id);
                } elseif ($user->isMedico() && $user->medico_id) {
                    $query->where('medico_id', $user->medico_id);
                }
            }
            
            $consulta = $query->findOrFail($id);
            
            // Verificar permissão de acesso à consulta (validação adicional de segurança)
            if ($user && !$user->isAdminMaster()) {
                $hasAccess = false;
                if ($user->isGestor() && $consulta->hospital_id === $user->hospital_id) {
                    $hasAccess = true;
                } elseif ($user->isAdminOnly() && $user->hospital_id && (
                    $consulta->hospital_destino_id === $user->hospital_id ||
                    $consulta->hospital_id === $user->hospital_id
                )) {
                    $hasAccess = true;
                } elseif ($user->isMedico() && $consulta->medico_id === $user->medico_id) {
                    $hasAccess = true;
                } elseif ($user->role === 'atendente' && $consulta->hospital_id === $user->hospital_id) {
                    $hasAccess = true;
                }

                if (!$hasAccess) {
                    return response()->json([
                        'message' => 'Você não tem permissão para visualizar esta consulta.'
                    ], 403);
                }
            }
            
            // Serializar manualmente para evitar problemas com relacionamentos null
            $data = [
                'id' => $consulta->id,
                'paciente_id' => $consulta->paciente_id,
                'medico_id' => $consulta->medico_id,
                'hospital_id' => $consulta->hospital_id,
                'hospital_destino_id' => $consulta->hospital_destino_id,
                'sala_id' => $consulta->sala_id,
                'data_consulta' => $consulta->data_consulta,
                'hora_consulta' => $consulta->hora_consulta,
                'tipo_consulta' => $consulta->tipo_consulta,
                'status' => $consulta->status,
                'agendada_online' => $consulta->agendada_online,
                'consulta_online' => $consulta->consulta_online,
                'link_videoconferencia' => $consulta->link_videoconferencia,
                'sala_videoconferencia' => $consulta->sala_videoconferencia,
                'observacoes' => $consulta->observacoes,
                'paciente' => $consulta->paciente,
                'medico' => $consulta->medico ? [
                    'id' => $consulta->medico->id,
                    'nome' => $consulta->medico->nome,
                    'especialidade' => $consulta->medico->especialidade,
                    'crm' => $consulta->medico->crm,
                    'hospital' => $consulta->medico->hospital ? [
                        'id' => $consulta->medico->hospital->id,
                        'nome' => $consulta->medico->hospital->nome,
                        'tipo' => $consulta->medico->hospital->tipo,
                    ] : null,
                ] : null,
                'sala' => $consulta->sala,
                'hospital' => $consulta->hospital ? [
                    'id' => $consulta->hospital->id,
                    'nome' => $consulta->hospital->nome,
                    'tipo' => $consulta->hospital->tipo,
                ] : null,
                'hospitalDestino' => $consulta->hospitalDestino ? [
                    'id' => $consulta->hospitalDestino->id,
                    'nome' => $consulta->hospitalDestino->nome,
                    'tipo' => $consulta->hospitalDestino->tipo,
                ] : null,
                'campanhas' => $consulta->campanhas ? $consulta->campanhas->map(function($campanha) {
                    return [
                        'id' => $campanha->id,
                        'nome' => $campanha->nome,
                        'tipo' => $campanha->tipo,
                        'especialidade' => $campanha->especialidade,
                        'status' => $campanha->status,
                        'hospital_criador_id' => $campanha->pivot->hospital_criador_id ?? null,
                    ];
                }) : [],
                // IMPORTANTE: Cada consulta (incluindo de campanha) tem seus próprios exames solicitados
                // Os exames são filtrados por consulta_id, garantindo isolamento
                'solicitacoesExames' => $consulta->solicitacoesExames ? $consulta->solicitacoesExames->map(function($solicitacao) {
                    return [
                        'id' => $solicitacao->id,
                        'exame_id' => $solicitacao->exame_id,
                        'consulta_id' => $solicitacao->consulta_id,
                        'paciente_id' => $solicitacao->paciente_id,
                        'medico_solicitante_id' => $solicitacao->medico_solicitante_id,
                        'hospital_id' => $solicitacao->hospital_id,
                        'data_solicitacao' => $solicitacao->data_solicitacao,
                        'data_prevista_realizacao' => $solicitacao->data_prevista_realizacao,
                        'data_agendamento_laboratorio' => $solicitacao->data_agendamento_laboratorio,
                        'turno_agendamento' => $solicitacao->turno_agendamento,
                        'data_realizacao' => $solicitacao->data_realizacao,
                        'data_resultado' => $solicitacao->data_resultado,
                        'status' => $solicitacao->status,
                        'observacoes' => $solicitacao->observacoes,
                        'motivo_recusa' => $solicitacao->motivo_recusa,
                        'resultado' => $solicitacao->resultado,
                        'arquivo_resultado' => $solicitacao->arquivo_resultado,
                        'urgente' => $solicitacao->urgente,
                        'exame' => $solicitacao->exame ? [
                            'id' => $solicitacao->exame->id,
                            'nome' => $solicitacao->exame->nome,
                            'codigo' => $solicitacao->exame->codigo,
                        ] : null,
                        'medicoSolicitante' => $solicitacao->medicoSolicitante ? [
                            'id' => $solicitacao->medicoSolicitante->id,
                            'nome' => $solicitacao->medicoSolicitante->nome,
                        ] : null,
                    ];
                }) : [],
            ];
            
            return response()->json($data);
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            return response()->json([
                'message' => 'Consulta não encontrada'
            ], 404);
        } catch (\Exception $e) {
            \Log::error('Erro ao buscar consulta: ' . $e->getMessage(), [
                'consulta_id' => $id,
                'trace' => $e->getTraceAsString(),
            ]);
            
            return response()->json([
                'message' => 'Erro ao buscar consulta',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    public function update(Request $request, $id)
    {
        $consulta = Consulta::findOrFail($id);
        
        // Permitir atualizar apenas prescrição, anamnese e dados médicos se consulta está realizada
        $camposPermitidosParaRealizada = [
            'prescricao', 'queixa_principal', 'historia_doenca_atual', 
            'historia_patologica_pregressa', 'historia_familiar', 'historia_social',
            'exame_fisico', 'pressao_arterial', 'frequencia_cardiaca', 
            'frequencia_respiratoria', 'temperatura', 'peso', 'altura',
            'diagnostico', 'conduta', 'exames_complementares', 'observacoes',
            // Campos de cirurgia
            'cirurgia_procedimento', 'cirurgia_tecnica', 'cirurgia_anestesia',
            'cirurgia_observacoes', 'cirurgia_data_inicio', 'cirurgia_data_fim',
            'cirurgia_medico_cirurgiao', 'cirurgia_anestesista',
            // Campos de pós-operatório
            'pos_operatorio_observacoes', 'pos_operatorio_complicacoes',
            'pos_operatorio_evolucao', 'pos_operatorio_pressao_arterial',
            'pos_operatorio_frequencia_cardiaca', 'pos_operatorio_temperatura',
            'pos_operatorio_data'
        ];
        
        $user = auth()->user();
        
        // Se consulta está realizada, apenas admin pode fazer alterações (exceto campos médicos)
        if ($consulta->status === 'realizada') {
            // Se não for admin, verificar se está tentando alterar apenas campos médicos permitidos
            if (!$user || (!$user->isAdminMaster() && !$user->isAdminOnly() && !$user->isGestor())) {
                $camposRecebidos = array_keys($request->all());
                $camposNaoPermitidos = array_diff($camposRecebidos, $camposPermitidosParaRealizada);
                
                if (!empty($camposNaoPermitidos)) {
                    return response()->json([
                        'message' => 'Não é possível editar dados básicos de uma consulta já realizada. Apenas administradores podem fazer alterações em consultas realizadas.',
                        'errors' => ['status' => ['Consulta já realizada']]
                    ], 403);
                }
            }
        }
        
        // Verificar se está tentando marcar como realizada - apenas médicos podem fazer isso
        if ($request->has('status') && $request->status === 'realizada' && $consulta->status !== 'realizada') {
            if (!$user || !$user->isMedico() || !$user->medico_id) {
                return response()->json([
                    'message' => 'Apenas médicos podem marcar consultas como realizadas.',
                    'errors' => ['status' => ['Permissão negada']]
                ], 403);
            }
            
            // Verificar se a consulta pertence ao médico
            if ($consulta->medico_id !== $user->medico_id) {
                return response()->json([
                    'message' => 'Você só pode marcar como realizada consultas que são suas.',
                    'errors' => ['status' => ['Consulta não pertence ao médico']]
                ], 403);
            }
            
            // Médicos não podem marcar consultas agendadas como realizadas - apenas confirmadas ou já realizadas
            if ($consulta->status === 'agendada') {
                return response()->json([
                    'message' => 'Não é possível atender uma consulta agendada. A consulta precisa estar confirmada primeiro.',
                    'errors' => ['status' => ['Consulta agendada não pode ser atendida']]
                ], 422);
            }
        }
        

        // Verificar se está tentando confirmar consulta - atendentes, contabilistas, gestores e admins podem confirmar (consultas já não dependem do financeiro)
        if ($request->has('status') && $request->status === 'confirmada' && $consulta->status !== 'confirmada') {
            if (!$user || (!$user->isContabilista() && $user->role !== 'atendente' && !$user->isAdminMaster() && !$user->isAdminOnly() && !$user->isGestor())) {
                return response()->json([
                    'message' => 'Apenas administradores, gestores, contabilistas e atendentes podem confirmar consultas.',
                    'errors' => ['status' => ['Permissão negada']]
                ], 403);
            }
            
            // Verificar permissões de hospital para contabilistas e atendentes
            if ($user->isContabilista() || $user->role === 'atendente') {
                if (!$user->hospital_id) {
                    return response()->json([
                        'message' => 'Deve estar associado a um hospital para confirmar consultas.',
                        'errors' => ['hospital_id' => ['Usuário não possui hospital associado']]
                    ], 403);
                }
                
                // Verificar se a consulta pertence ao hospital do utilizador
                $consultaDoHospital = false;
                if ($consulta->hospital_id === $user->hospital_id || 
                    $consulta->hospital_destino_id === $user->hospital_id) {
                    $consultaDoHospital = true;
                } else {
                    // Verificar se o médico da consulta pertence ao hospital do contabilista
                    if ($consulta->medico && $consulta->medico->hospital_id === $user->hospital_id) {
                        $consultaDoHospital = true;
                    }
                }
                
                if (!$consultaDoHospital) {
                    return response()->json([
                        'message' => 'Você só pode confirmar consultas do seu hospital',
                        'errors' => ['status' => ['Consulta não pertence ao seu hospital']]
                    ], 403);
                }
            }
        }

        // Se está salvando anamnese, usar validação mais flexível para aceitar todos os campos
        $isSalvandoAnamnese = $request->has('acao') && $request->acao === 'anamnese_atualizada';
        
        if ($isSalvandoAnamnese) {
            // Validação flexível para anamnese - aceitar qualquer campo que esteja no fillable
            $fillableFields = $consulta->getFillable();
            $rules = [
                'acao' => 'nullable|string',
            ];
            
            // Adicionar regras para todos os campos fillable como nullable|string
            foreach ($fillableFields as $field) {
                // Campos específicos que não são strings
                if (in_array($field, ['paciente_id', 'medico_id', 'hospital_id', 'hospital_destino_id', 'sala_id'])) {
                    $rules[$field] = 'nullable|integer|exists:' . ($field === 'paciente_id' ? 'pacientes' : ($field === 'medico_id' ? 'medicos' : ($field === 'sala_id' ? 'salas_consultas' : 'hospitais'))) . ',id';
                } elseif (in_array($field, ['data_consulta', 'data_vencimento_rupe', 'cirurgia_data_inicio', 'cirurgia_data_fim', 'pos_operatorio_data'])) {
                    $rules[$field] = 'nullable|date';
                } elseif (in_array($field, ['hora_consulta'])) {
                    $rules[$field] = 'nullable|date_format:H:i';
                } elseif (in_array($field, ['status'])) {
                    $rules[$field] = 'nullable|in:agendada,confirmada,realizada,cancelada';
                } elseif (in_array($field, ['paga', 'pedido', 'rupe_gerado', 'rupe_pago', 'agendada_online', 'consulta_online'])) {
                    $rules[$field] = 'nullable|boolean';
                } elseif (in_array($field, ['valor_rupe'])) {
                    $rules[$field] = 'nullable|numeric';
                } else {
                    // Todos os outros campos são strings (textos, textareas, etc)
                    $rules[$field] = 'nullable|string';
                }
            }
            
            $validator = Validator::make($request->all(), $rules);
        } else {
            // Validação padrão para atualizações normais
        $validator = Validator::make($request->all(), [
            'paciente_id' => 'sometimes|exists:pacientes,id',
            'medico_id' => 'sometimes|exists:medicos,id',
            'hospital_id' => 'nullable|exists:hospitais,id',
            'sala_id' => 'nullable|exists:salas_consultas,id',
            'data_consulta' => 'sometimes|date',
            'hora_consulta' => 'nullable|date_format:H:i',
            'tipo_consulta' => 'sometimes|string|max:255',
            'status' => 'sometimes|in:agendada,confirmada,realizada,cancelada',
            'observacoes' => 'nullable|string',
            'queixa_principal' => 'nullable|string',
            'historia_doenca_atual' => 'nullable|string',
            'historia_patologica_pregressa' => 'nullable|string',
            'historia_familiar' => 'nullable|string',
            'historia_social' => 'nullable|string',
            'exame_fisico' => 'nullable|string',
            'pressao_arterial' => 'nullable|string|max:50',
            'frequencia_cardiaca' => 'nullable|string|max:50',
            'frequencia_respiratoria' => 'nullable|string|max:50',
            'temperatura' => 'nullable|string|max:50',
            'peso' => 'nullable|string|max:50',
            'altura' => 'nullable|string|max:50',
            'diagnostico' => 'nullable|string',
            'conduta' => 'nullable|string',
            'prescricao' => 'nullable|string',
            'exames_complementares' => 'nullable|string',
        ]);
        }

        if ($validator->fails()) {
            \Log::error('Erro de validação ao salvar consulta', [
                'consulta_id' => $consulta->id,
                'errors' => $validator->errors()->toArray(),
                'is_salvando_anamnese' => $isSalvandoAnamnese,
            ]);
            return response()->json(['errors' => $validator->errors()], 422);
        }

        // Se está transferindo o paciente (mudando paciente_id), verificar permissões
        if ($request->has('paciente_id') && $request->paciente_id != $consulta->paciente_id) {
            // Apenas atendentes e admins podem transferir vagas
            if (!$user || ($user->role !== 'atendente' && !$user->isAdminMaster() && !$user->isAdminOnly() && !$user->isGestor())) {
                return response()->json([
                    'message' => 'Apenas atendentes e administradores podem transferir vagas.',
                    'errors' => ['paciente_id' => ['Permissão negada']]
                ], 403);
            }
            
            $novoPacienteId = $request->paciente_id;
            $dataConsulta = $request->has('data_consulta') ? $request->data_consulta : $consulta->data_consulta;
            $horaConsulta = $request->has('hora_consulta') ? $request->hora_consulta : $consulta->hora_consulta;
            $medicoId = $request->has('medico_id') ? $request->medico_id : $consulta->medico_id;

            // Verificar se o novo paciente já tem consulta no mesmo horário com o mesmo médico
            $consultaConflito = Consulta::where('paciente_id', $novoPacienteId)
                ->where('medico_id', $medicoId)
                ->whereDate('data_consulta', $dataConsulta)
                ->where('hora_consulta', $horaConsulta)
                ->whereIn('status', ['agendada', 'confirmada'])
                ->where('id', '!=', $consulta->id)
                ->first();

            if ($consultaConflito) {
                return response()->json([
                    'message' => 'O paciente selecionado já possui uma consulta agendada neste mesmo horário',
                    'errors' => [
                        'paciente_id' => [
                            'Este paciente já tem uma consulta agendada para ' . 
                            \Carbon\Carbon::parse($dataConsulta)->format('d/m/Y') . 
                            ' às ' . $horaConsulta
                        ]
                    ]
                ], 422);
            }
        }

        $statusAnterior = $consulta->status;
        $dataConsultaOriginal = $consulta->data_consulta; // Guardar data original antes de atualizar
        
        // Preparar dados para atualização
        $dadosParaAtualizar = $request->all();
        
        // Remover campos que não devem ser salvos diretamente
        unset($dadosParaAtualizar['acao']); // Remover campo de ação (não é campo do modelo)
        
        // Converter strings vazias para null para campos de texto/textarea
        // Isso garante que campos vazios sejam salvos como null ao invés de string vazia
        foreach ($dadosParaAtualizar as $key => $value) {
            if (is_string($value)) {
                // Se for string vazia ou apenas espaços, converter para null
                if (trim($value) === '') {
                    $dadosParaAtualizar[$key] = null;
                }
                // Se for a string "null" (não o valor null), também converter
                elseif (strtolower(trim($value)) === 'null') {
                    $dadosParaAtualizar[$key] = null;
                }
            }
        }
        
        // Filtrar apenas campos que estão no fillable do modelo
        $fillableFields = $consulta->getFillable();
        $dadosParaAtualizar = array_intersect_key($dadosParaAtualizar, array_flip($fillableFields));
        
        // Se está salvando anamnese, garantir que campos null sejam mantidos no array
        // array_intersect_key remove chaves que não existem, mas mantém valores null
        // Então campos null devem estar presentes se foram enviados no request
        
        // Log dos dados recebidos para debug
        if ($request->has('acao') && $request->acao === 'anamnese_atualizada') {
            \Log::info('Salvando anamnese - Dados recebidos do request', [
                'consulta_id' => $consulta->id,
                'campos_recebidos' => array_keys($dadosParaAtualizar),
                'total_campos' => count($dadosParaAtualizar),
                'queixa_principal' => $request->has('queixa_principal') ? ($request->queixa_principal ? 'preenchido (' . strlen($request->queixa_principal) . ' chars)' : 'null') : 'ausente',
                'historia_doenca_atual' => $request->has('historia_doenca_atual') ? ($request->historia_doenca_atual ? 'preenchido (' . strlen($request->historia_doenca_atual) . ' chars)' : 'null') : 'ausente',
                'exame_fisico' => $request->has('exame_fisico') ? ($request->exame_fisico ? 'preenchido (' . strlen($request->exame_fisico) . ' chars)' : 'null') : 'ausente',
                'diagnostico' => $request->has('diagnostico') ? ($request->diagnostico ? 'preenchido (' . strlen($request->diagnostico) . ' chars)' : 'null') : 'ausente',
                'conduta' => $request->has('conduta') ? ($request->conduta ? 'preenchido (' . strlen($request->conduta) . ' chars)' : 'null') : 'ausente',
                'dados_apos_conversao' => [
                    'queixa_principal' => isset($dadosParaAtualizar['queixa_principal']) ? (is_null($dadosParaAtualizar['queixa_principal']) ? 'NULL' : 'valor') : 'não presente',
                    'historia_doenca_atual' => isset($dadosParaAtualizar['historia_doenca_atual']) ? (is_null($dadosParaAtualizar['historia_doenca_atual']) ? 'NULL' : 'valor') : 'não presente',
                    'exame_fisico' => isset($dadosParaAtualizar['exame_fisico']) ? (is_null($dadosParaAtualizar['exame_fisico']) ? 'NULL' : 'valor') : 'não presente',
                    'diagnostico' => isset($dadosParaAtualizar['diagnostico']) ? (is_null($dadosParaAtualizar['diagnostico']) ? 'NULL' : 'valor') : 'não presente',
                    'conduta' => isset($dadosParaAtualizar['conduta']) ? (is_null($dadosParaAtualizar['conduta']) ? 'NULL' : 'valor') : 'não presente',
                ],
            ]);
        }
        
        // Se está mudando o status para confirmada, garantir que seja definido explicitamente
        $mudandoParaConfirmada = $request->has('status') && $request->status === 'confirmada';
        
        if ($mudandoParaConfirmada) {
            $dadosParaAtualizar['status'] = 'confirmada';
            \Log::info('Preparando atualização de status para confirmada', [
                'consulta_id' => $consulta->id,
                'status_anterior' => $statusAnterior,
                'status_novo' => 'confirmada'
            ]);
        }
        
        // Se está salvando anamnese, usar update() diretamente para garantir que campos null sejam salvos
        if ($request->has('acao') && $request->acao === 'anamnese_atualizada') {
            // Preparar dados para update (sem status se estiver mudando para confirmada)
            $dadosParaUpdate = $dadosParaAtualizar;
            if ($mudandoParaConfirmada) {
                unset($dadosParaUpdate['status']);
            }
            
            // Garantir que campos null sejam explicitamente incluídos no array
            // DB::update() só atualiza campos que estão no array, então precisamos incluir todos os campos de anamnese
            $camposAnamnese = [
                'queixa_principal', 'historia_doenca_atual', 'historia_patologica_pregressa',
                'historia_familiar', 'historia_social', 'exame_fisico',
                'pressao_arterial', 'frequencia_cardiaca', 'frequencia_respiratoria',
                'temperatura', 'peso', 'altura', 'diagnostico', 'conduta',
                'prescricao', 'exames_complementares', 'observacoes'
            ];
            
            // Incluir todos os campos de anamnese no update, mesmo se forem null
            foreach ($camposAnamnese as $campo) {
                if (in_array($campo, $fillableFields)) {
                    // Se o campo não está nos dados recebidos, usar null explicitamente
                    if (!array_key_exists($campo, $dadosParaUpdate)) {
                        $dadosParaUpdate[$campo] = null;
                    }
                }
            }
            
            // Log dos dados que serão salvos - usar array_key_exists ao invés de isset para detectar null
            \Log::info('Antes de salvar anamnese - Dados preparados para DB::update', [
                'consulta_id' => $consulta->id,
                'total_campos' => count($dadosParaUpdate),
                'campos_para_atualizar' => array_keys($dadosParaUpdate),
                'queixa_principal' => array_key_exists('queixa_principal', $dadosParaUpdate) ? (is_null($dadosParaUpdate['queixa_principal']) ? 'NULL' : 'valor: ' . substr($dadosParaUpdate['queixa_principal'], 0, 20)) : 'não presente',
                'historia_doenca_atual' => array_key_exists('historia_doenca_atual', $dadosParaUpdate) ? (is_null($dadosParaUpdate['historia_doenca_atual']) ? 'NULL' : 'valor: ' . substr($dadosParaUpdate['historia_doenca_atual'], 0, 20)) : 'não presente',
                'exame_fisico' => array_key_exists('exame_fisico', $dadosParaUpdate) ? (is_null($dadosParaUpdate['exame_fisico']) ? 'NULL' : 'valor: ' . substr($dadosParaUpdate['exame_fisico'], 0, 20)) : 'não presente',
                'diagnostico' => array_key_exists('diagnostico', $dadosParaUpdate) ? (is_null($dadosParaUpdate['diagnostico']) ? 'NULL' : 'valor: ' . substr($dadosParaUpdate['diagnostico'], 0, 20)) : 'não presente',
                'conduta' => array_key_exists('conduta', $dadosParaUpdate) ? (is_null($dadosParaUpdate['conduta']) ? 'NULL' : 'valor: ' . substr($dadosParaUpdate['conduta'], 0, 20)) : 'não presente',
                'prescricao' => array_key_exists('prescricao', $dadosParaUpdate) ? (is_null($dadosParaUpdate['prescricao']) ? 'NULL' : 'valor: ' . substr($dadosParaUpdate['prescricao'], 0, 20)) : 'não presente',
                'valores_reais' => [
                    'historia_doenca_atual' => $dadosParaUpdate['historia_doenca_atual'] ?? 'não existe',
                    'diagnostico' => $dadosParaUpdate['diagnostico'] ?? 'não existe',
                    'conduta' => $dadosParaUpdate['conduta'] ?? 'não existe',
                ],
            ]);
            
            // Adicionar updated_at aos dados para atualização
            $dadosParaUpdate['updated_at'] = now();
            
            // Log do array completo que será enviado para DB::update
            \Log::info('Array completo para DB::update', [
                'consulta_id' => $consulta->id,
                'total_campos_null' => count(array_filter($dadosParaUpdate, fn($v) => is_null($v))),
                'campos_null' => array_keys(array_filter($dadosParaUpdate, fn($v) => is_null($v))),
            ]);
            
            // Construir query SQL manualmente para garantir que campos null sejam atualizados
            // DB::update() pode ignorar campos null em algumas versões do Laravel
            $setClauses = [];
            $bindings = [];
            
            foreach ($dadosParaUpdate as $key => $value) {
                if (is_null($value)) {
                    // Para campos null, usar SET campo = NULL explicitamente
                    $setClauses[] = "`{$key}` = NULL";
                } else {
                    // Para valores não-null, usar bindings
                    $setClauses[] = "`{$key}` = ?";
                    $bindings[] = $value;
                }
            }
            
            $sql = "UPDATE `consultas` SET " . implode(', ', $setClauses) . " WHERE `id` = ?";
            $bindings[] = $consulta->id;
            
            \Log::info('SQL que será executado', [
                'consulta_id' => $consulta->id,
                'sql' => $sql,
                'bindings_count' => count($bindings),
            ]);
            
            // Executar query SQL raw
            $updated = DB::update($sql, $bindings);
            
            \Log::info('DB::update executado', [
                'consulta_id' => $consulta->id,
                'rows_updated' => $updated,
            ]);
            
            // Se está mudando para confirmada, atualizar status separadamente
            if ($mudandoParaConfirmada) {
                DB::table('consultas')
                    ->where('id', $consulta->id)
                    ->update(['status' => 'confirmada', 'updated_at' => now()]);
            }
            
            // Recarregar consulta do banco diretamente do banco de dados
            // Usar DB::table para garantir que campos null sejam retornados
            $consultaAtualizada = DB::table('consultas')
                ->where('id', $consulta->id)
                ->first();
            
            // Atualizar o modelo com os dados do banco
            foreach ((array)$consultaAtualizada as $key => $value) {
                $consulta->setAttribute($key, $value);
            }
            
            \Log::info('Anamnese salva via DB::update - Verificação direta do banco', [
                'consulta_id' => $consulta->id,
                'rows_updated' => $updated,
                'queixa_principal' => $consultaAtualizada->queixa_principal ? 'salvo (' . strlen($consultaAtualizada->queixa_principal) . ' chars)' : 'NULL',
                'historia_doenca_atual' => $consultaAtualizada->historia_doenca_atual !== null ? 'salvo (' . strlen($consultaAtualizada->historia_doenca_atual) . ' chars)' : 'NULL',
                'exame_fisico' => $consultaAtualizada->exame_fisico ? 'salvo (' . strlen($consultaAtualizada->exame_fisico) . ' chars)' : 'NULL',
                'diagnostico' => $consultaAtualizada->diagnostico !== null ? 'salvo (' . strlen($consultaAtualizada->diagnostico) . ' chars)' : 'NULL',
                'conduta' => $consultaAtualizada->conduta !== null ? 'salvo (' . strlen($consultaAtualizada->conduta) . ' chars)' : 'NULL',
                'prescricao' => $consultaAtualizada->prescricao !== null ? 'salvo (' . strlen($consultaAtualizada->prescricao) . ' chars)' : 'NULL',
                'valores_reais' => [
                    'historia_doenca_atual' => $consultaAtualizada->historia_doenca_atual,
                    'diagnostico' => $consultaAtualizada->diagnostico,
                    'conduta' => $consultaAtualizada->conduta,
                    'prescricao' => $consultaAtualizada->prescricao,
                ],
            ]);
            
            $saved = $updated !== false;
        } else {
            // Atualização normal (não é anamnese)
        // Atualizar campos do request (exceto status se estiver mudando para confirmada)
        if ($mudandoParaConfirmada) {
            // Atualizar todos os campos exceto status primeiro
            $dadosSemStatus = $dadosParaAtualizar;
            unset($dadosSemStatus['status']);
            if (!empty($dadosSemStatus)) {
                    foreach ($dadosSemStatus as $key => $value) {
                        if (in_array($key, $consulta->getFillable())) {
                            $consulta->$key = $value;
                        }
                    }
            }
            // Depois definir status explicitamente
            $consulta->status = 'confirmada';
        } else {
                // Se não está mudando para confirmada, atualizar campos diretamente
                foreach ($dadosParaAtualizar as $key => $value) {
                    if (in_array($key, $consulta->getFillable())) {
                        $consulta->$key = $value;
                    }
                }
        }
        
        \Log::info('Antes de salvar', [
            'consulta_id' => $consulta->id,
            'status_no_modelo' => $consulta->status,
            'status_esperado' => $mudandoParaConfirmada ? 'confirmada' : ($request->has('status') ? $request->status : 'sem mudança')
        ]);
        
        // Salvar explicitamente
        $saved = $consulta->save();
        }
        
        // Log após salvar para verificar se foi salvo corretamente
        if ($request->has('acao') && $request->acao === 'anamnese_atualizada') {
            $consulta->refresh(); // Recarregar do banco
            \Log::info('Após salvar anamnese - Dados salvos no banco', [
                'consulta_id' => $consulta->id,
                'saved' => $saved,
                'queixa_principal' => $consulta->queixa_principal ? 'salvo' : 'não salvo',
                'historia_doenca_atual' => $consulta->historia_doenca_atual ? 'salvo' : 'não salvo',
                'exame_fisico' => $consulta->exame_fisico ? 'salvo' : 'não salvo',
                'diagnostico' => $consulta->diagnostico ? 'salvo' : 'não salvo',
                'conduta' => $consulta->conduta ? 'salvo' : 'não salvo',
            ]);
        }
        
        if (!$saved) {
            \Log::error('Falha ao salvar consulta', [
                'consulta_id' => $consulta->id,
                'status' => $consulta->status
            ]);
        }
        
        // Se está salvando anamnese e é a primeira consulta realizada do paciente,
        // salvar dados históricos no perfil do paciente
        if ($request->has('acao') && $request->acao === 'anamnese_atualizada') {
            $paciente = $consulta->paciente;
            
            if ($paciente) {
                // Verificar se é a primeira consulta realizada deste paciente
                $primeiraConsulta = Consulta::where('paciente_id', $paciente->id)
                    ->where('status', 'realizada')
                    ->orderBy('data_consulta', 'asc')
                    ->orderBy('created_at', 'asc')
                    ->first();
                
                // Se esta é a primeira consulta realizada, salvar histórico no paciente
                if ($primeiraConsulta && $primeiraConsulta->id === $consulta->id) {
                    $dadosHistoricos = [];
                    
                    // Campos históricos gerais que devem ser salvos no paciente
                    $camposHistoricosGerais = [
                        'historia_patologica_pregressa',
                        'historia_familiar',
                        'historia_social',
                        'alergias',
                        'medicacoes_uso_continuo',
                        'cirurgias_anteriores',
                        'doencas_cronicas',
                    ];
                    
                    // Campos históricos específicos por especialidade
                    $camposHistoricosEspecificos = [
                        // Ginecologia/Obstetrícia
                        'menarca',
                        'gestacoes',
                        'partos',
                        'abortos',
                        'historia_gestacional',
                        // Cardiologia
                        'fatores_risco',
                        'fatores_risco_cardiovascular',
                        // Dermatologia
                        'exposicao_solar',
                        // Psiquiatria
                        'historia_psiquiatrica',
                        'uso_substancias',
                        // Pneumologia
                        'historia_tabagismo',
                        'exposicao_ocupacional',
                        // Gastroenterologia
                        'historia_alimentar',
                        // Nefrologia
                        'historia_renal',
                    ];
                    
                    // Coletar todos os campos históricos do request
                    $todosCamposHistoricos = array_merge($camposHistoricosGerais, $camposHistoricosEspecificos);
                    
                    foreach ($todosCamposHistoricos as $campo) {
                        if ($request->has($campo) && $request->$campo) {
                            // Mapear fatores_risco para fatores_risco_cardiovascular se necessário
                            if ($campo === 'fatores_risco') {
                                $dadosHistoricos['fatores_risco_cardiovascular'] = $request->fatores_risco;
                            } else {
                                $dadosHistoricos[$campo] = $request->$campo;
                            }
                        }
                    }
                    
                    // Se houver dados históricos para salvar, atualizar o paciente
                    if (!empty($dadosHistoricos)) {
                        $paciente->update($dadosHistoricos);
                    }
                }
            }
        }
        
        // Recarregar do banco para garantir que temos os dados atualizados
        $consulta->refresh();
        
        // Verificar se foi salvo corretamente
        \Log::info('Consulta salva no banco', [
            'consulta_id' => $consulta->id,
            'status_salvo' => $consulta->status,
            'status_esperado' => $mudandoParaConfirmada ? 'confirmada' : ($request->has('status') ? $request->status : 'sem mudança'),
            'saved' => $saved
        ]);
        
        // Log detalhado após salvar anamnese
        if ($request->has('acao') && $request->acao === 'anamnese_atualizada') {
            \Log::info('Anamnese salva - Verificação final no banco', [
                'consulta_id' => $consulta->id,
                'queixa_principal' => $consulta->queixa_principal ? 'salvo (' . strlen($consulta->queixa_principal) . ' chars)' : 'NULL',
                'historia_doenca_atual' => $consulta->historia_doenca_atual ? 'salvo (' . strlen($consulta->historia_doenca_atual) . ' chars)' : 'NULL',
                'exame_fisico' => $consulta->exame_fisico ? 'salvo (' . strlen($consulta->exame_fisico) . ' chars)' : 'NULL',
                'diagnostico' => $consulta->diagnostico ? 'salvo (' . strlen($consulta->diagnostico) . ' chars)' : 'NULL',
                'conduta' => $consulta->conduta ? 'salvo (' . strlen($consulta->conduta) . ' chars)' : 'NULL',
                'prescricao' => $consulta->prescricao ? 'salvo (' . strlen($consulta->prescricao) . ' chars)' : 'NULL',
            ]);
        }
        
        // Se o status não foi salvo corretamente, tentar salvar novamente usando update direto
        if ($mudandoParaConfirmada && $consulta->status !== 'confirmada') {
            \Log::warning('Status não foi salvo corretamente após save(), tentando update() direto', [
                'consulta_id' => $consulta->id,
                'status_atual' => $consulta->status,
                'status_esperado' => 'confirmada'
            ]);
            
            // Tentar update direto no banco
            $updated = DB::table('consultas')
                ->where('id', $consulta->id)
                ->update(['status' => 'confirmada', 'updated_at' => now()]);
            
            $consulta->refresh();
            \Log::info('Status atualizado via DB direto', [
                'consulta_id' => $consulta->id,
                'status_apos_update_direto' => $consulta->status,
                'rows_updated' => $updated
            ]);
        }

        // Se a consulta foi cancelada e tem RUPE gerado, cancelar o RUPE também
        if ($statusAnterior !== 'cancelada' && $consulta->status === 'cancelada') {
            $temRupeGerado = $consulta->rupe_gerado || $consulta->numero_rupe;
            
            if ($temRupeGerado && $consulta->numero_rupe) {
                try {
                    // Obter hospital_id da consulta para usar credenciais corretas
                    $hospitalIdRupeConsulta = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? null;
                    $rupeService = new RupeService($hospitalIdRupeConsulta);
                    
                    // Cancelar RUPE na API
                    $resultado = $rupeService->cancelarRupe(
                        $consulta->numero_rupe,
                        $consulta->numero_dc,
                        'saudeconecta',
                        null // idOrigem pode ser null
                    );
                    
                    if ($resultado['success']) {
                        // Atualizar estado do RUPE no banco
                        $consulta->estado_rupe = 'C';
                        $consulta->estado_rupe_descricao = 'CANCELADA';
                        $consulta->rupe_pago = false;
                        $consulta->save();
                        
                        \Log::info('RUPE cancelada automaticamente ao cancelar consulta', [
                            'consulta_id' => $consulta->id,
                            'numero_rupe' => $consulta->numero_rupe,
                        ]);
                    } else {
                        \Log::warning('Erro ao cancelar RUPE ao cancelar consulta', [
                            'consulta_id' => $consulta->id,
                            'numero_rupe' => $consulta->numero_rupe,
                            'erro' => $resultado['message'] ?? 'Erro desconhecido',
                        ]);
                        // Não interrompe o fluxo - apenas loga o erro
                    }
                } catch (\Exception $e) {
                    \Log::error('Exceção ao cancelar RUPE ao cancelar consulta: ' . $e->getMessage(), [
                        'consulta_id' => $consulta->id,
                        'numero_rupe' => $consulta->numero_rupe,
                        'trace' => $e->getTraceAsString(),
                    ]);
                    // Não interrompe o fluxo - apenas loga o erro
                }
            }
        }

        // SMS só quando status muda para confirmada; sempre enviar, sem perguntar
        if ($statusAnterior !== $consulta->status && $consulta->status === 'confirmada') {
            try {
                $smsService = app(SmsService::class);
                $consulta->load(['paciente', 'medico', 'hospital']);
                if ($consulta->paciente && $consulta->paciente->telefone) {
                    $result = $smsService->sendConsultaConfirmacao($consulta);
                    if (!$result['success']) {
                        \Log::warning('Falha ao enviar SMS de confirmação', [
                            'consulta_id' => $consulta->id,
                            'error' => $result['error'] ?? 'Erro desconhecido'
                        ]);
                    } else {
                        \Log::info('SMS de confirmação enviado com sucesso', [
                            'consulta_id' => $consulta->id,
                            'telefone' => $consulta->paciente->telefone
                        ]);
                    }
                } else {
                    \Log::info('SMS não enviado: paciente sem telefone', [
                        'consulta_id' => $consulta->id,
                        'paciente_id' => $consulta->paciente_id
                    ]);
                }
            } catch (\Exception $e) {
                // Log do erro mas não interrompe o fluxo
                \Log::error('Erro ao enviar SMS automático: ' . $e->getMessage(), [
                    'consulta_id' => $consulta->id,
                    'status_anterior' => $statusAnterior,
                    'status_novo' => $consulta->status,
                    'trace' => $e->getTraceAsString()
                ]);
            }
        }

        // Atualizar contador de campanhas se status mudou para "realizada"
        if ($statusAnterior !== 'realizada' && $consulta->status === 'realizada') {
            $campanhas = $consulta->campanhas;
            $dataAtual = \Carbon\Carbon::now();
            $dataOriginal = \Carbon\Carbon::parse($dataConsultaOriginal);
            
            // Se foi atendida antes da data original E está em uma campanha, liberar a vaga original
            if ($dataAtual->lt($dataOriginal) && $campanhas->count() > 0) {
                // Verificar se já não existe uma consulta agendada para essa data/hora/médico
                $consultaExistente = Consulta::where('medico_id', $consulta->medico_id)
                    ->whereDate('data_consulta', $dataConsultaOriginal)
                    ->where('hora_consulta', $consulta->hora_consulta)
                    ->whereIn('status', ['agendada', 'confirmada'])
                    ->where('id', '!=', $consulta->id)
                    ->first();
                
                if (!$consultaExistente) {
                    // Criar nova consulta agendada para a data original (liberar a vaga)
                    // Nota: paciente_id é obrigatório, então mantemos o mesmo paciente
                    // mas a consulta pode ser cancelada/reagendada para outro paciente
                    $novaConsulta = Consulta::create([
                        'paciente_id' => $consulta->paciente_id, // Mantém paciente original (pode ser reatribuída)
                        // Garantir que campos de RUPE sejam inicializados como NULL/false
                        'rupe_gerado' => false,
                        'rupe_pago' => false,
                        'numero_rupe' => null,
                        'numero_dc' => null,
                        'valor_rupe' => null,
                        'codigo_imposto_rupe' => null,
                        'data_vencimento_rupe' => null,
                        'data_geracao_rupe' => null,
                        'estado_rupe' => null,
                        'estado_rupe_descricao' => null,
                        'medico_id' => $consulta->medico_id,
                        'hospital_id' => $consulta->hospital_id,
                        'hospital_destino_id' => $consulta->hospital_destino_id,
                        'sala_id' => $consulta->sala_id,
                        'data_consulta' => $dataConsultaOriginal,
                        'hora_consulta' => $consulta->hora_consulta,
                        'tipo_consulta' => $consulta->tipo_consulta,
                        'status' => 'agendada',
                        'observacoes' => '[VAGA LIBERADA] Consulta original (ID: ' . $consulta->id . ') foi atendida antecipadamente na campanha em ' . $dataAtual->format('d/m/Y') . '. Esta vaga está disponível para reatribuição.',
                        'agendada_online' => $consulta->agendada_online,
                    ]);
                    
                    \Log::info('Vaga liberada: Consulta ' . $consulta->id . ' atendida em ' . $dataAtual->format('d/m/Y') . 
                              ', nova consulta ' . $novaConsulta->id . ' criada para ' . $dataOriginal->format('d/m/Y') . ' (vaga disponível para reatribuição)');
                } else {
                    \Log::info('Vaga não liberada: Já existe consulta agendada para ' . $dataOriginal->format('d/m/Y') . ' às ' . $consulta->hora_consulta);
                }
            }
            
            foreach ($campanhas as $campanha) {
                $campanhaController = new \App\Http\Controllers\Api\CampanhaController();
                $campanhaController->atualizarContador($campanha->id);
                // Marcar como atendida na campanha
                \DB::table('campanha_consulta')
                    ->where('campanha_id', $campanha->id)
                    ->where('consulta_id', $consulta->id)
                    ->update(['atendida_na_campanha' => true]);
            }
        }

        // Recarregar consulta com todos os relacionamentos e garantir que todos os campos estão atualizados
        $consulta->refresh();
        $consulta->load(['paciente', 'medico.hospital', 'sala', 'hospital', 'hospitalDestino']);
        
        // Log final antes de retornar - verificar se os dados foram salvos
        if ($request->has('acao') && $request->acao === 'anamnese_atualizada') {
            \Log::info('Retornando consulta atualizada após salvar anamnese', [
                'consulta_id' => $consulta->id,
                'queixa_principal' => $consulta->queixa_principal ? 'presente (' . strlen($consulta->queixa_principal) . ' chars)' : 'NULL',
                'historia_doenca_atual' => $consulta->historia_doenca_atual ? 'presente (' . strlen($consulta->historia_doenca_atual) . ' chars)' : 'NULL',
                'exame_fisico' => $consulta->exame_fisico ? 'presente (' . strlen($consulta->exame_fisico) . ' chars)' : 'NULL',
                'diagnostico' => $consulta->diagnostico ? 'presente (' . strlen($consulta->diagnostico) . ' chars)' : 'NULL',
                'conduta' => $consulta->conduta ? 'presente (' . strlen($consulta->conduta) . ' chars)' : 'NULL',
                'prescricao' => $consulta->prescricao ? 'presente (' . strlen($consulta->prescricao) . ' chars)' : 'NULL',
            ]);
        }

        // Retornar de forma consistente com o formato { message: "...", data: {...} }
        return response()->json([
            'message' => 'Consulta atualizada com sucesso!',
            'data' => $consulta
        ]);
    }

    public function destroy($id)
    {
        $user = auth()->user();
        
        if (!$user) {
            return response()->json([
                'message' => 'Usuário não autenticado.'
            ], 401);
        }
        
        $consulta = Consulta::findOrFail($id);
        
        // Apenas admins podem deletar consultas
        if (!$user->isAdmin() && !$user->isAdminMaster()) {
            return response()->json([
                'message' => 'Apenas administradores podem deletar consultas.'
            ], 403);
        }
        
        // Verificar se o admin pode deletar consultas da sua instituição (qualquer estado: agendada, confirmada, realizada, cancelada)
        $temPermissao = false;
        
        if ($user->isAdminMaster()) {
            $temPermissao = true;
        } elseif ($user->isAdmin() && $user->hospital_id) {
            if ($consulta->hospital_id === $user->hospital_id || 
                $consulta->hospital_destino_id === $user->hospital_id) {
                $temPermissao = true;
            }
        }
        
        if (!$temPermissao) {
            return response()->json([
                'message' => 'Você só pode deletar consultas da sua instituição.'
            ], 403);
        }
        
        // Cancelar RUPE da consulta se existir
        if ($consulta->rupe_gerado && $consulta->numero_rupe) {
            try {
                $hospitalIdRupeConsulta = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? null;
                $rupeService = new RupeService($hospitalIdRupeConsulta);
                
                $resultado = $rupeService->cancelarRupe(
                    $consulta->numero_rupe,
                    $consulta->numero_dc,
                    'saudeconecta',
                    'consulta' . str_pad($consulta->id, 6, '0', STR_PAD_LEFT)
                );
                
                if ($resultado['success']) {
                    \Log::info('RUPE cancelada ao deletar consulta', [
                        'consulta_id' => $consulta->id,
                        'numero_rupe' => $consulta->numero_rupe,
                    ]);
                } else {
                    \Log::warning('Erro ao cancelar RUPE ao deletar consulta', [
                        'consulta_id' => $consulta->id,
                        'numero_rupe' => $consulta->numero_rupe,
                        'erro' => $resultado['message'] ?? 'Erro desconhecido',
                    ]);
                }
            } catch (\Exception $e) {
                \Log::error('Exceção ao cancelar RUPE ao deletar consulta: ' . $e->getMessage(), [
                    'consulta_id' => $consulta->id,
                    'numero_rupe' => $consulta->numero_rupe,
                    'trace' => $e->getTraceAsString(),
                ]);
            }
        }
        
        // Buscar todas as solicitações de exames relacionadas à consulta
        $solicitacoesExames = SolicitacaoExameLaboratorio::with(['exame:id,nome,codigo', 'medicoSolicitante:id,nome,crm'])
            ->where('consulta_id', $consulta->id)
            ->get();
        
        // Cancelar RUPEs das solicitações de exames antes de deletar
        foreach ($solicitacoesExames as $solicitacao) {
            if ($solicitacao->rupe_gerado && $solicitacao->numero_rupe) {
                try {
                    $hospitalIdRupe = $solicitacao->hospital_id ?? $consulta->hospital_id ?? $consulta->hospital_destino_id ?? null;
                    $rupeService = new RupeService($hospitalIdRupe);
                    
                    $resultado = $rupeService->cancelarRupe(
                        $solicitacao->numero_rupe,
                        $solicitacao->numero_dc,
                        'saudeconecta',
                        'exame' . str_pad($solicitacao->id, 6, '0', STR_PAD_LEFT)
                    );
                    
                    if ($resultado['success']) {
                        \Log::info('RUPE de exame cancelada ao deletar consulta', [
                            'consulta_id' => $consulta->id,
                            'solicitacao_id' => $solicitacao->id,
                            'numero_rupe' => $solicitacao->numero_rupe,
                        ]);
                    } else {
                        \Log::warning('Erro ao cancelar RUPE de exame ao deletar consulta', [
                            'consulta_id' => $consulta->id,
                            'solicitacao_id' => $solicitacao->id,
                            'numero_rupe' => $solicitacao->numero_rupe,
                            'erro' => $resultado['message'] ?? 'Erro desconhecido',
                        ]);
                    }
                } catch (\Exception $e) {
                    \Log::error('Exceção ao cancelar RUPE de exame ao deletar consulta: ' . $e->getMessage(), [
                        'consulta_id' => $consulta->id,
                        'solicitacao_id' => $solicitacao->id,
                        'numero_rupe' => $solicitacao->numero_rupe,
                        'trace' => $e->getTraceAsString(),
                    ]);
                }
            }
        }
        
        // Deletar todas as solicitações de exames relacionadas à consulta
        SolicitacaoExameLaboratorio::where('consulta_id', $consulta->id)->delete();
        
        // Se tiver sala de videoconferência, deletar também
        if ($consulta->sala_videoconferencia) {
            try {
                // Tentar deletar sala de videoconferência se configurado
                $dailyApiKey = env('DAILY_API_KEY');
                if ($dailyApiKey) {
                    $response = \Illuminate\Support\Facades\Http::withHeaders([
                        'Authorization' => 'Bearer ' . $dailyApiKey,
                    ])->delete('https://api.daily.co/v1/rooms/' . $consulta->sala_videoconferencia);
                }
            } catch (\Exception $e) {
                // Ignorar erro ao deletar sala - não é crítico
                \Log::warning('Erro ao deletar sala de videoconferência: ' . $e->getMessage());
            }
        }
        
        // Registrar auditoria antes de deletar
        try {
            $this->auditDeleted($consulta, "Consulta realizada excluída pelo admin");
        } catch (\Exception $e) {
            \Log::warning('Erro ao registrar auditoria ao deletar consulta: ' . $e->getMessage());
        }
        
        $consulta->delete();

        return response()->json(['message' => 'Consulta removida com sucesso']);
    }

    /**
     * Deletar múltiplas consultas
     */
    public function destroyMultiple(Request $request)
    {
        $user = auth()->user();
        
        if (!$user) {
            return response()->json([
                'message' => 'Usuário não autenticado.'
            ], 401);
        }
        
        $validator = Validator::make($request->all(), [
            'ids' => 'required|array',
            'ids.*' => 'required|integer|exists:consultas,id',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $ids = $request->ids;
        $deleted = 0;
        $errors = [];

        foreach ($ids as $id) {
            try {
                $consulta = Consulta::find($id);
                if ($consulta) {
                    // Verificar permissões para deletar esta consulta específica
                    $temPermissao = false;
                    
                    if ($user->isAdminMaster()) {
                        // Admin master pode deletar qualquer consulta
                        $temPermissao = true;
                    } elseif ($user->isAdmin() && $user->hospital_id) {
                        // Admin pode deletar consultas do seu hospital (origem ou destino)
                        if ($consulta->hospital_id === $user->hospital_id || 
                            $consulta->hospital_destino_id === $user->hospital_id) {
                            $temPermissao = true;
                        }
                    } elseif ($user->isGestor() && $user->hospital_id) {
                        // Gestor (hospital municipal) pode deletar consultas que ele criou
                        if ($consulta->hospital_id === $user->hospital_id) {
                            $temPermissao = true;
                        }
                    }
                    
                    if (!$temPermissao) {
                        $errors[] = "Consulta ID {$id}: Você não tem permissão para deletar esta consulta.";
                        continue;
                    }
                    // Cancelar RUPE da consulta se existir
                    if ($consulta->rupe_gerado && $consulta->numero_rupe) {
                        try {
                            $hospitalIdRupeConsulta = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? null;
                            $rupeService = new RupeService($hospitalIdRupeConsulta);
                            
                            $resultado = $rupeService->cancelarRupe(
                                $consulta->numero_rupe,
                                $consulta->numero_dc,
                                'saudeconecta',
                                'consulta' . str_pad($consulta->id, 6, '0', STR_PAD_LEFT)
                            );
                            
                            if ($resultado['success']) {
                                \Log::info('RUPE cancelada ao deletar consulta (múltiplas)', [
                                    'consulta_id' => $consulta->id,
                                    'numero_rupe' => $consulta->numero_rupe,
                                ]);
                            }
                        } catch (\Exception $e) {
                            \Log::warning('Erro ao cancelar RUPE ao deletar consulta (múltiplas): ' . $e->getMessage());
                        }
                    }
                    
                    // Buscar todas as solicitações de exames relacionadas à consulta
                    $solicitacoesExames = SolicitacaoExameLaboratorio::with(['exame:id,nome,codigo', 'medicoSolicitante:id,nome,crm'])
            ->where('consulta_id', $consulta->id)
            ->get();
                    
                    // Cancelar RUPEs das solicitações de exames antes de deletar
                    foreach ($solicitacoesExames as $solicitacao) {
                        if ($solicitacao->rupe_gerado && $solicitacao->numero_rupe) {
                            try {
                                $hospitalIdRupe = $solicitacao->hospital_id ?? $consulta->hospital_id ?? $consulta->hospital_destino_id ?? null;
                                $rupeService = new RupeService($hospitalIdRupe);
                                
                                $resultado = $rupeService->cancelarRupe(
                                    $solicitacao->numero_rupe,
                                    $solicitacao->numero_dc,
                                    'saudeconecta',
                                    'exame' . str_pad($solicitacao->id, 6, '0', STR_PAD_LEFT)
                                );
                                
                                if ($resultado['success']) {
                                    \Log::info('RUPE de exame cancelada ao deletar consulta (múltiplas)', [
                                        'consulta_id' => $consulta->id,
                                        'solicitacao_id' => $solicitacao->id,
                                        'numero_rupe' => $solicitacao->numero_rupe,
                                    ]);
                                }
                            } catch (\Exception $e) {
                                \Log::warning('Erro ao cancelar RUPE de exame ao deletar consulta (múltiplas): ' . $e->getMessage());
                            }
                        }
                    }
                    
                    // Deletar todas as solicitações de exames relacionadas à consulta
                    SolicitacaoExameLaboratorio::where('consulta_id', $consulta->id)->delete();
                    
                    // Deletar sala de videoconferência se existir
                    if ($consulta->sala_videoconferencia) {
                        try {
                            $dailyApiKey = env('DAILY_API_KEY');
                            if ($dailyApiKey) {
                                \Illuminate\Support\Facades\Http::withHeaders([
                                    'Authorization' => 'Bearer ' . $dailyApiKey,
                                ])->delete('https://api.daily.co/v1/rooms/' . $consulta->sala_videoconferencia);
                            }
                        } catch (\Exception $e) {
                            // Ignorar erro
                        }
                    }
                    
                    $consulta->delete();
                    $deleted++;
                }
            } catch (\Exception $e) {
                $errors[] = "Erro ao deletar consulta ID {$id}: " . $e->getMessage();
            }
        }

        return response()->json([
            'message' => "{$deleted} consulta(s) removida(s) com sucesso",
            'deleted' => $deleted,
            'total' => count($ids),
            'errors' => $errors,
        ]);
    }

    /**
     * Deletar todas as consultas (cuidado!)
     */
    public function destroyAll(Request $request)
    {
        try {
            // Verificar se é admin
            $user = $request->user();
            if (!$user || (!$user->isAdmin() && !$user->isAdminMaster())) {
                return response()->json([
                    'message' => 'Apenas administradores podem deletar todas as consultas'
                ], 403);
            }

            // Confirmar ação
            if (!$request->has('confirm') || $request->confirm !== 'true') {
                return response()->json([
                    'message' => 'Confirmação necessária. Envie confirm=true para deletar todas as consultas.',
                    'requires_confirmation' => true,
                ], 400);
            }

            $total = Consulta::count();
            
            if ($total === 0) {
                return response()->json([
                    'message' => 'Não há consultas para deletar',
                    'deleted' => 0,
                ]);
            }
            
            // Buscar todas as consultas antes de deletar
            $consultas = Consulta::all();
            $consultaIds = $consultas->pluck('id')->toArray();
            
            // Cancelar RUPEs das consultas e exames antes de deletar
            foreach ($consultas as $consulta) {
                // Cancelar RUPE da consulta se existir
                if ($consulta->rupe_gerado && $consulta->numero_rupe) {
                    try {
                        $hospitalIdRupeConsulta = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? null;
                        $rupeService = new RupeService($hospitalIdRupeConsulta);
                        
                        $resultado = $rupeService->cancelarRupe(
                            $consulta->numero_rupe,
                            $consulta->numero_dc,
                            'saudeconecta',
                            'consulta' . str_pad($consulta->id, 6, '0', STR_PAD_LEFT)
                        );
                        
                        if ($resultado['success']) {
                            \Log::info('RUPE cancelada ao deletar todas as consultas', [
                                'consulta_id' => $consulta->id,
                                'numero_rupe' => $consulta->numero_rupe,
                            ]);
                        }
                    } catch (\Exception $e) {
                        \Log::warning('Erro ao cancelar RUPE ao deletar todas as consultas: ' . $e->getMessage());
                    }
                }
                
                // Buscar e cancelar RUPEs das solicitações de exames relacionadas
                $solicitacoesExames = SolicitacaoExameLaboratorio::with(['exame:id,nome,codigo', 'medicoSolicitante:id,nome,crm'])
            ->where('consulta_id', $consulta->id)
            ->get();
                foreach ($solicitacoesExames as $solicitacao) {
                    if ($solicitacao->rupe_gerado && $solicitacao->numero_rupe) {
                        try {
                            $hospitalIdRupe = $solicitacao->hospital_id ?? $consulta->hospital_id ?? $consulta->hospital_destino_id ?? null;
                            $rupeService = new RupeService($hospitalIdRupe);
                            
                            $resultado = $rupeService->cancelarRupe(
                                $solicitacao->numero_rupe,
                                $solicitacao->numero_dc,
                                'saudeconecta',
                                'exame' . str_pad($solicitacao->id, 6, '0', STR_PAD_LEFT)
                            );
                            
                            if ($resultado['success']) {
                                \Log::info('RUPE de exame cancelada ao deletar todas as consultas', [
                                    'consulta_id' => $consulta->id,
                                    'solicitacao_id' => $solicitacao->id,
                                    'numero_rupe' => $solicitacao->numero_rupe,
                                ]);
                            }
                        } catch (\Exception $e) {
                            \Log::warning('Erro ao cancelar RUPE de exame ao deletar todas as consultas: ' . $e->getMessage());
                        }
                    }
                }
            }
            
            // Deletar todas as solicitações de exames relacionadas às consultas
            if (!empty($consultaIds)) {
                SolicitacaoExameLaboratorio::whereIn('consulta_id', $consultaIds)->delete();
            }
            
            // Deletar salas de videoconferência primeiro
            $consultasComSala = Consulta::select('id', 'sala_videoconferencia')
                ->whereNotNull('sala_videoconferencia')
                ->get();
            $dailyApiKey = env('DAILY_API_KEY');
            
            foreach ($consultasComSala as $consulta) {
                try {
                    if ($dailyApiKey && $consulta->sala_videoconferencia) {
                        \Illuminate\Support\Facades\Http::withHeaders([
                            'Authorization' => 'Bearer ' . $dailyApiKey,
                        ])->delete('https://api.daily.co/v1/rooms/' . $consulta->sala_videoconferencia);
                    }
                } catch (\Exception $e) {
                    // Ignorar erro - não é crítico
                    \Log::warning('Erro ao deletar sala de videoconferência: ' . $e->getMessage());
                }
            }
            
            // Deletar todas as consultas (usar delete() em vez de truncate() para respeitar foreign keys)
            $deleted = Consulta::query()->delete();

            return response()->json([
                'message' => "Todas as {$deleted} consulta(s) foram removidas com sucesso",
                'deleted' => $deleted,
            ]);
        } catch (\Exception $e) {
            \Log::error('Erro ao deletar todas as consultas: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            
            return response()->json([
                'message' => 'Erro ao deletar consultas: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Gerar recibo da consulta em PDF
     */
    public function gerarRecibo($id)
    {
        try {
            $consulta = Consulta::with([
                'paciente',
                'medico',
                'medico.hospital',
                'hospital',
                'sala'
            ])->findOrFail($id);

            $user = auth()->user();

            // Verificar permissão - apenas usuários do mesmo hospital podem gerar recibos
            $temAcesso = false;
            if ($user->isAdminMaster()) {
                $temAcesso = true;
            } elseif ($user->hospital_id && $consulta->hospital_id === $user->hospital_id) {
                $temAcesso = true;
            } elseif ($user->hospital_id && $consulta->hospital_destino_id === $user->hospital_id) {
                $temAcesso = true;
            } elseif ($user->hospital_id && $consulta->medico && $consulta->medico->hospital_id === $user->hospital_id) {
                $temAcesso = true;
            }

            if (!$temAcesso) {
                return response()->json([
                    'message' => 'Acesso negado. Você não tem permissão para gerar recibos desta consulta.'
                ], 403);
            }

            // Verificar se a consulta está agendada
            if ($consulta->status !== 'agendada') {
                return response()->json([
                    'message' => 'Apenas consultas agendadas podem ter recibos gerados.'
                ], 422);
            }

            // Preparar dados comuns do cabeçalho baseado no hospital da consulta
            $hospitalId = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? ($consulta->medico->hospital_id ?? null);
            $dadosComuns = $this->prepararDadosComuns($hospitalId);

            // Dados para o PDF
            $data = array_merge($dadosComuns, [
                'consulta' => $consulta,
            ]);

            // Gerar PDF
            $pdf = Pdf::loadView('recibos.consulta', $data);
            
            // Nome do arquivo
            $nomeArquivo = 'recibo-consulta-' . $consulta->id . '-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            return $pdf->download($nomeArquivo);
        } catch (\Exception $e) {
            \Log::error('Erro ao gerar recibo: ' . $e->getMessage(), [
                'consulta_id' => $id,
                'trace' => $e->getTraceAsString(),
            ]);
            
            return response()->json([
                'message' => 'Erro ao gerar recibo: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Buscar histórico completo do paciente (consultas, atendimentos e banco de urgência)
     */
    /**
     * Retorna o histórico completo do paciente incluindo consultas, atendimentos e banco de urgência
     * de TODOS os médicos (não filtra por médico_id para permitir que médicos vejam histórico de outros médicos).
     * Inclui explicitamente prescrição, exames solicitados e demais detalhes para o modal de histórico.
     */
    public function historicoCompletoPaciente($pacienteId)
    {
        try {
            $formatDate = function ($d) {
                if (!$d) return null;
                return $d instanceof \DateTimeInterface ? $d->format('Y-m-d') : $d;
            };

            // Buscar TODAS as consultas do paciente, independente do médico
            $consultas = Consulta::where('paciente_id', $pacienteId)
                ->with(['medico', 'hospital', 'hospitalDestino', 'solicitacoesExames.exame'])
                ->orderBy('data_consulta', 'desc')
                ->get()
                ->map(function ($consulta) use ($formatDate) {
                    $solicitacoes = [];
                    foreach ($consulta->solicitacoesExames ?? [] as $s) {
                        $solicitacoes[] = [
                            'id' => $s->id,
                            'status' => $s->status,
                            'observacoes' => $s->observacoes,
                            'data_agendamento_laboratorio' => $formatDate($s->data_agendamento_laboratorio),
                            'turno_agendamento' => $s->turno_agendamento,
                            'motivo_recusa' => $s->motivo_recusa,
                            'resultado' => !empty($s->resultado),
                            'arquivo_resultado' => !empty($s->arquivo_resultado),
                            'exame' => $s->exame ? ['nome' => $s->exame->nome, 'codigo' => $s->exame->codigo ?? null] : null,
                        ];
                    }
                    $detalhes = $consulta->toArray();
                    $detalhes['solicitacoes_exames'] = $solicitacoes;
                    $detalhes['solicitacoesExames'] = $solicitacoes;
                    $detalhes['prescricao'] = $consulta->prescricao;
                    $detalhes['diagnostico'] = $consulta->diagnostico;
                    $detalhes['conduta'] = $consulta->conduta;
                    $detalhes['queixa_principal'] = $consulta->queixa_principal;
                    $detalhes['historia_doenca_atual'] = $consulta->historia_doenca_atual;
                    $detalhes['historia_patologica_pregressa'] = $consulta->historia_patologica_pregressa;
                    $detalhes['historia_familiar'] = $consulta->historia_familiar;
                    $detalhes['historia_social'] = $consulta->historia_social;
                    $detalhes['exame_fisico'] = $consulta->exame_fisico;
                    $detalhes['pressao_arterial'] = $consulta->pressao_arterial;
                    $detalhes['frequencia_cardiaca'] = $consulta->frequencia_cardiaca;
                    $detalhes['frequencia_respiratoria'] = $consulta->frequencia_respiratoria;
                    $detalhes['temperatura'] = $consulta->temperatura;
                    $detalhes['peso'] = $consulta->peso;
                    $detalhes['altura'] = $consulta->altura;
                    $detalhes['observacoes'] = $consulta->observacoes;

                    return [
                        'id' => $consulta->id,
                        'tipo' => 'consulta',
                        'data' => $consulta->data_consulta,
                        'hora' => $consulta->hora_consulta,
                        'status' => $consulta->status,
                        'medico' => $consulta->medico ? $consulta->medico->nome : null,
                        'hospital' => $consulta->hospital ? $consulta->hospital->nome : ($consulta->hospitalDestino ? $consulta->hospitalDestino->nome : null),
                        'tipo_consulta' => $consulta->tipo_consulta,
                        'detalhes' => $detalhes,
                    ];
                });

            $buildDetalhesAtendimento = function ($atendimento) use ($formatDate) {
                $solicitacoes = [];
                foreach ($atendimento->solicitacoesExames ?? [] as $s) {
                    $solicitacoes[] = [
                        'id' => $s->id,
                        'status' => $s->status,
                        'observacoes' => $s->observacoes,
                        'data_agendamento_laboratorio' => $formatDate($s->data_agendamento_laboratorio),
                        'turno_agendamento' => $s->turno_agendamento,
                        'motivo_recusa' => $s->motivo_recusa,
                        'resultado' => !empty($s->resultado),
                        'arquivo_resultado' => !empty($s->arquivo_resultado),
                        'exame' => $s->exame ? ['nome' => $s->exame->nome, 'codigo' => $s->exame->codigo ?? null] : null,
                    ];
                }
                $d = $atendimento->toArray();
                $d['solicitacoes_exames'] = $solicitacoes;
                $d['solicitacoesExames'] = $solicitacoes;
                $d['prescricao'] = $atendimento->prescricao;
                $d['diagnostico'] = $atendimento->diagnostico;
                $d['conduta'] = $atendimento->conduta;
                $d['queixa_principal'] = $atendimento->queixa_principal;
                $d['historia_doenca_atual'] = $atendimento->historia_doenca_atual;
                $d['historia_patologica_pregressa'] = $atendimento->historia_patologica_pregressa;
                $d['historia_familiar'] = $atendimento->historia_familiar;
                $d['historia_social'] = $atendimento->historia_social;
                $d['exame_fisico'] = $atendimento->exame_fisico;
                $d['pressao_arterial'] = $atendimento->pressao_arterial;
                $d['frequencia_cardiaca'] = $atendimento->frequencia_cardiaca;
                $d['frequencia_respiratoria'] = $atendimento->frequencia_respiratoria;
                $d['temperatura'] = $atendimento->temperatura;
                $d['peso'] = $atendimento->peso;
                $d['altura'] = $atendimento->altura;
                $d['observacoes'] = $atendimento->observacoes;
                $d['procedimentos'] = $atendimento->procedimentos;
                return $d;
            };

            // Buscar TODOS os atendimentos do paciente, independente do médico
            $atendimentos = \App\Models\Atendimento::where('paciente_id', $pacienteId)
                ->where('tipo_atendimento', '!=', 'urgencia')
                ->with(['medico', 'hospital', 'enfermeiro', 'solicitacoesExames.exame'])
                ->orderBy('data_atendimento', 'desc')
                ->get()
                ->map(function ($atendimento) use ($buildDetalhesAtendimento) {
                    return [
                        'id' => $atendimento->id,
                        'tipo' => 'atendimento',
                        'data' => $atendimento->data_atendimento,
                        'hora' => $atendimento->hora_atendimento,
                        'status' => $atendimento->status,
                        'medico' => $atendimento->medico ? $atendimento->medico->nome : null,
                        'hospital' => $atendimento->hospital ? $atendimento->hospital->nome : null,
                        'tipo_atendimento' => 'Atendimento Ambulatorial',
                        'detalhes' => $buildDetalhesAtendimento($atendimento),
                    ];
                });

            // Buscar TODOS os registros do banco de urgência do paciente, independente do médico
            $bancoUrgencia = \App\Models\Atendimento::where('paciente_id', $pacienteId)
                ->where('tipo_atendimento', 'urgencia')
                ->with(['medico', 'hospital', 'enfermeiro', 'solicitacoesExames.exame'])
                ->orderBy('data_atendimento', 'desc')
                ->get()
                ->map(function ($atendimento) use ($buildDetalhesAtendimento) {
                    return [
                        'id' => $atendimento->id,
                        'tipo' => 'banco_urgencia',
                        'data' => $atendimento->data_atendimento,
                        'hora' => $atendimento->hora_atendimento,
                        'status' => $atendimento->status,
                        'medico' => $atendimento->medico ? $atendimento->medico->nome : null,
                        'hospital' => $atendimento->hospital ? $atendimento->hospital->nome : null,
                        'tipo_atendimento' => 'Banco de Urgência',
                        'detalhes' => $buildDetalhesAtendimento($atendimento),
                    ];
                });

            // Combinar todos e ordenar por data
            $historico = $consultas->concat($atendimentos)->concat($bancoUrgencia)
                ->sortByDesc(function($item) {
                    $data = $item['data'];
                    $hora = $item['hora'] ?? '00:00:00';
                    return $data . ' ' . $hora;
                })
                ->values()
                ->all();

            return response()->json([
                'data' => $historico,
                'total' => count($historico),
                'consultas' => $consultas->count(),
                'atendimentos' => $atendimentos->count(),
                'banco_urgencia' => $bancoUrgencia->count(),
            ]);
        } catch (\Exception $e) {
            \Log::error('Erro ao buscar histórico completo do paciente: ' . $e->getMessage(), [
                'paciente_id' => $pacienteId,
                'trace' => $e->getTraceAsString(),
            ]);
            
            return response()->json([
                'message' => 'Erro ao buscar histórico',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Gerar RUPE para uma consulta
     */
    public function gerarRupe(Request $request, $id)
    {
        try {
            $user = auth()->user();
            
            // Verificar permissões: apenas admin, gestor, contabilista e atendente podem gerar RUPE
            if (!$user || (
                !$user->isAdminMaster() && 
                !$user->isAdminOnly() && 
                !$user->isGestor() && 
                !$user->isContabilista() && 
                $user->role !== 'atendente'
            )) {
                return response()->json([
                    'message' => 'Você não tem permissão para gerar RUPE',
                    'errors' => ['permission' => ['Apenas administradores, gestores, contabilistas e atendentes podem gerar RUPE']]
                ], 403);
            }
            
            $consulta = Consulta::with(['paciente', 'medico', 'hospital', 'hospitalDestino'])->findOrFail($id);
            
            // Verificar se o hospital faz cobrança (RUPE só disponível para hospitais que cobram)
            $hospitalId = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? null;
            if ($hospitalId) {
                $hospitalCobra = \App\Models\ConfiguracaoSistema::getValor('hospital_cobra_consulta', $hospitalId, false);
                if (!$hospitalCobra) {
                    return response()->json([
                        'message' => 'Este hospital não faz cobrança de consultas',
                        'errors' => ['cobranca' => ['As funcionalidades de RUPE estão disponíveis apenas para hospitais que fazem cobrança']]
                    ], 403);
                }
            } else {
                return response()->json([
                    'message' => 'Hospital não identificado',
                    'errors' => ['hospital' => ['Não foi possível identificar o hospital da consulta']]
                ], 422);
            }
            
            // Verificar se o usuário tem acesso à consulta (exceto admin_master que vê tudo)
            if (!$user->isAdminMaster()) {
                $temAcesso = false;
                
                if ($user->isGestor() && $consulta->hospital_id === $user->hospital_id) {
                    $temAcesso = true;
                } elseif ($user->isAdminOnly() && $user->hospital_id && (
                    $consulta->hospital_destino_id === $user->hospital_id ||
                    $consulta->hospital_id === $user->hospital_id
                )) {
                    $temAcesso = true;
                } elseif ($user->isContabilista() && $user->hospital_id && (
                    $consulta->hospital_id === $user->hospital_id ||
                    $consulta->hospital_destino_id === $user->hospital_id
                )) {
                    $temAcesso = true;
                } elseif ($user->role === 'atendente' && $consulta->hospital_id === $user->hospital_id) {
                    $temAcesso = true;
                }
                
                if (!$temAcesso) {
                    return response()->json([
                        'message' => 'Você não tem permissão para gerar RUPE para esta consulta',
                        'errors' => ['permission' => ['Esta consulta não pertence ao seu hospital']]
                    ], 403);
                }
            }
            
            // Verificar se a consulta já tem RUPE gerado
            // Verificação mais robusta: verificar se rupe_gerado é true E se numero_rupe não está vazio/null
            $temRupeGerado = $consulta->rupe_gerado === true || $consulta->rupe_gerado === 1 || $consulta->rupe_gerado === '1';
            $temNumeroRupe = !empty($consulta->numero_rupe) && trim($consulta->numero_rupe) !== '';
            
            if ($temRupeGerado && $temNumeroRupe) {
                return response()->json([
                    'message' => 'Esta consulta já possui um RUPE gerado',
                    'rupe' => [
                        'numero_rupe' => $consulta->numero_rupe,
                        'numero_dc' => $consulta->numero_dc,
                        'valor' => $consulta->valor_rupe,
                        'data_vencimento' => $consulta->data_vencimento_rupe,
                    ],
                ], 422);
            }
            
            // Se rupe_gerado está marcado mas não tem numero_rupe, limpar o flag (dados inconsistentes)
            if ($temRupeGerado && !$temNumeroRupe) {
                $consulta->rupe_gerado = false;
                $consulta->rupe_pago = false;
                $consulta->numero_rupe = null;
                $consulta->numero_dc = null;
                $consulta->valor_rupe = null;
                $consulta->codigo_imposto_rupe = null;
                $consulta->data_vencimento_rupe = null;
                $consulta->data_geracao_rupe = null;
                $consulta->estado_rupe = null;
                $consulta->estado_rupe_descricao = null;
                $consulta->save();
            }

            // Verificar se o paciente tem NIF (obrigatório para gerar RUPE)
            if (!$consulta->paciente || !$consulta->paciente->nif) {
                return response()->json([
                    'message' => 'O paciente deve ter NIF cadastrado para gerar RUPE',
                    'errors' => ['nif' => ['NIF do paciente não encontrado']],
                ], 422);
            }

            // Validar dados do request
            $validator = Validator::make($request->all(), [
                'valor' => 'required|numeric|min:0',
                'codigo_imposto' => 'nullable|string|max:10',
                'observacao' => 'nullable|string|max:500',
            ]);

            if ($validator->fails()) {
                return response()->json(['errors' => $validator->errors()], 422);
            }

            // Preparar dados para gerar RUPE
            // Obter hospital_id da consulta (pode ser hospital_id ou hospital_destino_id)
            $hospitalIdRupe = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? null;
            $rupeService = new RupeService($hospitalIdRupe);
            
            // Formatar data_consulta corretamente (pode ser string ou Carbon)
            $dataReferencia = date('Y-m-d');
            if ($consulta->data_consulta) {
                if (is_string($consulta->data_consulta)) {
                    $dataReferencia = date('Y-m-d', strtotime($consulta->data_consulta));
                } elseif (method_exists($consulta->data_consulta, 'format')) {
                    $dataReferencia = $consulta->data_consulta->format('Y-m-d');
                }
            }
            
            // Sistema origem será obtido das configurações do hospital pelo RupeService
            // Pode ser sobrescrito se fornecido no request
            $sistemaOrigem = $request->input('sistema_origem'); // Opcional - se não fornecido, usa o configurado
            
            $dadosRupe = [
                'consulta_id' => $consulta->id,
                'nif' => $consulta->paciente->nif,
                'valor' => $request->input('valor', 0),
                'codigo_imposto' => $request->input('codigo_imposto', '01O'),
                'observacao' => $request->input('observacao', 'Pagamento de consulta médica - ' . ($consulta->tipo_consulta ?? 'Consulta')),
                'data_referencia' => $dataReferencia,
            ];
            
            // Se sistema_origem foi fornecido no request, usar (caso contrário, RupeService usa o configurado)
            if ($sistemaOrigem) {
                $dadosRupe['sistema_origem'] = $sistemaOrigem;
            }

            // Gerar RUPE
            $resultado = $rupeService->gerarRupe($dadosRupe);

            if (!$resultado['success']) {
                return response()->json([
                    'message' => 'Erro ao gerar RUPE',
                    'error' => $resultado['message'] ?? 'Erro desconhecido',
                ], 500);
            }

            // Consultar o estado do RUPE recém-gerado usando /obterDC conforme documentação
            // A resposta vem no formato: { "DC": { "DCItem": [{ "sitDC": "E", "sitDescr": "EMITIDA", ... }] }, "status": "S" }
            $estadoRupe = 'E'; // Default
            $estadoRupeDescricao = 'EMITIDA'; // Default
            
            if ($resultado['numero_rupe']) {
                try {
                    $consultaEstado = $rupeService->consultarRupe($resultado['numero_rupe']);
                    if ($consultaEstado['success'] && isset($consultaEstado['data'])) {
                        $rupeData = $consultaEstado['data'];
                        // Verificar estrutura conforme documentação: DC.DCItem[0]
                        if (isset($rupeData['DC']['DCItem'][0])) {
                            $dcItem = $rupeData['DC']['DCItem'][0];
                            $estadoRupe = $dcItem['sitDC'] ?? 'E';
                            $estadoRupeDescricao = $dcItem['sitDescr'] ?? 'EMITIDA';
                        }
                    }
                } catch (\Exception $e) {
                    \Log::warning('Erro ao consultar estado do RUPE após geração', [
                        'numero_rupe' => $resultado['numero_rupe'],
                        'error' => $e->getMessage(),
                    ]);
                    // Usar valores padrão se falhar
                }
            }
            
            // Salvar dados do RUPE na consulta
            $consulta->numero_rupe = $resultado['numero_rupe'];
            $consulta->numero_dc = $resultado['numero_dc'];
            $consulta->valor_rupe = $resultado['valor'];
            $consulta->codigo_imposto_rupe = $dadosRupe['codigo_imposto'];
            $consulta->data_vencimento_rupe = $resultado['data_vencimento'];
            $consulta->rupe_gerado = true;
            $consulta->data_geracao_rupe = Carbon::now();
            $consulta->estado_rupe = $estadoRupe;
            $consulta->estado_rupe_descricao = $estadoRupeDescricao;
            $consulta->rupe_pago = ($estadoRupe === 'P'); // P = PAGA
            $consulta->save();

            // Enviar RUPE ao paciente via SMS (se configurado)
            $enviarSms = $request->input('enviar_sms', false);
            if ($enviarSms && $consulta->paciente && $consulta->paciente->telefone) {
                try {
                    $smsService = app(SmsService::class);
                    $mensagem = "Olá {$consulta->paciente->nome}, sua consulta foi agendada. ";
                    $mensagem .= "RUPE: {$resultado['numero_rupe']}. ";
                    $mensagem .= "Valor: {$resultado['valor']} AOA. ";
                    $mensagem .= "Vencimento: " . Carbon::parse($resultado['data_vencimento'])->format('d/m/Y') . ". ";
                    // Formatar data_consulta corretamente
                    $dataConsultaFormatada = is_string($consulta->data_consulta) 
                        ? date('d/m/Y', strtotime($consulta->data_consulta))
                        : $consulta->data_consulta->format('d/m/Y');
                    $mensagem .= "Data da consulta: " . $dataConsultaFormatada . " às " . ($consulta->hora_consulta ?? '--:--');
                    
                    $smsService->send($consulta->paciente->telefone, $mensagem, ['consulta_id' => $consulta->id]);
                } catch (\Exception $e) {
                    \Log::warning('Erro ao enviar SMS com RUPE', [
                        'consulta_id' => $consulta->id,
                        'error' => $e->getMessage(),
                    ]);
                    // Não falhar a requisição se o SMS falhar
                }
            }

            return response()->json([
                'message' => 'RUPE gerado com sucesso',
                'rupe' => [
                    'numero_rupe' => $resultado['numero_rupe'],
                    'numero_dc' => $resultado['numero_dc'],
                    'valor' => $resultado['valor'],
                    'data_vencimento' => $resultado['data_vencimento'],
                    'parcela' => $resultado['parcela'] ?? 1,
                ],
                'consulta' => $consulta->load(['paciente', 'medico', 'hospital']),
            ], 200);
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            return response()->json([
                'message' => 'Consulta não encontrada'
            ], 404);
        } catch (\Exception $e) {
            \Log::error('Erro ao gerar RUPE: ' . $e->getMessage(), [
                'consulta_id' => $id,
                'trace' => $e->getTraceAsString(),
            ]);
            
            return response()->json([
                'message' => 'Erro ao gerar RUPE',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Consultar estado do RUPE na API RUPE Mock e atualizar no banco
     */
    public function consultarEstadoRupe(Request $request, $id)
    {
        try {
            $consulta = Consulta::findOrFail($id);
            
            // Verificar se a consulta tem RUPE gerado
            if (!$consulta->rupe_gerado || !$consulta->numero_rupe) {
                return response()->json([
                    'message' => 'Esta consulta não possui RUPE gerado',
                ], 422);
            }

            // Consultar estado do RUPE na API
            // Obter hospital_id da consulta para usar credenciais corretas
            $hospitalIdRupe = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? null;
            $rupeService = new RupeService($hospitalIdRupe);
            $resultado = $rupeService->consultarRupe($consulta->numero_rupe);

            if (!$resultado['success']) {
                return response()->json([
                    'message' => 'Erro ao consultar RUPE',
                    'error' => $resultado['message'] ?? 'Erro desconhecido',
                ], 500);
            }

            // Extrair estado do RUPE da resposta
            $rupeData = $resultado['data'];
            $sitDC = null;
            $sitDescr = null;
            
            if (isset($rupeData['DC']['DCItem'][0])) {
                $dcItem = $rupeData['DC']['DCItem'][0];
                $sitDC = $dcItem['sitDC'] ?? null;
                $sitDescr = $dcItem['sitDescr'] ?? null;
            }

            // Atualizar estado do RUPE na consulta
            // Estados: E = EMITIDA, P = PAGA, C = CANCELADA, A = ANULADA
            // Apenas P (PAGA) permite confirmação da consulta
            $rupePago = ($sitDC === 'P');
            
            $consulta->rupe_pago = $rupePago;
            $consulta->estado_rupe = $sitDC;
            $consulta->estado_rupe_descricao = $sitDescr;
            
            // Se o RUPE está PAGA e a consulta está agendada, confirmar automaticamente
            $consultaConfirmada = false;
            if ($sitDC === 'P' && $consulta->status === 'agendada') {
                $consulta->status = 'confirmada';
                $consultaConfirmada = true;
                \Log::info('Consulta confirmada automaticamente após consulta de estado do RUPE (PAGA)', [
                    'consulta_id' => $consulta->id,
                    'numero_rupe' => $consulta->numero_rupe,
                    'estado_rupe' => $sitDC,
                    'status_anterior' => 'agendada',
                    'status_novo' => 'confirmada',
                ]);
            }
            
            $consulta->save();

            // Enviar SMS de confirmação quando confirmada automaticamente (RUPE PAGA)
            if ($consultaConfirmada) {
                try {
                    $consulta->load(['paciente', 'medico', 'hospital']);
                    if ($consulta->paciente && $consulta->paciente->telefone) {
                        $smsService = app(SmsService::class);
                        $r = $smsService->sendConsultaConfirmacao($consulta);
                        if (!$r['success']) {
                            \Log::warning('Falha ao enviar SMS de confirmação (RUPE auto-confirm)', [
                                'consulta_id' => $consulta->id,
                                'error' => $r['error'] ?? 'Erro desconhecido'
                            ]);
                        } else {
                            \Log::info('SMS de confirmação enviado (RUPE auto-confirm)', [
                                'consulta_id' => $consulta->id,
                                'telefone' => $consulta->paciente->telefone
                            ]);
                        }
                    }
                } catch (\Exception $e) {
                    \Log::error('Erro ao enviar SMS de confirmação (RUPE auto-confirm): ' . $e->getMessage(), [
                        'consulta_id' => $consulta->id
                    ]);
                }
            }

            // Mensagem descritiva baseada no estado
            $mensagemEstado = 'Estado do RUPE atualizado';
            if ($sitDC === 'P') {
                if ($consultaConfirmada) {
                    $mensagemEstado = 'RUPE está PAGA. Consulta foi confirmada automaticamente.';
                } else {
                    $mensagemEstado = 'RUPE está PAGA. Consulta pode ser confirmada.';
                }
            } elseif ($sitDC === 'E') {
                $mensagemEstado = 'RUPE está EMITIDA. Aguardando pagamento.';
            } elseif ($sitDC === 'C') {
                $mensagemEstado = 'RUPE está CANCELADA. Não pode ser confirmada.';
            } elseif ($sitDC === 'A') {
                $mensagemEstado = 'RUPE está ANULADA. Não pode ser confirmada.';
            }
            
            return response()->json([
                'message' => $mensagemEstado,
                'rupe_pago' => $rupePago,
                'sitDC' => $sitDC,
                'sitDescr' => $sitDescr,
                'consulta_confirmada_automaticamente' => $consultaConfirmada,
                'consulta' => $consulta->load(['paciente', 'medico', 'hospital']),
            ], 200);
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            return response()->json([
                'message' => 'Consulta não encontrada'
            ], 404);
        } catch (\Exception $e) {
            \Log::error('Erro ao consultar estado do RUPE: ' . $e->getMessage(), [
                'consulta_id' => $id,
                'trace' => $e->getTraceAsString(),
            ]);
            
            return response()->json([
                'message' => 'Erro ao consultar estado do RUPE',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Pagar RUPE de uma consulta
     */
    public function pagarRupe(Request $request, $id)
    {
        try {
            $user = auth()->user();
            
            // Verificar permissões: apenas admin, gestor, contabilista e atendente podem pagar RUPE
            if (!$user || (
                !$user->isAdminMaster() && 
                !$user->isAdminOnly() && 
                !$user->isGestor() && 
                !$user->isContabilista() && 
                $user->role !== 'atendente'
            )) {
                return response()->json([
                    'message' => 'Você não tem permissão para pagar RUPE',
                    'errors' => ['permission' => ['Apenas administradores, gestores, contabilistas e atendentes podem pagar RUPE']]
                ], 403);
            }
            
            $consulta = Consulta::with(['paciente', 'medico', 'hospital', 'hospitalDestino'])->findOrFail($id);
            
            // Verificar se a consulta tem RUPE gerado
            if (!$consulta->rupe_gerado || !$consulta->numero_rupe) {
                return response()->json([
                    'message' => 'Esta consulta não possui RUPE gerado',
                    'errors' => ['rupe' => ['É necessário gerar RUPE antes de pagar']]
                ], 422);
            }

            // Verificar se o RUPE já está pago
            $estadoRupeAtual = $consulta->estado_rupe ?? ($consulta->rupe_pago ? 'P' : 'E');
            if ($estadoRupeAtual === 'P') {
                return response()->json([
                    'message' => 'Este RUPE já está pago',
                    'errors' => ['rupe' => ['O RUPE já foi marcado como pago']]
                ], 422);
            }

            // Verificar se o RUPE está cancelado ou anulado
            if ($estadoRupeAtual === 'C' || $estadoRupeAtual === 'A') {
                return response()->json([
                    'message' => 'Não é possível pagar um RUPE cancelado ou anulado',
                    'errors' => ['rupe' => ['O RUPE está ' . ($estadoRupeAtual === 'C' ? 'CANCELADO' : 'ANULADO')]]
                ], 422);
            }

            // Validar dados do request
            $validator = Validator::make($request->all(), [
                'balcao_pagamento' => 'nullable|string|max:255',
                'banco_pagamento' => 'nullable|string|max:255',
                'autenticacao' => 'nullable|string|max:255',
                'observacao' => 'nullable|string|max:500',
            ]);

            if ($validator->fails()) {
                return response()->json(['errors' => $validator->errors()], 422);
            }

            // Preparar dados para pagar RUPE
            $hospitalIdRupe = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? null;
            $rupeService = new RupeService($hospitalIdRupe);
            
            $dadosPagamento = [
                'balcao_pagamento' => $request->input('balcao_pagamento', ''),
                'banco_pagamento' => $request->input('banco_pagamento', ''),
                'autenticacao' => $request->input('autenticacao', ''),
                'observacao' => $request->input('observacao', 'Pagamento realizado'),
            ];

            // Pagar RUPE na API
            $resultado = $rupeService->pagarRupe($consulta->numero_rupe, $dadosPagamento);

            if (!$resultado['success']) {
                return response()->json([
                    'message' => 'Erro ao pagar RUPE',
                    'error' => $resultado['message'] ?? 'Erro desconhecido',
                ], 500);
            }

            // Consultar o estado do RUPE após pagamento para confirmar
            try {
                $consultaEstado = $rupeService->consultarRupe($consulta->numero_rupe);
                if ($consultaEstado['success'] && isset($consultaEstado['data'])) {
                    $rupeData = $consultaEstado['data'];
                    if (isset($rupeData['DC']['DCItem'][0])) {
                        $dcItem = $rupeData['DC']['DCItem'][0];
                        $estadoRupe = $dcItem['sitDC'] ?? 'P';
                        $estadoRupeDescricao = $dcItem['sitDescr'] ?? 'PAGA';
                    } else {
                        $estadoRupe = 'P';
                        $estadoRupeDescricao = 'PAGA';
                    }
                } else {
                    $estadoRupe = 'P';
                    $estadoRupeDescricao = 'PAGA';
                }
            } catch (\Exception $e) {
                \Log::warning('Erro ao consultar estado do RUPE após pagamento', [
                    'numero_rupe' => $consulta->numero_rupe,
                    'error' => $e->getMessage(),
                ]);
                // Usar valores padrão se falhar
                $estadoRupe = 'P';
                $estadoRupeDescricao = 'PAGA';
            }
            
            // Atualizar estado do RUPE na consulta
            $consulta->estado_rupe = $estadoRupe;
            $consulta->estado_rupe_descricao = $estadoRupeDescricao;
            $consulta->rupe_pago = true;
            
            // Se o RUPE está PAGA e a consulta está agendada, confirmar automaticamente
            if ($estadoRupe === 'P' && $consulta->status === 'agendada') {
                $consulta->status = 'confirmada';
                \Log::info('Consulta confirmada automaticamente após pagamento do RUPE', [
                    'consulta_id' => $consulta->id,
                    'numero_rupe' => $consulta->numero_rupe,
                    'estado_rupe' => $estadoRupe,
                    'status_anterior' => 'agendada',
                    'status_novo' => 'confirmada',
                ]);
            }
            
            $consulta->save();

            // Preparar mensagem de resposta
            $mensagemSucesso = 'RUPE pago com sucesso';
            $consultaConfirmada = false;
            if ($estadoRupe === 'P' && $consulta->status === 'confirmada') {
                $mensagemSucesso = 'RUPE pago com sucesso. Consulta confirmada automaticamente.';
                $consultaConfirmada = true;
            }
            
            return response()->json([
                'message' => $mensagemSucesso,
                'rupe' => [
                    'numero_rupe' => $consulta->numero_rupe,
                    'numero_dc' => $consulta->numero_dc,
                    'estado' => $estadoRupe,
                    'estado_descricao' => $estadoRupeDescricao,
                ],
                'consulta_confirmada_automaticamente' => $consultaConfirmada,
                'consulta' => $consulta->load(['paciente', 'medico', 'hospital']),
            ], 200);
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            return response()->json([
                'message' => 'Consulta não encontrada'
            ], 404);
        } catch (\Exception $e) {
            \Log::error('Erro ao pagar RUPE: ' . $e->getMessage(), [
                'consulta_id' => $id,
                'trace' => $e->getTraceAsString(),
            ]);
            
            return response()->json([
                'message' => 'Erro ao pagar RUPE',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Cancela automaticamente consultas agendadas com data passada
     * Considera tanto a data quanto a hora da consulta
     */
    private function cancelarConsultasAgendadasVencidas()
    {
        try {
            $agora = Carbon::now();
            $hoje = Carbon::today();
            
            // Primeiro, cancelar consultas com data anterior a hoje (independente da hora)
            $consultasDataPassadaIds = Consulta::where('status', 'agendada')
                ->whereDate('data_consulta', '<', $hoje)
                ->pluck('id')
                ->toArray();
            
            if (count($consultasDataPassadaIds) > 0) {
                // Cancelar cada consulta individualmente para processar RUPE
                foreach ($consultasDataPassadaIds as $consultaId) {
                    try {
                        $consulta = Consulta::find($consultaId);
                        if ($consulta) {
                            $this->cancelarConsultaComRupe($consulta);
                        }
                    } catch (\Exception $e) {
                        \Log::warning("Erro ao cancelar consulta {$consultaId}: " . $e->getMessage());
                    }
                }
            }
            
            // Depois, verificar consultas de hoje que já passaram da hora
            // Buscar consultas agendadas de hoje com hora marcada (apenas campos necessários)
            $consultasHoje = Consulta::select('id', 'hora_consulta', 'status')
                ->where('status', 'agendada')
                ->whereDate('data_consulta', $hoje)
                ->whereNotNull('hora_consulta')
                ->get();
            
            $consultasHoraPassada = 0;
            
            foreach ($consultasHoje as $consulta) {
                try {
                    // Parsear a hora (pode estar em H:i ou H:i:s)
                    $horaParts = explode(':', $consulta->hora_consulta);
                    $hora = (int) $horaParts[0];
                    $minuto = isset($horaParts[1]) ? (int) $horaParts[1] : 0;
                    
                    // Criar datetime combinando data_consulta com hora_consulta
                    $dataHoraConsulta = Carbon::parse($consulta->data_consulta)
                        ->setTime($hora, $minuto, 0);
                    
                    // Se a hora já passou, cancelar
                    if ($dataHoraConsulta->lt($agora)) {
                        $this->cancelarConsultaComRupe($consulta);
                        $consultasHoraPassada++;
                    }
                } catch (\Exception $e) {
                    // Se falhar ao processar, considerar como vencida se já passou do meio-dia
                    // (assumindo que consultas sem hora válida devem ser canceladas se já passou meio-dia)
                    if ($agora->hour >= 12) {
                        $this->cancelarConsultaComRupe($consulta);
                        $consultasHoraPassada++;
                    }
                }
            }
            
            $totalCanceladas = count($consultasDataPassadaIds) + $consultasHoraPassada;
            
            if ($totalCanceladas > 0) {
                \Log::info("Canceladas automaticamente {$totalCanceladas} consulta(s) agendada(s) com data/hora passada");
            }
        } catch (\Exception $e) {
            // Log do erro mas não interrompe o fluxo
            \Log::error('Erro ao cancelar consultas agendadas vencidas: ' . $e->getMessage());
        }
    }

    /**
     * Cancela uma consulta e seu RUPE se existir
     *
     * @param Consulta $consulta
     * @return void
     */
    private function cancelarConsultaComRupe(Consulta $consulta)
    {
        // Atualizar status da consulta
        $consulta->update([
            'status' => 'cancelada',
            'updated_at' => Carbon::now()
        ]);
        
        // Se tem RUPE gerado, cancelar também
        $temRupeGerado = $consulta->rupe_gerado || $consulta->numero_rupe;
        
        if ($temRupeGerado && $consulta->numero_rupe) {
            try {
                // Obter hospital_id da consulta para usar credenciais corretas
                $hospitalIdRupeConsulta = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? null;
                $rupeService = new RupeService($hospitalIdRupeConsulta);
                
                // Cancelar RUPE na API
                $resultado = $rupeService->cancelarRupe(
                    $consulta->numero_rupe,
                    $consulta->numero_dc,
                    'saudeconecta',
                    null
                );
                
                if ($resultado['success']) {
                    // Atualizar estado do RUPE no banco
                    $consulta->estado_rupe = 'C';
                    $consulta->estado_rupe_descricao = 'CANCELADA';
                    $consulta->rupe_pago = false;
                    $consulta->save();
                    
                    \Log::info('RUPE cancelada automaticamente ao cancelar consulta vencida', [
                        'consulta_id' => $consulta->id,
                        'numero_rupe' => $consulta->numero_rupe,
                    ]);
                } else {
                    \Log::warning('Erro ao cancelar RUPE ao cancelar consulta vencida', [
                        'consulta_id' => $consulta->id,
                        'numero_rupe' => $consulta->numero_rupe,
                        'erro' => $resultado['message'] ?? 'Erro desconhecido',
                    ]);
                }
            } catch (\Exception $e) {
                \Log::error('Exceção ao cancelar RUPE ao cancelar consulta vencida: ' . $e->getMessage(), [
                    'consulta_id' => $consulta->id,
                    'numero_rupe' => $consulta->numero_rupe,
                ]);
            }
        }
    }
    
    /**
     * Cancela uma consulta quando seu RUPE é anulado
     *
     * @param Consulta $consulta
     * @return void
     */
    private function cancelarConsultaPorRupeAnulado(Consulta $consulta)
    {
        try {
            // Atualizar status da consulta para cancelada
            $consulta->status = 'cancelada';
            $consulta->save();
            
            // Enviar SMS de cancelamento se configurado
            try {
                $smsService = app(SmsService::class);
                $consulta->load(['paciente', 'medico', 'hospital']);
                
                if ($consulta->paciente && $consulta->paciente->telefone) {
                    $smsService->sendConsultaCancelamento($consulta);
                }
            } catch (\Exception $e) {
                \Log::warning('Erro ao enviar SMS de cancelamento por RUPE anulado: ' . $e->getMessage());
            }
            
            \Log::info('Consulta cancelada devido a RUPE anulado', [
                'consulta_id' => $consulta->id,
                'numero_rupe' => $consulta->numero_rupe,
                'estado_rupe' => $consulta->estado_rupe,
            ]);
        } catch (\Exception $e) {
            \Log::error('Erro ao cancelar consulta por RUPE anulado: ' . $e->getMessage(), [
                'consulta_id' => $consulta->id,
                'trace' => $e->getTraceAsString(),
            ]);
        }
    }

    /**
     * Transferir múltiplas consultas para uma nova data
     * 
     * NOTA: Esta função permite transferência flexível, não validando:
     * - Disponibilidade de horários do médico (MedicoHorario)
     * - Conflitos de horário entre consultas do mesmo médico
     * - O médico pode não trabalhar na data/hora selecionada
     * 
     * Apenas tenta atribuir sala alternativa se a atual estiver ocupada, mas não bloqueia a transferência.
     *
     * @param Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function transferirConsultasMassa(Request $request)
    {
        $user = auth()->user();
        
        if (!$user) {
            return $this->unauthorizedResponse('Usuário não autenticado.');
        }

        $validator = Validator::make($request->all(), [
            'ids' => 'required|array|min:1',
            'ids.*' => 'required|integer|exists:consultas,id',
            'nova_data' => 'required|date|after_or_equal:today',
            'modo_transferencia' => 'required|in:mesma_data,manter_intervalo,periodo',
            'novo_horario' => 'nullable|date_format:H:i', // Horário opcional (não usado mais, mantido para compatibilidade)
            'intervalo_dias' => 'nullable|integer|min:1', // Intervalo entre consultas se manter_intervalo
            'data_fim' => 'nullable|date|after:nova_data', // Data final se periodo
            'medico_destino_id' => 'nullable|integer|exists:medicos,id', // Médico destino opcional
            'observacoes' => 'nullable|string|max:1000',
        ]);

        if ($validator->fails()) {
            return $this->validationErrorResponse($validator->errors());
        }

        $ids = $request->ids;
        $novaData = Carbon::parse($request->nova_data);
        $modoTransferencia = $request->modo_transferencia;
        $observacoes = $request->observacoes ?? 'Transferência em massa';

        // Buscar todas as consultas
        $consultas = Consulta::whereIn('id', $ids)
            ->with(['paciente', 'medico:id,nome,especialidade,crm,hospital_id', 'hospital', 'hospitalDestino', 'sala'])
            ->whereIn('status', ['agendada', 'confirmada'])
            ->orderBy('data_consulta')
            ->orderBy('hora_consulta')
            ->get();

        if ($consultas->isEmpty()) {
            return $this->errorResponse('Nenhuma consulta válida encontrada para transferência. Apenas consultas agendadas ou confirmadas podem ser transferidas.');
        }

        // Validar que todas as consultas são da mesma especialidade
        $especialidades = $consultas->map(function($consulta) {
            return $consulta->medico->especialidade ?? null;
        })->filter()->unique()->values();

        if ($especialidades->count() > 1) {
            $especialidadesLista = $especialidades->implode(', ');
            return $this->errorResponse(
                "Não é possível transferir consultas de especialidades diferentes em massa. " .
                "As consultas selecionadas pertencem às seguintes especialidades: {$especialidadesLista}. " .
                "Por favor, selecione apenas consultas da mesma especialidade."
            );
        }

        if ($especialidades->isEmpty()) {
            return $this->errorResponse(
                'Algumas consultas selecionadas não possuem médico ou especialidade associada. ' .
                'Por favor, verifique as consultas selecionadas.'
            );
        }

        $especialidade = $especialidades->first();

        // Identificar o hospital das consultas (hospital_id ou hospital_destino_id)
        $hospitaisConsultas = $consultas->map(function($consulta) {
            return $consulta->hospital_destino_id ?? $consulta->hospital_id ?? null;
        })->filter()->unique()->values();

        if ($hospitaisConsultas->count() > 1) {
            return $this->errorResponse(
                "As consultas selecionadas pertencem a hospitais diferentes. " .
                "Por favor, selecione apenas consultas do mesmo hospital para transferência em massa."
            );
        }

        $hospitalId = $hospitaisConsultas->first();

        // Validar médico destino se fornecido
        $medicoDestino = null;
        if ($request->has('medico_destino_id') && $request->medico_destino_id) {
            $medicoDestino = \App\Models\Medico::with('hospitais')->find($request->medico_destino_id);
            
            if (!$medicoDestino) {
                return $this->errorResponse('Médico destino não encontrado.');
            }

            // Validar que o médico destino é da mesma especialidade
            if ($medicoDestino->especialidade !== $especialidade) {
                return $this->errorResponse(
                    "O médico destino selecionado pertence à especialidade '{$medicoDestino->especialidade}', " .
                    "mas as consultas selecionadas são da especialidade '{$especialidade}'. " .
                    "Por favor, selecione um médico da mesma especialidade."
                );
            }

            // Validar que o médico destino pertence ao hospital das consultas
            if ($hospitalId) {
                $medicoNoHospital = false;
                
                // Verificar se médico tem hospital_id direto igual
                if ($medicoDestino->hospital_id == $hospitalId) {
                    $medicoNoHospital = true;
                }
                
                // Verificar se médico está vinculado via tabela pivot médico_hospital (apenas ativos)
                if (!$medicoNoHospital) {
                    $medicoNoHospital = \DB::table('medico_hospital')
                        ->where('medico_id', $medicoDestino->id)
                        ->where('hospital_id', $hospitalId)
                        ->where('ativo', true)
                        ->exists();
                }

                if (!$medicoNoHospital) {
                    $hospitalNome = $consultas->first()->hospitalDestino->nome ?? 
                                   $consultas->first()->hospital->nome ?? 
                                   'do hospital selecionado';
                    
                    return $this->errorResponse(
                        "O médico destino selecionado não está vinculado ao hospital das consultas ({$hospitalNome}). " .
                        "Por favor, selecione um médico da mesma especialidade e do mesmo hospital."
                    );
                }
            }
        }

        // Verificar permissões
        $consultasSemPermissao = [];
        foreach ($consultas as $consulta) {
            $temPermissao = false;
            
            if ($user->isAdminMaster()) {
                $temPermissao = true;
            } elseif ($user->isAdmin() && $user->hospital_id) {
                if ($consulta->hospital_id === $user->hospital_id || 
                    $consulta->hospital_destino_id === $user->hospital_id) {
                    $temPermissao = true;
                }
            } elseif ($user->isGestor() && $user->hospital_id) {
                if ($consulta->hospital_id === $user->hospital_id) {
                    $temPermissao = true;
                }
            } elseif ($user->role === 'atendente' && $user->hospital_id) {
                if ($consulta->hospital_id === $user->hospital_id) {
                    $temPermissao = true;
                }
            }
            
            if (!$temPermissao) {
                $consultasSemPermissao[] = $consulta->id;
            }
        }

        if (!empty($consultasSemPermissao)) {
            return $this->errorResponse(
                'Você não tem permissão para transferir algumas das consultas selecionadas. IDs sem permissão: ' . implode(', ', $consultasSemPermissao),
                403
            );
        }

        // Verificar se não há consultas já realizadas
        $consultasRealizadas = $consultas->where('status', 'realizada');
        if ($consultasRealizadas->isNotEmpty()) {
            return $this->errorResponse(
                'Não é possível transferir consultas já realizadas. IDs: ' . $consultasRealizadas->pluck('id')->implode(', ')
            );
        }

        DB::beginTransaction();
        
        try {
            $transferidas = 0;
            $erros = [];
            $dataAtual = null;

            $dataAtual = $novaData->copy();

            foreach ($consultas as $index => $consulta) {
                try {
                    // Manter horário original da consulta (se existir) - trabalhamos apenas com datas
                    $horarioOriginal = null;
                    if ($consulta->hora_consulta) {
                        try {
                            // Manter horário no formato H:i (sem segundos)
                            $horarioOriginal = Carbon::parse($consulta->hora_consulta)->format('H:i');
                        } catch (\Exception $e) {
                            // Se não conseguir parsear, manter null
                            $horarioOriginal = null;
                            \Log::warning('Erro ao parsear horário da consulta na transferência em massa', [
                                'consulta_id' => $consulta->id,
                                'hora_consulta' => $consulta->hora_consulta,
                                'error' => $e->getMessage(),
                            ]);
                        }
                    }

                    // Determinar nova data baseado no modo (apenas datas, mantendo horário original)
                    switch ($modoTransferencia) {
                        case 'mesma_data':
                            // Todas para a mesma data, mantendo horário original de cada uma
                            $novaDataConsulta = $dataAtual->copy();
                            $novoHorarioConsulta = $horarioOriginal;
                            break;

                        case 'manter_intervalo':
                            // Manter o intervalo original entre consultas (apenas datas)
                            if ($index === 0) {
                                $dataAtual = $novaData->copy();
                            } else {
                                $consultaAnterior = $consultas[$index - 1];
                                $dataAnterior = Carbon::parse($consultaAnterior->data_consulta);
                                $dataOriginal = Carbon::parse($consulta->data_consulta);
                                $diasDiferenca = $dataOriginal->diffInDays($dataAnterior);
                                $dataAtual->addDays($diasDiferenca);
                            }
                            $novaDataConsulta = $dataAtual->copy();
                            $novoHorarioConsulta = $horarioOriginal;
                            
                            // Se intervalo_dias especificado, usar ele
                            if ($request->intervalo_dias && $index > 0) {
                                $novaDataConsulta = $novaData->copy()->addDays($request->intervalo_dias * $index);
                            }
                            break;

                        case 'periodo':
                            // Distribuir ao longo de um período (apenas datas)
                            if (!$request->data_fim) {
                                throw new \Exception('Data final é obrigatória para transferência por período.');
                            }
                            
                            $dataFim = Carbon::parse($request->data_fim);
                            $totalConsultas = $consultas->count();
                            $totalDias = $novaData->diffInDays($dataFim);
                            
                            if ($totalDias < $totalConsultas) {
                                throw new \Exception('Período insuficiente para distribuir todas as consultas. Período deve ter pelo menos ' . $totalConsultas . ' dias.');
                            }
                            
                            $diasPorConsulta = floor($totalDias / ($totalConsultas - 1));
                            $novaDataConsulta = $novaData->copy()->addDays($diasPorConsulta * $index);
                            $novoHorarioConsulta = $horarioOriginal;
                            break;

                        default:
                            throw new \Exception('Modo de transferência inválido.');
                    }

                    // Preparar dados para atualização
                    // NOTA: Transferência em massa permite qualquer data/hora, sem validar disponibilidade do médico ou vagas
                    $novaSalaId = $consulta->sala_id;

                    // Tentar atribuir outra sala se a atual estiver ocupada na mesma data (opcional, não bloqueia transferência)
                    // NOTA: Como não usamos horários, verificamos apenas se há consultas na mesma data
                    if ($consulta->sala_id) {
                        $conflitoSala = Consulta::where('sala_id', $consulta->sala_id)
                            ->where('data_consulta', $novaDataConsulta->format('Y-m-d'))
                            ->whereIn('status', ['agendada', 'confirmada'])
                            ->where('id', '!=', $consulta->id)
                            ->exists();

                        if ($conflitoSala) {
                            // Tentar atribuir outra sala automaticamente (opcional)
                            try {
                                $especialidadeNome = $consulta->medico->especialidade ?? 'geral';
                                $novaSala = $this->atribuirSalaAutomatico($especialidadeNome, $novaDataConsulta->format('Y-m-d'));
                                
                                if ($novaSala) {
                                    // Verificar se a nova sala está livre na mesma data (sem verificar horário)
                                    $conflitoNovaSala = Consulta::where('sala_id', $novaSala->id)
                                        ->where('data_consulta', $novaDataConsulta->format('Y-m-d'))
                                        ->whereIn('status', ['agendada', 'confirmada'])
                                        ->where('id', '!=', $consulta->id)
                                        ->exists();
                                    
                                    if (!$conflitoNovaSala) {
                                        $novaSalaId = $novaSala->id;
                                        \Log::info('Sala alternativa atribuída na transferência em massa', [
                                            'consulta_id' => $consulta->id,
                                            'sala_anterior' => $consulta->sala_id,
                                            'sala_nova' => $novaSala->id,
                                        ]);
                                    } else {
                                        // Manter sala original mesmo com conflito (transferência flexível)
                                        \Log::warning('Sala com conflito mantida na transferência em massa (transferência flexível permitida)', [
                                            'consulta_id' => $consulta->id,
                                            'sala_id' => $consulta->sala_id,
                                            'data' => $novaDataConsulta->format('Y-m-d'),
                                            'hora' => $novoHorarioConsulta,
                                        ]);
                                    }
                                } else {
                                    // Manter sala original mesmo sem alternativa (transferência flexível)
                                    \Log::info('Nenhuma sala alternativa encontrada, mantendo sala original na transferência em massa', [
                                        'consulta_id' => $consulta->id,
                                        'sala_id' => $consulta->sala_id,
                                    ]);
                                }
                            } catch (\Exception $e) {
                                // Se houver erro ao buscar sala alternativa, manter sala original (transferência flexível)
                                \Log::warning('Erro ao buscar sala alternativa na transferência em massa, mantendo sala original', [
                                    'consulta_id' => $consulta->id,
                                    'error' => $e->getMessage(),
                                ]);
                            }
                        }
                    }

                    // Registrar auditoria antes de atualizar
                    $auditData = [
                        'data_consulta_anterior' => $consulta->data_consulta,
                        'hora_consulta_anterior' => $consulta->hora_consulta ?? 'sem horário',
                        'data_consulta_nova' => $novaDataConsulta->format('Y-m-d'),
                        'hora_consulta_nova' => $novoHorarioConsulta ?? 'mantido sem horário',
                        'motivo' => $observacoes,
                        'transferencia_massa' => true,
                    ];
                    
                    // Adicionar informações de mudança de médico se aplicável
                    if ($medicoDestino) {
                        $auditData['medico_anterior_id'] = $consulta->medico_id;
                        $auditData['medico_anterior_nome'] = $consulta->medico ? $consulta->medico->nome : 'N/A';
                        $auditData['medico_novo_id'] = $medicoDestino->id;
                        $auditData['medico_novo_nome'] = $medicoDestino->nome;
                    }
                    
                    $this->logAudit('update', 'consultas', $consulta->id, $auditData);

                    // Atualizar consulta (transferência flexível - permite qualquer data, mantém horário original)
                    // NOTA: Trabalhamos apenas com datas, horário é preservado se existir
                    $updateData = [
                        'data_consulta' => $novaDataConsulta->format('Y-m-d'),
                        'sala_id' => $novaSalaId,
                        'observacoes' => ($consulta->observacoes ? $consulta->observacoes . "\n" : '') . 
                                        "[Transferido em massa em " . Carbon::now()->format('d/m/Y H:i') . "]: " . $observacoes,
                    ];
                    
                    // Atualizar médico se médico destino foi fornecido
                    if ($medicoDestino) {
                        $medicoAnterior = $consulta->medico ? $consulta->medico->nome : 'N/A';
                        $updateData['medico_id'] = $medicoDestino->id;
                        $updateData['observacoes'] = ($updateData['observacoes'] ?? '') . 
                                                    "\n[Médico alterado de: {$medicoAnterior} para: {$medicoDestino->nome}]";
                    }
                    
                    // Manter horário original se existir, caso contrário manter null (não altera)
                    // Se a consulta tinha horário, mantém. Se não tinha, mantém null.
                    if ($novoHorarioConsulta) {
                        $updateData['hora_consulta'] = $novoHorarioConsulta;
                    } else {
                        // Se não há horário original, manter null explicitamente (caso o campo seja nullable)
                        $updateData['hora_consulta'] = null;
                    }
                    
                    $consulta->update($updateData);
                    
                    // Recarregar relacionamentos após atualização (especialmente médico se foi alterado)
                    $consulta->refresh();
                    $consulta->load(['paciente', 'medico', 'hospital']);

                    // Enviar SMS de notificação de transferência/reagendamento
                    try {
                        if ($consulta->paciente && $consulta->paciente->telefone) {
                            $smsService = app(SmsService::class);
                            
                            // Usar médico destino se fornecido, senão usar médico atual da consulta
                            $medicoParaSms = $medicoDestino ?? $consulta->medico;
                            
                            // Preparar mensagem personalizada
                            $mensagemData = $novaDataConsulta->format('d/m/Y');
                            $mensagemHora = $novoHorarioConsulta ? " às {$novoHorarioConsulta}" : '';
                            $hospitalNome = $consulta->hospital->nome ?? $consulta->hospitalDestino->nome ?? 'o hospital';
                            
                            // Buscar mensagem personalizada do hospital ou usar padrão
                            $hospitalId = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? null;
                            $mensagemTemplate = \App\Models\ConfiguracaoSistema::getValor(
                                'sms_mensagem_transferencia',
                                $hospitalId,
                                "Olá {nome_paciente}, sua consulta foi reagendada para {data_consulta} no {hospital}.{medico_info} Por favor, compareça na nova data."
                            );
                            
                            // Preparar informação do médico
                            $medicoInfo = '';
                            if ($medicoParaSms) {
                                $medicoInfo = " Médico: Dr(a). {$medicoParaSms->nome}.";
                            }
                            
                            // Substituir placeholders
                            $mensagem = str_replace(
                                ['{nome_paciente}', '{data_consulta}', '{hospital}', '{medico_info}'],
                                [$consulta->paciente->nome, $mensagemData . $mensagemHora, $hospitalNome, $medicoInfo],
                                $mensagemTemplate
                            );
                            
                            // Enviar SMS
                            $resultadoSms = $smsService->send(
                                $consulta->paciente->telefone,
                                $mensagem,
                                [
                                    'consulta_id' => $consulta->id,
                                    'tipo' => 'transferencia_massa'
                                ]
                            );
                            
                            if ($resultadoSms['success']) {
                                \Log::info('SMS de transferência enviado com sucesso', [
                                    'consulta_id' => $consulta->id,
                                    'paciente_id' => $consulta->paciente->id,
                                    'telefone' => $consulta->paciente->telefone,
                                ]);
                            } else {
                                \Log::warning('Falha ao enviar SMS de transferência', [
                                    'consulta_id' => $consulta->id,
                                    'erro' => $resultadoSms['message'] ?? 'Erro desconhecido',
                                ]);
                            }
                        }
                    } catch (\Exception $e) {
                        \Log::warning('Erro ao enviar SMS de transferência: ' . $e->getMessage(), [
                            'consulta_id' => $consulta->id,
                            'trace' => $e->getTraceAsString(),
                        ]);
                        // Não bloquear a transferência se SMS falhar
                    }

                    $transferidas++;

                } catch (\Exception $e) {
                    $erros[] = "Consulta ID {$consulta->id}: " . $e->getMessage();
                    \Log::error('Erro ao transferir consulta em massa', [
                        'consulta_id' => $consulta->id,
                        'error' => $e->getMessage(),
                        'trace' => $e->getTraceAsString(),
                    ]);
                }
            }

            if ($transferidas === 0) {
                DB::rollBack();
                return $this->errorResponse(
                    'Nenhuma consulta foi transferida. Erros: ' . implode('; ', $erros),
                    422
                );
            }

            DB::commit();

            \Log::info('Consultas transferidas em massa', [
                'total' => count($ids),
                'transferidas' => $transferidas,
                'erros' => count($erros),
                'user_id' => $user->id,
                'especialidade' => $especialidade ?? 'não informada',
                'nova_data' => $novaData->format('Y-m-d'),
                'modo' => $modoTransferencia,
            ]);

            return response()->json([
                'message' => "{$transferidas} consulta(s) transferida(s) com sucesso",
                'transferidas' => $transferidas,
                'total' => count($ids),
                'erros' => $erros,
                'erros_count' => count($erros),
            ], 200, [], JSON_UNESCAPED_UNICODE);

        } catch (\Exception $e) {
            DB::rollBack();
            
            \Log::error('Erro ao transferir consultas em massa', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
                'request' => $request->all(),
                'user_id' => $user->id,
            ]);

            return $this->serverErrorResponse('Erro ao transferir consultas: ' . $e->getMessage());
        }
    }
}


