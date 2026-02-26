<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Consulta;
use App\Models\Paciente;
use App\Models\Especialidade;
use App\Models\MedicoHorario;
use App\Models\Hospital;
use App\Services\SmsService;
use App\Services\RupeService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Carbon\Carbon;

class PublicAgendamentoController extends Controller
{
    /**
     * Verificar se paciente já tem consulta da mesma especialidade no mesmo dia (público)
     */
    public function verificarConsultaExistente(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'paciente_id' => 'required|exists:pacientes,id',
            'especialidade' => 'required|string|max:255',
            'data_consulta' => 'required|date',
            'hospital_central_id' => 'required|exists:hospitais,id',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $consultaExistente = Consulta::with(['paciente', 'medico', 'sala'])
            ->where('paciente_id', $request->paciente_id)
            ->whereDate('data_consulta', $request->data_consulta)
            ->whereIn('status', ['agendada', 'confirmada'])
            ->where(function($query) use ($request) {
                // Verificar pelo hospital_id ou hospital_destino_id
                $query->where('hospital_id', $request->hospital_central_id)
                      ->orWhere('hospital_destino_id', $request->hospital_central_id);
            })
            ->whereHas('medico', function($query) use ($request) {
                $query->where('especialidade', $request->especialidade);
            })
            ->first();

        return response()->json([
            'existe' => $consultaExistente !== null,
            'consulta' => $consultaExistente,
        ]);
    }

    /**
     * Buscar paciente por NIF (público)
     */
    public function buscarPaciente(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'nif' => 'nullable|string|max:14',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $paciente = Paciente::where('nif', $request->nif)->first();

        if ($paciente) {
            return response()->json([
                'encontrado' => true,
                'paciente' => $paciente,
            ]);
        }

        return response()->json([
            'encontrado' => false,
            'message' => 'Paciente não encontrado. Por favor, complete seu cadastro.',
        ]);
    }

    /**
     * Criar paciente (público)
     */
    public function criarPaciente(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'nome' => 'required|string|max:255',
            'nif' => 'nullable|string|max:14|unique:pacientes,nif',
            'email' => 'required|email|max:255',
            'telefone' => 'required|string|max:20',
            'data_nascimento' => 'nullable|date',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        try {
            // Usar PacienteService para criar paciente (gera numero_paciente automaticamente)
            $pacienteService = app(\App\Services\PacienteService::class);
            $paciente = $pacienteService->criarPaciente([
                'nome' => $request->nome,
                'nif' => $request->nif,
                'email' => $request->email,
                'telefone' => $request->telefone,
                'data_nascimento' => $request->data_nascimento,
            ]);

            return response()->json([
                'message' => 'Paciente cadastrado com sucesso!',
                'paciente' => $paciente,
            ], 201);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao cadastrar paciente',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Criar ou buscar paciente e agendar consulta (público)
     */
    public function agendar(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'paciente_id' => 'nullable|exists:pacientes,id',
            'nome' => 'required|string|max:255',
            'nif' => 'nullable|string|max:14',
            'email' => 'required|email|max:255',
            'telefone' => 'required|string|max:20',
            'data_nascimento' => 'nullable|date',
            'especialidade' => 'required|string|max:255',
            'data_consulta' => 'required|date|after_or_equal:today',
            'hospital_central_id' => 'required|exists:hospitais,id',
            'medico_id' => 'nullable|exists:medicos,id',
            'observacoes' => 'nullable|string',
            'consulta_online' => 'nullable',
            'valor_consulta' => 'nullable|numeric|min:0',
        ], [
            'nif.max' => 'O NIF não pode ter mais de 14 caracteres',
            'email.required' => 'O email é obrigatório',
            'email.email' => 'Email inválido',
            'especialidade.required' => 'Selecione uma especialidade',
            'data_consulta.required' => 'Selecione uma data',
            'data_consulta.after_or_equal' => 'A data deve ser hoje ou uma data futura',
        ]);

        if ($validator->fails()) {
            \Log::error('Erro de validação no agendamento:', [
                'errors' => $validator->errors()->toArray(),
                'request_data' => $request->all()
            ]);
            return response()->json([
                'message' => 'Erro de validação',
                'errors' => $validator->errors()
            ], 422);
        }

        try {
            // Se paciente_id foi fornecido, usar esse paciente
            if ($request->paciente_id) {
                $paciente = Paciente::findOrFail($request->paciente_id);
                // Atualizar dados do paciente
                $paciente->update([
                    'nome' => $request->nome,
                    'email' => $request->email,
                    'telefone' => $request->telefone,
                    'data_nascimento' => $request->data_nascimento,
                ]);
            } else {
                // Buscar ou criar paciente
                $paciente = Paciente::where('nif', $request->nif)->first();

                if ($paciente) {
                    // Atualizar dados do paciente
                    $paciente->update([
                        'nome' => $request->nome,
                        'email' => $request->email,
                        'telefone' => $request->telefone,
                        'data_nascimento' => $request->data_nascimento,
                    ]);
                } else {
                    // Criar novo paciente usando PacienteService (gera numero_paciente automaticamente)
                    $pacienteService = app(\App\Services\PacienteService::class);
                    $paciente = $pacienteService->criarPaciente([
                        'nome' => $request->nome,
                        'nif' => $request->nif,
                        'email' => $request->email,
                        'telefone' => $request->telefone,
                        'data_nascimento' => $request->data_nascimento,
                    ]);
                }
            }

            // Buscar hospital central selecionado ANTES de verificar consultas existentes
            $hospitalCentral = Hospital::findOrFail($request->hospital_central_id);
            
            // Verificar se é realmente um hospital central
            if ($hospitalCentral->tipo !== 'central') {
                return response()->json([
                    'message' => 'O hospital selecionado não é um hospital central',
                    'errors' => ['hospital_central_id' => ['O hospital selecionado deve ser um hospital central']],
                ], 422);
            }

            // Verificar se o paciente já tem uma consulta agendada da mesma especialidade no mesmo dia NO MESMO HOSPITAL
            $consultaExistente = Consulta::where('paciente_id', $paciente->id)
                ->whereDate('data_consulta', $request->data_consulta)
                ->whereIn('status', ['agendada', 'confirmada'])
                ->where(function($query) use ($hospitalCentral) {
                    // Verificar pelo hospital_id ou hospital_destino_id
                    $query->where('hospital_id', $hospitalCentral->id)
                          ->orWhere('hospital_destino_id', $hospitalCentral->id);
                })
                ->whereHas('medico', function($query) use ($request) {
                    $query->where('especialidade', $request->especialidade);
                })
                ->first();

            if ($consultaExistente) {
                return response()->json([
                    'message' => 'Você já possui uma consulta agendada desta especialidade para esta data neste hospital',
                    'errors' => [
                        'data_consulta' => [
                            'Você já possui uma consulta agendada da especialidade "' . $request->especialidade . '" para o dia ' . \Carbon\Carbon::parse($request->data_consulta)->format('d/m/Y') . ' no ' . $hospitalCentral->nome
                        ]
                    ],
                ], 422);
            }
            
            // Se medico_id foi fornecido, usar esse médico (atribuição manual)
            if ($request->medico_id) {
                $hospitalId = $hospitalCentral->id;
                $medicoEscolhido = \App\Models\Medico::where('id', $request->medico_id)
                    ->where('especialidade', $request->especialidade)
                    ->where(function($q) use ($hospitalId) {
                        // Médicos com hospital_id direto igual ao hospital central
                        $q->where('hospital_id', $hospitalId)
                          // OU médicos vinculados via tabela pivot médico_hospital
                          ->orWhereHas('hospitais', function($subQuery) use ($hospitalId) {
                              $subQuery->where('hospitais.id', $hospitalId)
                                       ->where('medico_hospital.ativo', true);
                          });
                    })
                    ->whereHas('horarios', function($query) use ($request, $hospitalId) {
                        $query->where('data', $request->data_consulta)
                              ->where('disponivel', true)
                              ->where('hospital_id', $hospitalId); // Filtrar horários por hospital
                    })
                    ->first();

                if (!$medicoEscolhido) {
                    return response()->json([
                        'message' => 'O médico selecionado não está disponível para esta especialidade na data selecionada',
                        'errors' => ['medico_id' => ['O médico selecionado não está disponível']],
                    ], 422);
                }
            } else {
            // Buscar médicos disponíveis da especialidade na data selecionada
            // Buscar apenas médicos do hospital central selecionado
            // Incluir médicos vinculados via tabela pivot médico_hospital
            // Primeiro, tentar buscar médicos com horários cadastrados e disponíveis
            $hospitalId = $hospitalCentral->id;
            $queryMedicos = \App\Models\Medico::where('especialidade', $request->especialidade)
                ->where(function($q) use ($hospitalId) {
                    // Médicos com hospital_id direto igual ao hospital central
                    $q->where('hospital_id', $hospitalId)
                      // OU médicos vinculados via tabela pivot médico_hospital
                      ->orWhereHas('hospitais', function($subQuery) use ($hospitalId) {
                          $subQuery->where('hospitais.id', $hospitalId)
                                   ->where('medico_hospital.ativo', true);
                      });
                })
                ->whereHas('horarios', function($query) use ($request, $hospitalId) {
                    $query->where('data', $request->data_consulta)
                          ->where('disponivel', true)
                          ->where('hospital_id', $hospitalId); // Filtrar horários por hospital
                });
            
            $medicosDisponiveis = $queryMedicos->get();

            // Se não encontrar médicos com horários cadastrados, buscar médicos da especialidade e hospital sem restrição de horário
            if ($medicosDisponiveis->isEmpty()) {
                \Log::info('Nenhum médico com horário cadastrado encontrado. Buscando médicos da especialidade sem restrição de horário.', [
                    'especialidade' => $request->especialidade,
                    'hospital_id' => $hospitalCentral->id,
                    'data' => $request->data_consulta
                ]);
                
                $queryMedicosSemHorario = \App\Models\Medico::where('especialidade', $request->especialidade)
                    ->where(function($q) use ($hospitalId) {
                        // Médicos com hospital_id direto igual ao hospital central
                        $q->where('hospital_id', $hospitalId)
                          // OU médicos vinculados via tabela pivot médico_hospital
                          ->orWhereHas('hospitais', function($subQuery) use ($hospitalId) {
                              $subQuery->where('hospitais.id', $hospitalId)
                                       ->where('medico_hospital.ativo', true);
                          });
                    });
                
                $medicosDisponiveis = $queryMedicosSemHorario->get();
            }

            if ($medicosDisponiveis->isEmpty()) {
                return response()->json([
                    'message' => 'Nenhum médico disponível para esta especialidade no hospital selecionado',
                    'errors' => ['especialidade' => ['Não há médicos cadastrados para esta especialidade no hospital selecionado. Por favor, entre em contato com o hospital.']],
                ], 422);
            }

            // Escolher aleatoriamente um médico disponível
            $medicoEscolhido = $medicosDisponiveis->random();
            }

            // Verificar se há vagas disponíveis antes de agendar
            // Se já encontramos um médico disponível, permitir o agendamento mesmo sem verificação de vagas
            // (a verificação de vagas pode falhar se não houver horários cadastrados, mas o médico existe)
            $vagasDisponiveis = $this->verificarVagasDisponiveis($request->especialidade, $request->data_consulta, $hospitalCentral->id);
            
            // Apenas bloquear se realmente não houver vagas E se houver horários cadastrados
            // Se não houver horários cadastrados, confiar que o médico está disponível
            if ($vagasDisponiveis <= 0) {
                // Verificar se há horários cadastrados para esta especialidade/hospital/data
                // Filtrar por hospital_id na tabela MedicoHorario - cada hospital tem sua própria agenda
                $temHorariosCadastrados = \App\Models\MedicoHorario::whereHas('medico', function($q) use ($request) {
                    $q->where('especialidade', $request->especialidade);
                })
                ->where('hospital_id', $hospitalCentral->id)
                ->where('data', $request->data_consulta)
                ->exists();
                
                // Se há horários cadastrados e não há vagas, bloquear
                // Se não há horários cadastrados, permitir o agendamento (médico será atribuído mesmo sem horário)
                if ($temHorariosCadastrados) {
                    return response()->json([
                        'message' => 'Não há vagas disponíveis para esta especialidade na data selecionada',
                        'errors' => [
                            'data_consulta' => ['Todas as vagas para esta especialidade nesta data já foram preenchidas. Por favor, escolha outra data.']
                        ],
                    ], 422);
                }
                // Se não há horários cadastrados, continuar com o agendamento (médico já foi encontrado acima)
            }

            // Atribuir sala automaticamente baseada na especialidade e data
            $salaAtribuida = $this->atribuirSalaAutomatico($request->especialidade, $request->data_consulta);

            // Criar consulta (sem horário específico, apenas data)
            // Tipo de consulta sempre será "Consulta de Especialidade" para agendamentos online
            // Portal não é um hospital, é apenas a origem (site). O hospital_id deve ser o hospital de destino
            // A origem Portal é indicada pelo campo agendada_online = true
            $consulta = Consulta::create([
                'paciente_id' => $paciente->id,
                'medico_id' => $medicoEscolhido->id,
                'hospital_id' => $hospitalCentral->id, // Hospital de destino (onde a consulta será realizada)
                'hospital_destino_id' => $hospitalCentral->id, // Hospital central destino
                'sala_id' => $salaAtribuida ? $salaAtribuida->id : null,
                'data_consulta' => $request->data_consulta,
                'hora_consulta' => null, // Não trabalhamos com horários específicos
                'tipo_consulta' => ($request->consulta_online === true || $request->consulta_online === 'true' || $request->consulta_online === 1) ? 'Consulta Online' : 'Consulta de Especialidade',
                'observacoes' => $request->observacoes,
                'status' => 'agendada',
                'agendada_online' => true, // Marcar como agendada online (origem = Portal/site)
                'consulta_online' => ($request->consulta_online === true || $request->consulta_online === 'true' || $request->consulta_online === 1),
            ]);

            // Carregar relacionamentos necessários
            $consulta->load(['paciente', 'medico', 'hospital']);

            // Verificar se o hospital cobra consultas - se sim, gerar RUPE automaticamente
            $hospitalId = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? null;
            $hospitalCobra = false;
            $rupeGerado = false;
            
            if ($hospitalId) {
                $hospitalCobra = \App\Models\ConfiguracaoSistema::getValor('hospital_cobra_consulta', $hospitalId, false);
                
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
                        $rupeService = new RupeService($hospitalId);
                        
                        // Formatar data_consulta corretamente
                        $dataReferencia = date('Y-m-d');
                        if ($consulta->data_consulta) {
                            if (is_string($consulta->data_consulta)) {
                                $dataReferencia = date('Y-m-d', strtotime($consulta->data_consulta));
                            } elseif (method_exists($consulta->data_consulta, 'format')) {
                                $dataReferencia = $consulta->data_consulta->format('Y-m-d');
                            }
                        }
                        
                        // Buscar valor da consulta (do request ou nível do hospital)
                        // TODOS os hospitais devem ter nível - buscar valor do nível
                        $valorConsulta = $request->input('valor_consulta');
                        if (!$valorConsulta || $valorConsulta <= 0) {
                            // Buscar do nível do hospital (obrigatório)
                            $hospital = \App\Models\Hospital::find($hospitalId);
                            if (!$hospital || !$hospital->nivel) {
                                \Log::error('Hospital sem nível configurado - todos os hospitais devem ter nível', [
                                    'hospital_id' => $hospitalId,
                                    'consulta_id' => $consulta->id ?? null,
                                ]);
                                $valorConsulta = null;
                            } else {
                                $valorConsulta = $hospital->getValorConsulta();
                            }
                        }
                        
                        // Buscar código de imposto do nível do hospital (obrigatório)
                        $codigoImposto = null;
                        if (isset($hospital) && $hospital && $hospital->nivel) {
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
                                    \Log::warning('Erro ao consultar estado do RUPE após geração automática', [
                                        'numero_rupe' => $resultado['numero_rupe'],
                                        'error' => $e->getMessage(),
                                    ]);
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
                            $consulta->rupe_pago = ($estadoRupe === 'P');
                            $consulta->save();
                            
                            \Log::info('RUPE gerado automaticamente para consulta do portal', [
                                'consulta_id' => $consulta->id,
                                'numero_rupe' => $resultado['numero_rupe'],
                                'valor' => $resultado['valor']
                            ]);
                        } else {
                            \Log::warning('Falha ao gerar RUPE automaticamente para consulta do portal', [
                                'consulta_id' => $consulta->id,
                                'error' => $resultado['message'] ?? 'Erro desconhecido'
                            ]);
                        }
                    }
                    } catch (\Exception $e) {
                        \Log::error('Erro ao gerar RUPE automaticamente para consulta do portal: ' . $e->getMessage(), [
                            'consulta_id' => $consulta->id,
                            'paciente_id' => $consulta->paciente_id,
                            'trace' => $e->getTraceAsString()
                        ]);
                        // Não interrompe o fluxo se falhar a geração do RUPE
                    }
                }
            }

            // SMS só é enviado quando a consulta for CONFIRMADA (não ao agendar).

            return response()->json([
                'message' => 'Consulta agendada com sucesso!',
                'consulta' => $consulta->load(['paciente', 'medico.hospital', 'sala', 'hospital']),
                'medico_atribuido' => [
                    'id' => $medicoEscolhido->id,
                    'nome' => $medicoEscolhido->nome,
                    'crm' => $medicoEscolhido->crm,
                    'hospital' => $medicoEscolhido->hospital ? [
                        'id' => $medicoEscolhido->hospital->id,
                        'nome' => $medicoEscolhido->hospital->nome,
                        'tipo' => $medicoEscolhido->hospital->tipo,
                    ] : null,
                ],
                'sala_atribuida' => $salaAtribuida ? [
                    'id' => $salaAtribuida->id,
                    'numero' => $salaAtribuida->numero,
                    'nome' => $salaAtribuida->nome,
                ] : null,
            ], 201);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao agendar consulta',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Atribuir sala automaticamente baseada na especialidade e data
     */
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

    /**
     * Verificar vagas disponíveis para uma especialidade em uma data específica
     */
    private function verificarVagasDisponiveis($especialidadeNome, $data, $hospitalCentralId = null)
    {
        // Se hospital_central_id foi fornecido, usar ele; caso contrário, buscar o primeiro hospital central
        if ($hospitalCentralId) {
            $hospitalCentral = Hospital::find($hospitalCentralId);
        } else {
            $hospitalCentral = Hospital::where('tipo', 'central')->first();
        }
        
        // Buscar médicos da especialidade - APENAS do hospital central
        // Incluir médicos vinculados via tabela pivot médico_hospital
        $queryMedicos = \App\Models\Medico::where('especialidade', $especialidadeNome);
        
        if ($hospitalCentral) {
            $hospitalId = $hospitalCentral->id;
            $queryMedicos->where(function($q) use ($hospitalId) {
                // Médicos com hospital_id direto igual ao hospital central
                $q->where('hospital_id', $hospitalId)
                  // OU médicos vinculados via tabela pivot médico_hospital
                  ->orWhereHas('hospitais', function($subQuery) use ($hospitalId) {
                      $subQuery->where('hospitais.id', $hospitalId)
                               ->where('medico_hospital.ativo', true);
                  });
            });
        } else {
            \Log::warning('Hospital central não encontrado. Buscando médicos sem filtro de hospital.');
        }
        
        $medicos = $queryMedicos->get();
        
        if ($medicos->isEmpty()) {
            return 0;
        }

        $medicoIds = $medicos->pluck('id')->toArray();

        // Buscar médicos que trabalham nesta data específica
        // Filtrar por hospital - cada hospital tem sua própria agenda
        $horariosQuery = MedicoHorario::whereIn('medico_id', $medicoIds)
            ->where('data', $data)
            ->where('disponivel', true);
        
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
        $hospitalId = $hospitalCentral ? $hospitalCentral->id : null;
        $vagasExtrasEspecialidade = \App\Models\VagaExtra::buscarPorEspecialidade($especialidadeNome, $data, $hospitalId);
        $vagasDisponiveis += $vagasExtrasEspecialidade;

        // Adicionar vagas extras individuais por médico
        foreach ($medicosQueTrabalhamIds as $medicoId) {
            $vagasExtrasMedico = \App\Models\VagaExtra::buscarPorMedico($medicoId, $data, $hospitalId);
            $vagasDisponiveis += $vagasExtrasMedico;
        }

        return max(0, $vagasDisponiveis);
    }
}


