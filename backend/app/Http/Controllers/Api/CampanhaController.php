<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Campanha;
use App\Models\CampanhaDocumento;
use App\Models\CampanhaCompartilhamento;
use App\Models\Consulta;
use App\Models\Hospital;
use App\Models\Paciente;
use App\Services\RupeService;
use App\Services\SmsService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Storage;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class CampanhaController extends Controller
{
    /**
     * Verificar se o usuário tem permissão para editar/criar consultas na campanha
     */
    private function verificarPermissaoEditar($campanha, $user)
    {
        if ($user->isAdminMaster()) {
            return true;
        }
        
        if ($user->hospital_id && $campanha->hospital_id === $user->hospital_id) {
            return true;
        }
        
        if ($user->hospital_id) {
            $compartilhamento = CampanhaCompartilhamento::where('campanha_id', $campanha->id)
                ->where('hospital_id', $user->hospital_id)
                ->where('permissao', 'editar')
                ->first();
            if ($compartilhamento) {
                return true;
            }
        }
        
        return false;
    }

    /**
     * Verificar se o usuário tem permissão para visualizar a campanha
     */
    private function verificarPermissaoVisualizar($campanha, $user)
    {
        if ($user->isAdminMaster()) {
            return true;
        }
        
        if ($user->hospital_id && $campanha->hospital_id === $user->hospital_id) {
            return true;
        }
        
        if ($user->hospital_id) {
            $compartilhamento = CampanhaCompartilhamento::where('campanha_id', $campanha->id)
                ->where('hospital_id', $user->hospital_id)
                ->first();
            if ($compartilhamento) {
                return true;
            }
        }
        
        return false;
    }
    /**
     * Listar campanhas (filtrado por hospital do usuário)
     */
    public function index(Request $request)
    {
        try {
            $user = auth()->user();
            
            if (!$user) {
                \Log::warning('CampanhaController@index - Usuário não autenticado (mas rota está protegida)');
                return response()->json(['message' => 'Não autenticado'], 401);
            }
            
            \Log::info('CampanhaController@index - Usuário autenticado', [
                'user_id' => $user->id,
                'user_name' => $user->name,
                'user_role' => $user->role,
                'user_hospital_id' => $user->hospital_id,
            ]);
            
            $query = Campanha::with(['hospital:id,nome,tipo', 'criador:id,name,email', 'consultas:id,status']);

            // Filtro por hospital do usuário
            if ($user && $user->isAdminMaster()) {
                // Admin_master vê todas as campanhas
                if ($request->has('hospital_id') && $request->hospital_id) {
                    $query->where('hospital_id', $request->hospital_id);
                }
            } elseif ($user && $user->isMedico() && $user->medico_id) {
                // Médicos veem campanhas do hospital onde trabalham E campanhas compartilhadas
                $medico = \App\Models\Medico::find($user->medico_id);
                if ($medico && $medico->hospital_id) {
                    $hospitalIds = [$medico->hospital_id];
                    // Buscar IDs de campanhas compartilhadas com este hospital (se a tabela existir)
                    if (Schema::hasTable('campanha_compartilhamentos')) {
                        try {
                            $campanhasCompartilhadas = CampanhaCompartilhamento::where('hospital_id', $medico->hospital_id)
                                ->pluck('campanha_id')
                                ->toArray();
                            
                            if (!empty($campanhasCompartilhadas)) {
                                $query->where(function($q) use ($hospitalIds, $campanhasCompartilhadas) {
                                    $q->whereIn('hospital_id', $hospitalIds)
                                      ->orWhereIn('id', $campanhasCompartilhadas);
                                });
                            } else {
                                $query->whereIn('hospital_id', $hospitalIds);
                            }
                        } catch (\Exception $e) {
                            \Log::warning('Erro ao buscar campanhas compartilhadas: ' . $e->getMessage());
                            $query->whereIn('hospital_id', $hospitalIds);
                        }
                    } else {
                        $query->whereIn('hospital_id', $hospitalIds);
                    }
                } else {
                    $query->whereRaw('1 = 0');
                }
            } elseif ($user && $user->hospital_id && ($user->isAdminOnly() || $user->role === 'atendente')) {
                // Admin e Atendente veem campanhas do seu hospital E campanhas compartilhadas
                $hospitalIds = [$user->hospital_id];
                // Buscar IDs de campanhas compartilhadas com este hospital (se a tabela existir)
                if (Schema::hasTable('campanha_compartilhamentos')) {
                    try {
                        $campanhasCompartilhadas = CampanhaCompartilhamento::where('hospital_id', $user->hospital_id)
                            ->pluck('campanha_id')
                            ->toArray();
                        
                        if (!empty($campanhasCompartilhadas)) {
                            $query->where(function($q) use ($hospitalIds, $campanhasCompartilhadas) {
                                $q->whereIn('hospital_id', $hospitalIds)
                                  ->orWhereIn('id', $campanhasCompartilhadas);
                            });
                        } else {
                            $query->whereIn('hospital_id', $hospitalIds);
                        }
                    } catch (\Exception $e) {
                        \Log::warning('Erro ao buscar campanhas compartilhadas: ' . $e->getMessage());
                        $query->whereIn('hospital_id', $hospitalIds);
                    }
                } else {
                    $query->whereIn('hospital_id', $hospitalIds);
                }
            } elseif ($user && $user->hospital_id) {
                // Gestores e outros perfis veem APENAS campanhas do seu hospital
                // NÃO veem campanhas compartilhadas (apenas o hospital criador vê suas campanhas)
                $query->where('hospital_id', $user->hospital_id);
            } else {
                // Se não tem hospital_id, não vê nenhuma campanha
                $query->whereRaw('1 = 0');
            }

            // Filtros opcionais
            if ($request->has('status')) {
                $query->where('status', $request->status);
            }

            if ($request->has('tipo')) {
                $query->where('tipo', $request->tipo);
            }

            if ($request->has('especialidade')) {
                $query->where('especialidade', $request->especialidade);
            }

            if ($request->has('search')) {
                $search = $request->search;
                $query->where(function($q) use ($search) {
                    $q->where('nome', 'like', "%{$search}%")
                      ->orWhere('descricao', 'like', "%{$search}%");
                });
            }

            // Ordenar por data de criação (mais recentes primeiro)
            $query->orderBy('created_at', 'desc');

            // Paginação
            $perPage = $request->get('per_page', 15);
            $campanhas = $query->paginate($perPage);
            
            \Log::info('CampanhaController@index - Resultado da query', [
                'total' => $campanhas->total(),
                'count' => $campanhas->count(),
                'per_page' => $perPage,
                'current_page' => $campanhas->currentPage(),
                'campanha_ids' => $campanhas->pluck('id')->toArray(),
            ]);

            // Identificar campanhas compartilhadas para o usuário atual
            $user = auth()->user();
            $campanhasCompartilhadasIds = [];
            if ($user && $user->hospital_id && Schema::hasTable('campanha_compartilhamentos')) {
                try {
                    $campanhasCompartilhadasIds = CampanhaCompartilhamento::where('hospital_id', $user->hospital_id)
                        ->pluck('campanha_id')
                        ->toArray();
                } catch (\Exception $e) {
                    \Log::warning('Erro ao buscar campanhas compartilhadas para indicador: ' . $e->getMessage());
                }
            }

            // Atualizar status automaticamente baseado em datas
            // NOTA: A atualização automática só ocorre se o status atual corresponde ao esperado pelas datas
            // Se o usuário mudou manualmente o status, não atualizar automaticamente
            // IMPORTANTE: NÃO atualizar campanhas concluídas ou canceladas - foram definidas manualmente
            // IMPORTANTE: Executar a atualização automática APENAS para campanhas que NÃO estão concluídas ou canceladas
            $campanhas->getCollection()->each(function($campanha) {
                try {
                    $statusAtual = $campanha->status;
                    
                    // NUNCA atualizar automaticamente se estiver cancelada ou concluída (foram definidos manualmente)
                    // Esta verificação deve ser a PRIMEIRA coisa a fazer
                    if ($statusAtual === 'cancelada' || $statusAtual === 'concluida') {
                        return; // Não atualizar campanhas canceladas ou concluídas - SAIR IMEDIATAMENTE
                    }
                    
                    $hoje = Carbon::now()->startOfDay();
                    
                    // Garantir que as datas sejam parseadas corretamente
                    $dataInicio = $campanha->data_inicio instanceof \Carbon\Carbon 
                        ? $campanha->data_inicio->startOfDay()
                        : Carbon::parse($campanha->data_inicio)->startOfDay();
                    
                    $dataFim = $campanha->data_fim instanceof \Carbon\Carbon 
                        ? $campanha->data_fim->startOfDay()
                        : Carbon::parse($campanha->data_fim)->startOfDay();
                    
                    // Verificar se o status foi alterado recentemente (últimas 10 minutos)
                    // Se foi, não atualizar automaticamente (foi alterado manualmente)
                    $updatedAt = $campanha->updated_at instanceof \Carbon\Carbon 
                        ? $campanha->updated_at 
                        : Carbon::parse($campanha->updated_at);
                    
                    $minutosDesdeAtualizacao = Carbon::now()->diffInMinutes($updatedAt);
                    if ($minutosDesdeAtualizacao < 10) {
                        // Status foi alterado recentemente, não atualizar automaticamente
                        // Isso permite que mudanças manuais sejam respeitadas
                        return;
                    }
                    
                    // Determinar qual status deveria ser baseado nas datas
                    $statusEsperado = null;
                    if ($hoje < $dataInicio) {
                        $statusEsperado = 'planejada';
                    } elseif ($hoje >= $dataInicio && $hoje <= $dataFim) {
                        $statusEsperado = 'em_andamento';
                    } elseif ($hoje > $dataFim) {
                        $statusEsperado = 'concluida';
                    }
                    
                    // Só atualizar automaticamente se:
                    // 1. O status esperado é diferente do atual
                    // 2. O status atual não é "concluida" (se for concluida, pode ter sido definido manualmente)
                    // 3. O status atual corresponde a um status anterior ao esperado (não retroceder)
                    if ($statusEsperado && $statusAtual !== $statusEsperado) {
                        
                        // Se estamos tentando retroceder (ex: de em_andamento para planejada), não atualizar
                        // Isso pode indicar que o status foi definido manualmente
                        $ordemStatus = ['planejada' => 1, 'em_andamento' => 2, 'concluida' => 3];
                        if (isset($ordemStatus[$statusAtual]) && isset($ordemStatus[$statusEsperado])) {
                            if ($ordemStatus[$statusAtual] > $ordemStatus[$statusEsperado]) {
                                return; // Não retroceder status
                            }
                        }
                        
                        // Atualizar diretamente no banco de dados
                        DB::table('campanhas')
                            ->where('id', $campanha->id)
                            ->update(['status' => $statusEsperado, 'updated_at' => now()]);
                        
                        // Atualizar o objeto em memória
                        $campanha->status = $statusEsperado;
                        $campanha->setAttribute('status', $statusEsperado);
                        
                        \Log::info("Status da campanha {$campanha->id} ({$campanha->nome}) atualizado automaticamente de '{$statusAtual}' para '{$statusEsperado}'", [
                            'hoje' => $hoje->format('Y-m-d'),
                            'data_inicio' => $dataInicio->format('Y-m-d'),
                            'data_fim' => $dataFim->format('Y-m-d')
                        ]);
                    }
                } catch (\Exception $e) {
                    \Log::warning("Erro ao atualizar status da campanha {$campanha->id}: " . $e->getMessage(), [
                        'trace' => $e->getTraceAsString()
                    ]);
                }
            });

            // Adicionar estatísticas e flag de compartilhamento para cada campanha
            $campanhas->getCollection()->transform(function($campanha) use ($campanhasCompartilhadasIds, $user) {
                try {
                    // Usar os acessores do modelo que já calculam corretamente
                    $campanha->total_consultas = $campanha->total_consultas;
                    $campanha->total_pendentes = $campanha->total_pendentes;
                    $campanha->total_atendidas = $campanha->total_atendidas;
                    $campanha->progresso = $campanha->progresso;
                } catch (\Exception $e) {
                    \Log::warning('Erro ao calcular estatísticas da campanha: ' . $e->getMessage());
                    // Fallback: calcular manualmente
                    $campanha->total_consultas = $campanha->consultas()->count();
                    $campanha->total_pendentes = $campanha->consultas()->whereIn('status', ['agendada', 'confirmada'])->count();
                    $campanha->total_atendidas = $campanha->consultas()->where('status', 'realizada')->count();
                    $campanha->progresso = $campanha->meta_consultas && $campanha->meta_consultas > 0
                        ? round(($campanha->total_atendidas / $campanha->meta_consultas) * 100, 2)
                        : null;
                }
                
                // Adicionar flag indicando se a campanha foi compartilhada com o hospital do usuário
                // Uma campanha é compartilhada se:
                // 1. Não é do hospital do usuário E
                // 2. Está na lista de campanhas compartilhadas
                $campanha->eh_compartilhada = false;
                if ($user && $user->hospital_id && $campanha->hospital_id != $user->hospital_id) {
                    $campanha->eh_compartilhada = in_array($campanha->id, $campanhasCompartilhadasIds);
                }
                
                return $campanha;
            });

            return response()->json($campanhas);
        } catch (\Exception $e) {
            \Log::error('Erro ao buscar campanhas: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
                'user_id' => auth()->id(),
            ]);
            return response()->json([
                'message' => 'Erro ao buscar campanhas: ' . $e->getMessage(),
                'error' => config('app.debug') ? $e->getTraceAsString() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Criar nova campanha
     */
    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'nome' => 'required|string|max:255',
            'tipo' => 'required|in:consultas,cirurgias',
            'descricao' => 'nullable|string',
            'especialidade' => 'nullable|string|max:255',
            'data_inicio' => 'required|date',
            'data_fim' => 'required|date|after_or_equal:data_inicio',
            'cobra' => 'nullable|boolean',
            'meta_consultas' => 'nullable|integer|min:1',
            'publicado_no_portal' => 'nullable|boolean',
            'ordem_slide' => 'nullable|integer|min:0',
            'imagem_slide' => 'nullable|file|image|mimes:jpeg,jpg,png,gif,webp|max:5120', // 5MB max
            'texto_botao' => 'nullable|string|max:100',
            'link_botao' => 'nullable|string|max:255',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $user = auth()->user();

        // Definir hospital_id automaticamente (exceto admin_master)
        $hospitalId = $request->hospital_id;
        if (!$user->isAdminMaster() && $user->hospital_id) {
            $hospitalId = $user->hospital_id;
        } elseif (!$user->isAdminMaster() && !$user->hospital_id) {
            return response()->json([
                'errors' => ['hospital_id' => ['Usuário não está associado a um hospital.']]
            ], 422);
        }

        // Processar upload de imagem do slide
        $imagemSlide = null;
        if ($request->hasFile('imagem_slide')) {
            $imagemSlide = $request->file('imagem_slide')->store('campanhas-slides', 'public');
        }

        $campanha = Campanha::create([
            'nome' => $request->nome,
            'tipo' => $request->tipo ?? 'consultas',
            'descricao' => $request->descricao,
            'especialidade' => $request->especialidade,
            'hospital_id' => $hospitalId,
            'data_inicio' => $request->data_inicio,
            'data_fim' => $request->data_fim,
            'status' => 'planejada',
            'cobra' => $request->boolean('cobra', false),
            'meta_consultas' => $request->meta_consultas,
            'consultas_atendidas' => 0,
            'created_by' => $user->id,
            'publicado_no_portal' => $request->boolean('publicado_no_portal', false),
            'ordem_slide' => $request->ordem_slide,
            'imagem_slide' => $imagemSlide,
            'texto_botao' => $request->texto_botao,
            'link_botao' => $request->link_botao,
        ]);

        return response()->json([
            'message' => 'Campanha criada com sucesso!',
            'data' => $campanha->load(['hospital:id,nome,tipo', 'criador:id,name,email'])
        ], 201);
    }

    /**
     * Exibir detalhes da campanha
     */
    public function show($id)
    {
        try {
            $user = auth()->user();
            $campanha = Campanha::with([
                'hospital:id,nome,tipo',
                'criador:id,name,email',
                'consultas' => function($query) {
                    $query->with([
                        'paciente:id,nome,nif',
                        'medico:id,nome,especialidade',
                        'hospital:id,nome'
                    ])->orderBy('data_consulta', 'asc');
                }
            ])->findOrFail($id);

            // Carregar informações do pivot (hospital_criador, fase, status) para cada consulta
            $campanha->consultas->each(function($consulta) use ($campanha) {
                $pivot = DB::table('campanha_consulta')
                    ->where('campanha_id', $campanha->id)
                    ->where('consulta_id', $consulta->id)
                    ->first();
                
                // Sempre marcar como em campanha (já que está na lista de consultas da campanha)
                $consulta->em_campanha = true;
                $consulta->campanha_id = $campanha->id;
                $consulta->campanha_nome = $campanha->nome;
                
                if ($pivot) {
                    if ($pivot->hospital_criador_id) {
                        $hospitalCriador = \App\Models\Hospital::find($pivot->hospital_criador_id);
                        $consulta->hospital_criador = $hospitalCriador ? [
                            'id' => $hospitalCriador->id,
                            'nome' => $hospitalCriador->nome
                        ] : null;
                    } else {
                        $consulta->hospital_criador = null;
                    }
                    $consulta->atendida_na_campanha = (bool)$pivot->atendida_na_campanha;
                    
                    // Campos de fase (apenas para campanhas de cirurgia)
                    if ($campanha->tipo === 'cirurgias') {
                        $consulta->fase = $pivot->fase ?? null;
                        $consulta->status_avaliacao = $pivot->status_avaliacao ?? null;
                        $consulta->status_exames = $pivot->status_exames ?? null;
                        $consulta->status_cirurgia = $pivot->status_cirurgia ?? null;
                        $consulta->status_pos_operatorio = $pivot->status_pos_operatorio ?? null;
                        $consulta->observacoes_avaliacao = $pivot->observacoes_avaliacao ?? null;
                        $consulta->observacoes_exames = $pivot->observacoes_exames ?? null;
                    }
                } else {
                    $consulta->hospital_criador = null;
                    $consulta->atendida_na_campanha = false;
                }
            });

            // Verificar permissão
            $temAcesso = false;
            if ($user->isAdminMaster()) {
                $temAcesso = true;
            } elseif ($user->hospital_id && $campanha->hospital_id === $user->hospital_id) {
                $temAcesso = true;
            } elseif ($user->isMedico() && $user->medico_id) {
                // Médicos podem ver campanhas do hospital onde trabalham
                $medico = \App\Models\Medico::find($user->medico_id);
                if ($medico && $medico->hospital_id === $campanha->hospital_id) {
                    $temAcesso = true;
                } elseif ($medico && $medico->hospital_id) {
                    // Verificar se a campanha foi compartilhada com o hospital do médico
                    $compartilhamento = CampanhaCompartilhamento::where('campanha_id', $id)
                        ->where('hospital_id', $medico->hospital_id)
                        ->first();
                    if ($compartilhamento) {
                        $temAcesso = true;
                    }
                }
            } elseif ($user->hospital_id) {
                // Verificar se a campanha foi compartilhada com o hospital do usuário
                $compartilhamento = CampanhaCompartilhamento::where('campanha_id', $id)
                    ->where('hospital_id', $user->hospital_id)
                    ->first();
                if ($compartilhamento) {
                    $temAcesso = true;
                }
            }
            
            if (!$temAcesso) {
                return response()->json(['message' => 'Acesso negado'], 403);
            }

            // Atualizar status automaticamente baseado em datas
            $hoje = Carbon::now()->startOfDay();
            $dataInicio = Carbon::parse($campanha->data_inicio)->startOfDay();
            $dataFim = Carbon::parse($campanha->data_fim)->startOfDay();
            
            // Só atualizar se não estiver cancelada ou concluída
            if ($campanha->status !== 'cancelada' && $campanha->status !== 'concluida') {
                if ($hoje < $dataInicio) {
                    // Ainda não começou - manter como planejada
                    if ($campanha->status !== 'planejada') {
                        $campanha->update(['status' => 'planejada']);
                        $campanha->refresh();
                    }
                } elseif ($hoje >= $dataInicio && $hoje <= $dataFim) {
                    // Dentro do período - deve estar em andamento
                    if ($campanha->status !== 'em_andamento') {
                        $campanha->update(['status' => 'em_andamento']);
                        $campanha->refresh();
                    }
                } elseif ($hoje > $dataFim) {
                    // Período passou - deve estar concluída
                    if ($campanha->status !== 'concluida') {
                        $campanha->update(['status' => 'concluida']);
                        $campanha->refresh();
                    }
                }
            }

            // Adicionar estatísticas
            $campanha->total_consultas = $campanha->total_consultas;
            $campanha->total_pendentes = $campanha->total_pendentes;
            $campanha->total_atendidas = $campanha->total_atendidas;
            $campanha->progresso = $campanha->progresso;

            return response()->json(['data' => $campanha]);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao buscar campanha: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Atualizar campanha
     */
    public function update(Request $request, $id)
    {
        $campanha = Campanha::findOrFail($id);
        $user = auth()->user();

        $validator = Validator::make($request->all(), [
            'nome' => 'sometimes|required|string|max:255',
            'tipo' => 'sometimes|required|in:consultas,cirurgias',
            'descricao' => 'nullable|string',
            'especialidade' => 'nullable|string|max:255',
            'data_inicio' => 'sometimes|required|date',
            'data_fim' => 'sometimes|required|date|after_or_equal:data_inicio',
            'status' => 'sometimes|required|in:planejada,em_andamento,concluida,cancelada',
            'cobra' => 'nullable|boolean',
            'meta_consultas' => 'nullable|integer|min:1',
            'publicado_no_portal' => 'nullable|boolean',
            'ordem_slide' => 'nullable|integer|min:0',
            'imagem_slide' => 'nullable|file|image|mimes:jpeg,jpg,png,gif,webp|max:5120', // 5MB max
            'texto_botao' => 'nullable|string|max:100',
            'link_botao' => 'nullable|string|max:255',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        // Verificar se usuário pode editar - apenas hospital criador ou admin_master
        // Hospitais compartilhados têm apenas permissão de visualização e adicionar consultas
        $podeEditar = false;
        if ($user->isAdminMaster()) {
            $podeEditar = true;
        } elseif ($user->hospital_id && $campanha->hospital_id === $user->hospital_id) {
            // Apenas o hospital criador da campanha pode editar
            $podeEditar = true;
        }

        if (!$podeEditar) {
            return response()->json([
                'message' => 'Acesso negado. Apenas o hospital criador da campanha ou administrador master pode editá-la.'
            ], 403);
        }

        // Processar upload de imagem do slide
        $updateData = [];
        
        // IMPORTANTE: Processar publicado_no_portal PRIMEIRO, antes de qualquer outra coisa
        // Converter boolean se necessário (FormData pode enviar como string 'true'/'false', '1'/'0', ou boolean)
        if ($request->has('publicado_no_portal')) {
            $valor = $request->input('publicado_no_portal');
            // Converter qualquer formato para boolean
            // FormData pode enviar: 'true', 'false', '1', '0', true, false
            $valorBoolean = false;
            if (is_bool($valor)) {
                $valorBoolean = $valor;
            } elseif (is_string($valor)) {
                $valorBoolean = in_array(strtolower($valor), ['true', '1', 'yes', 'on']);
            } elseif (is_numeric($valor)) {
                $valorBoolean = (int)$valor === 1;
            }
            
            $updateData['publicado_no_portal'] = $valorBoolean;
            \Log::info("Valor recebido de publicado_no_portal: " . var_export($valor, true) . " (tipo: " . gettype($valor) . ") -> convertido para: " . ($valorBoolean ? 'true (1)' : 'false (0)'));
        }
        
        // Apenas incluir campos que foram enviados
        $camposPermitidos = ['nome', 'tipo', 'descricao', 'especialidade', 'data_inicio', 'data_fim',
            'status', 'cobra', 'meta_consultas', 'ordem_slide', 'texto_botao', 'link_botao'];
        
        foreach ($camposPermitidos as $campo) {
            if ($request->has($campo)) {
                $updateData[$campo] = $request->input($campo);
            }
        }

        // Debug: verificar o que está sendo recebido
        \Log::info('Request all:', $request->all());
        \Log::info('Request files:', $request->allFiles());
        \Log::info('hasFile imagem_slide: ' . ($request->hasFile('imagem_slide') ? 'SIM' : 'NÃO'));
        \Log::info('has imagem_slide: ' . ($request->has('imagem_slide') ? 'SIM' : 'NÃO'));
        
        // Processar upload de imagem
        if ($request->hasFile('imagem_slide')) {
            \Log::info('=== PROCESSANDO UPLOAD DE IMAGEM ===');
            try {
                $file = $request->file('imagem_slide');
                \Log::info('Arquivo recebido:', [
                    'name' => $file->getClientOriginalName(),
                    'size' => $file->getSize(),
                    'mime' => $file->getMimeType(),
                    'isValid' => $file->isValid()
                ]);
                
                // Deletar imagem antiga se existir
                if ($campanha->imagem_slide) {
                    Storage::disk('public')->delete($campanha->imagem_slide);
                    \Log::info('Imagem antiga deletada: ' . $campanha->imagem_slide);
                }
                // Salvar nova imagem
                $updateData['imagem_slide'] = $file->store('campanhas-slides', 'public');
                \Log::info('Imagem salva com sucesso: ' . $updateData['imagem_slide']);
                \Log::info('updateData após salvar imagem:', $updateData);
            } catch (\Exception $e) {
                \Log::error('ERRO ao salvar imagem: ' . $e->getMessage());
                \Log::error('Stack trace: ' . $e->getTraceAsString());
                // NÃO retornar erro aqui - continuar para salvar publicado_no_portal mesmo se a imagem falhar
                // Mas adicionar ao updateData como null para não quebrar
                $updateData['imagem_slide'] = null;
            }
        } else {
            \Log::info('Nenhum arquivo de imagem recebido - hasFile retornou false');
        }

        \Log::info('=== DADOS PARA ATUALIZAR (ANTES DE PROCESSAR publicado_no_portal) ===');
        \Log::info('Dados para atualizar:', $updateData);
        
        // Se o status está sendo atualizado, garantir que seja salvo corretamente
        if (isset($updateData['status'])) {
            \Log::info("Atualizando status da campanha {$id} para '{$updateData['status']}'");
        }
        
        // Log específico para publicado_no_portal
        if (isset($updateData['publicado_no_portal'])) {
            \Log::info("=== PROCESSANDO publicado_no_portal ===");
            \Log::info("Atualizando publicado_no_portal da campanha {$id} para: " . ($updateData['publicado_no_portal'] ? 'true' : 'false'));
        } else {
            \Log::warning("publicado_no_portal NÃO está no updateData!");
        }
        
        // Guardar o valor de publicado_no_portal antes do update
        $valorPublicadoNoPortal = null;
        if (isset($updateData['publicado_no_portal'])) {
            $valorPublicadoNoPortal = $updateData['publicado_no_portal'] ? 1 : 0;
            // Remover temporariamente do updateData para evitar que o Eloquent sobrescreva
            // Vamos salvar diretamente no banco depois
            unset($updateData['publicado_no_portal']);
            \Log::info("publicado_no_portal removido temporariamente do updateData. Valor guardado: {$valorPublicadoNoPortal}");
            \Log::info('updateData após remover publicado_no_portal:', $updateData);
        }
        
        // Salvar com Eloquent (incluindo imagem se houver, mas SEM publicado_no_portal)
        \Log::info('=== EXECUTANDO UPDATE DO ELOQUENT ===');
        $campanha->update($updateData);
        $campanha->refresh();
        \Log::info('Update do Eloquent concluído');
        
        // Agora salvar publicado_no_portal DIRETAMENTE no banco DEPOIS do update do Eloquent
        if ($valorPublicadoNoPortal !== null) {
            \Log::info("=== SALVANDO publicado_no_portal DIRETAMENTE NO BANCO ===");
            \Log::info("Valor a salvar: {$valorPublicadoNoPortal}");
            // FORÇAR atualização direta no banco MÚLTIPLAS VEZES para garantir
            for ($i = 0; $i < 5; $i++) {
                $rowsAffected = DB::table('campanhas')
                    ->where('id', $id)
                    ->update(['publicado_no_portal' => $valorPublicadoNoPortal, 'updated_at' => now()]);
                
                \Log::info("Tentativa " . ($i + 1) . ": {$rowsAffected} linhas afetadas");
                
                // Verificar imediatamente
                $valorVerificado = DB::table('campanhas')->where('id', $id)->value('publicado_no_portal');
                
                if ((int)$valorVerificado === $valorPublicadoNoPortal) {
                    \Log::info("✓ publicado_no_portal confirmado no banco: {$valorPublicadoNoPortal} (tentativa " . ($i + 1) . ")");
                    break;
                } else {
                    \Log::warning("✗ publicado_no_portal NÃO confirmado. Esperado: {$valorPublicadoNoPortal}, Encontrado: " . var_export($valorVerificado, true) . " (tentativa " . ($i + 1) . ")");
                    // Aguardar um pouco antes de tentar novamente
                    usleep(200000); // 0.2 segundo
                }
            }
            
            // Atualizar o modelo também para garantir consistência
            $campanha->refresh();
            \Log::info('=== PROCESSAMENTO DE publicado_no_portal CONCLUÍDO ===');
        } else {
            \Log::warning("valorPublicadoNoPortal é null - não será salvo!");
        }
        
        // Verificar se publicado_no_portal foi salvo corretamente
        $campanhaAtualizada = Campanha::find($id);
        $publicadoNoPortal = $campanhaAtualizada->publicado_no_portal;
        $statusCampanha = $campanhaAtualizada->status;
        $temImagem = $campanhaAtualizada->imagem_slide ? 'sim' : 'não';
        
        // Verificar valor direto do banco (sem cast)
        $valorBanco = DB::table('campanhas')->where('id', $id)->value('publicado_no_portal');
        \Log::info("Campanha {$id} após atualização - publicado_no_portal (model): " . ($publicadoNoPortal ? 'true' : 'false') . ", publicado_no_portal (banco): " . var_export($valorBanco, true) . ", status: {$statusCampanha}, tem imagem: {$temImagem}");
        
        // Testar a query que o PublicController usa
        $queryTest = DB::table('campanhas')
            ->where('publicado_no_portal', 1)
            ->whereIn('status', ['planejada', 'em_andamento'])
            ->whereNotNull('imagem_slide')
            ->count();
        \Log::info("Teste de query PublicController@campanhasSlides: {$queryTest} campanhas encontradas");
        
        $queryTest2 = DB::table('campanhas')
            ->where('publicado_no_portal', 1)
            ->whereIn('status', ['planejada', 'em_andamento'])
            ->count();
        \Log::info("Teste de query PublicController@campanhas: {$queryTest2} campanhas encontradas");
        
        // Verificar se o status foi realmente atualizado
        if (isset($updateData['status'])) {
            $campanhaAtualizada = Campanha::find($id);
            \Log::info("Status da campanha {$id} após atualização: '{$campanhaAtualizada->status}'");
            
            // Garantir que o status foi salvo corretamente
            if ($campanhaAtualizada->status !== $updateData['status']) {
                \Log::error("ERRO: Status não foi salvo corretamente! Esperado: '{$updateData['status']}', Atual: '{$campanhaAtualizada->status}'");
                // Tentar atualizar diretamente
                DB::table('campanhas')
                    ->where('id', $id)
                    ->update(['status' => $updateData['status'], 'updated_at' => now()]);
                $campanha->refresh();
            }
        }

        // Normalizar caminho da imagem antes de retornar
        if ($campanha->imagem_slide) {
            $imagemPath = $campanha->imagem_slide;
            // Se já começa com /storage/, usar diretamente
            if (!str_starts_with($imagemPath, '/storage/')) {
                // Se começa com storage/, remover
                if (str_starts_with($imagemPath, 'storage/')) {
                    $imagemPath = substr($imagemPath, 8);
                }
                // Adicionar /storage/ no início
                $campanha->imagem_slide = '/storage/' . $imagemPath;
            }
        }

        return response()->json([
            'message' => 'Campanha atualizada com sucesso!',
            'data' => $campanha->load(['hospital:id,nome,tipo', 'criador:id,name,email'])
        ]);
    }

    /**
     * Excluir campanha
     */
    public function destroy($id)
    {
        try {
            $campanha = Campanha::findOrFail($id);
            $user = auth()->user();

            // Verificar permissão - apenas o hospital criador, o criador da campanha ou admin_master pode deletar
            // Hospitais compartilhados têm apenas permissão de visualização
            $temAcesso = false;
            
            if ($user->isAdminMaster()) {
                $temAcesso = true;
            } elseif ($user->hospital_id && $campanha->hospital_id === $user->hospital_id) {
                // O hospital criador da campanha pode deletar
                $temAcesso = true;
            } elseif ($campanha->created_by === $user->id) {
                // O usuário que criou a campanha pode deletar, mesmo que seja de outro hospital
                $temAcesso = true;
            }
            
            if (!$temAcesso) {
                return response()->json([
                    'message' => 'Você não tem permissão para excluir esta campanha. Apenas o hospital criador ou o criador da campanha podem excluí-la.'
                ], 403);
            }

            // Buscar todas as consultas relacionadas à campanha através da tabela pivot
            $consultasIds = DB::table('campanha_consulta')
                ->where('campanha_id', $id)
                ->pluck('consulta_id')
                ->toArray();

            // Deletar todas as consultas relacionadas à campanha
            if (!empty($consultasIds)) {
                Consulta::whereIn('id', $consultasIds)->delete();
            }

            // Deletar registros da tabela pivot (caso ainda existam)
            DB::table('campanha_consulta')
                ->where('campanha_id', $id)
                ->delete();

            // Deletar documentos da campanha (se houver)
            $documentosIds = DB::table('campanha_documentos')
                ->where('campanha_id', $id)
                ->pluck('id')
                ->toArray();

            if (!empty($documentosIds)) {
                // Deletar arquivos do storage antes de deletar os registros
                foreach ($documentosIds as $documentoId) {
                    $documento = CampanhaDocumento::find($documentoId);
                    if ($documento && $documento->arquivo) {
                        Storage::disk('public')->delete($documento->arquivo);
                    }
                }
                CampanhaDocumento::whereIn('id', $documentosIds)->delete();
            }

            // Deletar compartilhamentos da campanha
            DB::table('campanha_compartilhamentos')
                ->where('campanha_id', $id)
                ->delete();

            // Deletar a imagem do slide se existir
            if ($campanha->imagem_slide) {
                Storage::disk('public')->delete($campanha->imagem_slide);
            }

            // Deletar a campanha
            $campanha->delete();

            return response()->json([
                'message' => 'Campanha e todas as consultas relacionadas foram excluídas com sucesso!',
                'consultas_deletadas' => count($consultasIds)
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao excluir campanha: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Listar consultas disponíveis para vincular à campanha
     */
    public function consultasDisponiveis(Request $request, $id)
    {
        try {
            $campanha = Campanha::findOrFail($id);
            $user = auth()->user();

            // Verificar permissão - permitir hospitais compartilhados também
            $temAcesso = false;
            if ($user->isAdminMaster()) {
                $temAcesso = true;
            } elseif ($user->hospital_id && $campanha->hospital_id === $user->hospital_id) {
                $temAcesso = true;
            } elseif ($user->hospital_id) {
                // Verificar se a campanha foi compartilhada com o hospital do usuário
                $compartilhamento = CampanhaCompartilhamento::where('campanha_id', $id)
                    ->where('hospital_id', $user->hospital_id)
                    ->first();
                if ($compartilhamento) {
                    $temAcesso = true;
                }
            }
            
            if (!$temAcesso) {
                return response()->json(['message' => 'Acesso negado'], 403);
            }

            // Buscar consultas pendentes (agendada ou confirmada)
            $query = Consulta::with([
                'paciente:id,nome,nif',
                'medico:id,nome,especialidade',
                'hospital:id,nome'
            ])
            ->whereIn('status', ['agendada', 'confirmada'])
            ->whereDoesntHave('campanhas', function($q) use ($id) {
                $q->where('campanhas.id', $id);
            });

            // Filtrar por hospital da campanha
            if ($campanha->hospital_id) {
                $query->where(function($q) use ($campanha) {
                    $q->where('hospital_id', $campanha->hospital_id)
                      ->orWhere('hospital_destino_id', $campanha->hospital_id)
                      ->orWhereHas('medico', function($medicoQ) use ($campanha) {
                          $medicoQ->where('hospital_id', $campanha->hospital_id);
                      });
                });
            }

            // Filtros opcionais
            if ($request->has('especialidade')) {
                $query->whereHas('medico', function($q) use ($request) {
                    $q->where('especialidade', $request->especialidade);
                });
            }

            if ($request->has('data_inicio')) {
                $query->whereDate('data_consulta', '>=', $request->data_inicio);
            }

            if ($request->has('data_fim')) {
                $query->whereDate('data_consulta', '<=', $request->data_fim);
            }

            if ($request->has('search')) {
                $search = $request->search;
                $query->where(function($q) use ($search) {
                    $q->whereHas('paciente', function($q) use ($search) {
                        $q->where('nome', 'like', "%{$search}%")
                          ->orWhere('nif', 'like', "%{$search}%");
                    })
                    ->orWhereHas('medico', function($q) use ($search) {
                        $q->where('nome', 'like', "%{$search}%");
                    });
                });
            }

            // Ordenar por data de consulta (mais antigas primeiro - maior tempo de espera)
            $query->orderBy('data_consulta', 'asc');

            $perPage = $request->get('per_page', 50);
            $consultas = $query->paginate($perPage);

            // Adicionar tempo de espera calculado
            $consultas->getCollection()->transform(function($consulta) {
                $hoje = Carbon::now();
                $dataConsulta = Carbon::parse($consulta->data_consulta);
                $consulta->tempo_espera_dias = $hoje->diffInDays($dataConsulta);
                return $consulta;
            });

            return response()->json($consultas);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao buscar consultas disponíveis: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Adicionar consultas à campanha (individual ou em massa)
     */
    public function adicionarConsultas(Request $request, $id)
    {
        $validator = Validator::make($request->all(), [
            'consulta_ids' => 'required|array|min:1',
            'consulta_ids.*' => 'required|exists:consultas,id',
            'provincias' => 'nullable|array',
            'provincias.*.consulta_id' => 'required|exists:consultas,id',
            'provincias.*.provincia_residencia' => 'required|string|max:2|exists:provincias,codigo',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        try {
            $campanha = Campanha::findOrFail($id);
            $user = auth()->user();

            // Verificar permissão - hospitais compartilhados NÃO podem adicionar consultas existentes
            // Apenas hospital criador e admin_master podem adicionar consultas existentes
            $temAcesso = false;
            if ($user->isAdminMaster()) {
                $temAcesso = true;
            } elseif ($user->hospital_id && $campanha->hospital_id === $user->hospital_id) {
                $temAcesso = true; // Hospital criador pode adicionar consultas existentes
            }
            // Hospitais compartilhados NÃO têm acesso a este método
            
            if (!$temAcesso) {
                return response()->json([
                    'message' => 'Acesso negado. Hospitais compartilhados só podem criar novas consultas, não adicionar consultas existentes.'
                ], 403);
            }

            // Verificar se as consultas já estão vinculadas a qualquer campanha (incluindo esta)
            $consultasExistentes = DB::table('campanha_consulta')
                ->whereIn('consulta_id', $request->consulta_ids)
                ->pluck('consulta_id')
                ->toArray();

            if (!empty($consultasExistentes)) {
                // Separar consultas já nesta campanha das que estão em outras
                $consultasNestaCampanha = DB::table('campanha_consulta')
                    ->whereIn('consulta_id', $consultasExistentes)
                    ->where('campanha_id', $id)
                    ->pluck('consulta_id')
                    ->toArray();
                
                $consultasEmOutrasCampanhas = array_diff($consultasExistentes, $consultasNestaCampanha);
                
                if (!empty($consultasEmOutrasCampanhas)) {
                    return response()->json([
                        'message' => 'Uma consulta só pode estar em uma única campanha. Algumas consultas selecionadas já estão vinculadas a outras campanhas.',
                        'consultas_existentes' => array_values($consultasEmOutrasCampanhas)
                    ], 422);
                }
            }

            // Verificar se as consultas têm província de residência
            $consultasSemProvincia = [];
            $consultasComDados = [];
            
            // Criar mapa de províncias fornecidas no request (se houver)
            $provinciasFornecidas = [];
            if ($request->has('provincias') && is_array($request->provincias)) {
                foreach ($request->provincias as $provinciaData) {
                    if (isset($provinciaData['consulta_id']) && isset($provinciaData['provincia_residencia'])) {
                        $provinciasFornecidas[$provinciaData['consulta_id']] = $provinciaData['provincia_residencia'];
                    }
                }
            }
            
            foreach ($request->consulta_ids as $consultaId) {
                // Verificar se já não está vinculada a esta campanha
                $existe = DB::table('campanha_consulta')
                    ->where('campanha_id', $id)
                    ->where('consulta_id', $consultaId)
                    ->exists();

                if (!$existe) {
                    // Buscar a província do paciente através da consulta
                    $consulta = Consulta::with('paciente:id,nome,nif,estado')->find($consultaId);
                    
                    if (!$consulta || !$consulta->paciente) {
                        continue; // Pular se não encontrar consulta ou paciente
                    }
                    
                    // Primeiro verificar se foi fornecida no request, senão buscar do paciente
                    $provinciaResidencia = isset($provinciasFornecidas[$consultaId]) 
                        ? $provinciasFornecidas[$consultaId]
                        : ($consulta->paciente->estado ?? null);
                    
                    // Se não tiver província, adicionar à lista de consultas sem província
                    if (empty($provinciaResidencia)) {
                        $consultasSemProvincia[] = [
                            'consulta_id' => $consultaId,
                            'paciente_id' => $consulta->paciente->id,
                            'paciente_nome' => $consulta->paciente->nome,
                            'paciente_nif' => $consulta->paciente->nif,
                        ];
                    } else {
                        // Se tiver província, adicionar aos dados para inserção
                        $consultasComDados[] = [
                            'consulta_id' => $consultaId,
                            'provincia_residencia' => $provinciaResidencia,
                        ];
                    }
                }
            }
            
            // Se houver consultas sem província, retornar erro com lista
            if (!empty($consultasSemProvincia)) {
                return response()->json([
                    'message' => 'Algumas consultas não possuem província de residência cadastrada. Por favor, informe a província para cada paciente.',
                    'consultas_sem_provincia' => $consultasSemProvincia,
                    'requer_provincia' => true,
                ], 422);
            }
            
            // Adicionar consultas à campanha (todas têm província)
            $consultasParaAdicionar = [];
            foreach ($consultasComDados as $consultaData) {
                $consultasParaAdicionar[] = [
                    'campanha_id' => $id,
                    'consulta_id' => $consultaData['consulta_id'],
                    'data_vinculacao' => now(),
                    'vinculado_por' => $user->id,
                    'atendida_na_campanha' => false,
                    'hospital_criador_id' => $user->hospital_id, // Hospital que adicionou a consulta
                    'provincia_residencia' => $consultaData['provincia_residencia'], // Província de residência do paciente
                    'fase' => $campanha->tipo === 'cirurgias' ? 'avaliacao' : null, // Para campanhas de cirurgia, inicia na fase de avaliação
                    'status_avaliacao' => $campanha->tipo === 'cirurgias' ? 'pendente' : null, // Inicia como pendente
                    'status_exames' => $campanha->tipo === 'cirurgias' ? 'pendente' : null, // Inicia como pendente
                    'created_at' => now(),
                    'updated_at' => now(),
                ];
            }

            if (!empty($consultasParaAdicionar)) {
                DB::table('campanha_consulta')->insert($consultasParaAdicionar);
            }

            // Atualizar contador de consultas atendidas (se houver consultas realizadas)
            $consultasAtendidas = Consulta::whereIn('id', $request->consulta_ids)
                ->where('status', 'realizada')
                ->count();
            
            if ($consultasAtendidas > 0) {
                $campanha->increment('consultas_atendidas', $consultasAtendidas);
            }

            return response()->json([
                'message' => count($consultasParaAdicionar) . ' consulta(s) adicionada(s) à campanha com sucesso!',
                'adicionadas' => count($consultasParaAdicionar),
                'total' => $campanha->consultas()->count()
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao adicionar consultas: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Remover consulta da campanha
     */
    public function removerConsulta(Request $request, $id, $consultaId)
    {
        \Log::info('🔴 removerConsulta chamado', [
            'campanha_id' => $id,
            'consulta_id' => $consultaId,
            'request_method' => $request->method(),
            'request_path' => $request->path(),
        ]);
        
        try {
            $campanha = Campanha::findOrFail($id);
            $user = auth()->user();
            
            \Log::info('👤 Usuário autenticado', [
                'user_id' => $user ? $user->id : null,
                'user_role' => $user ? $user->role : null,
                'user_hospital_id' => $user ? $user->hospital_id : null,
            ]);

            if (!$user) {
                return response()->json([
                    'message' => 'Usuário não autenticado.'
                ], 401);
            }

            // Médicos não podem remover consultas
            if ($user->isMedico()) {
                return response()->json([
                    'message' => 'Médicos não podem remover consultas da campanha.'
                ], 403);
            }

            // Verificar se o usuário tem acesso à campanha
            $temAcesso = false;
            
            // Admin master e admins podem remover qualquer consulta de qualquer campanha
            if ($user->isAdminMaster() || $user->isAdminOnly()) {
                $temAcesso = true;
            } 
            // Gestor do hospital criador pode remover consultas
            elseif ($user->isGestor() && $user->hospital_id && $campanha->hospital_id === $user->hospital_id) {
                $temAcesso = true;
            } 
            // Hospital criador da campanha tem acesso
            elseif ($user->hospital_id && $campanha->hospital_id === $user->hospital_id) {
                $temAcesso = true;
            } 
            // Verificar se a campanha foi compartilhada com o hospital do usuário
            elseif ($user->hospital_id) {
                $compartilhamento = CampanhaCompartilhamento::where('campanha_id', $id)
                    ->where('hospital_id', $user->hospital_id)
                    ->first();
                if ($compartilhamento) {
                    $temAcesso = true;
                }
            }
            // Atendentes do hospital criador também podem remover
            elseif ($user->role === 'atendente' && $user->hospital_id && $campanha->hospital_id === $user->hospital_id) {
                $temAcesso = true;
            }
            
            if (!$temAcesso) {
                \Log::warning('Tentativa de remover consulta negada', [
                    'user_id' => $user->id,
                    'user_role' => $user->role,
                    'user_hospital_id' => $user->hospital_id,
                    'campanha_id' => $id,
                    'campanha_hospital_id' => $campanha->hospital_id,
                    'consulta_id' => $consultaId
                ]);
                
                return response()->json([
                    'message' => 'Acesso negado. Você não tem permissão para remover consultas desta campanha.'
                ], 403);
            }

            // Remover vínculo
            DB::table('campanha_consulta')
                ->where('campanha_id', $id)
                ->where('consulta_id', $consultaId)
                ->delete();

            // Se a consulta estava realizada, decrementar contador
            $consulta = Consulta::find($consultaId);
            if ($consulta && $consulta->status === 'realizada') {
                $campanha->decrement('consultas_atendidas');
            }

            return response()->json([
                'message' => 'Consulta removida da campanha com sucesso!'
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao remover consulta: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Criar nova consulta dentro da campanha
     */
    public function criarConsulta(Request $request, $id)
    {
        $validator = Validator::make($request->all(), [
            'paciente_id' => 'required|exists:pacientes,id',
            'medico_id' => 'required|exists:medicos,id',
            'observacoes' => 'nullable|string',
            'provincia_residencia' => 'nullable|string|max:2|exists:provincias,codigo',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        try {
            $campanha = Campanha::findOrFail($id);
            $user = auth()->user();

            // Verificar permissão - permitir hospitais compartilhados também (podem criar consultas)
            $temAcesso = false;
            if ($user->isAdminMaster()) {
                $temAcesso = true;
            } elseif ($user->hospital_id && $campanha->hospital_id === $user->hospital_id) {
                $temAcesso = true; // Hospital criador pode criar consultas
            } elseif ($user->hospital_id) {
                // Verificar se a campanha foi compartilhada com o hospital do usuário
                $compartilhamento = CampanhaCompartilhamento::where('campanha_id', $id)
                    ->where('hospital_id', $user->hospital_id)
                    ->first();
                if ($compartilhamento) {
                    $temAcesso = true; // Hospitais compartilhados podem criar consultas
                }
            }
            
            if (!$temAcesso) {
                return response()->json(['message' => 'Acesso negado'], 403);
            }

            // Verificar se o paciente já tem uma consulta em outra campanha
            // (não verificar aqui pois estamos criando uma nova consulta, não adicionando uma existente)

            // Buscar a província do paciente
            $paciente = Paciente::find($request->paciente_id);
            $provinciaResidencia = $paciente ? $paciente->estado : null;
            
            // Se não tiver província, verificar se foi enviada no request
            if (empty($provinciaResidencia) && $request->has('provincia_residencia')) {
                $provinciaResidencia = $request->provincia_residencia;
            }
            
            // Se ainda não tiver província, retornar erro
            if (empty($provinciaResidencia)) {
                return response()->json([
                    'message' => 'O paciente não possui província de residência cadastrada. Por favor, informe a província.',
                    'paciente_id' => $request->paciente_id,
                    'paciente_nome' => $paciente ? $paciente->nome : null,
                    'paciente_nif' => $paciente ? $paciente->nif : null,
                    'requer_provincia' => true,
                ], 422);
            }

            // Criar a consulta - tipo sempre "Consulta de Especialidade", sem data/hora
            $consulta = Consulta::create([
                'paciente_id' => $request->paciente_id,
                'medico_id' => $request->medico_id,
                'hospital_id' => $user->hospital_id, // Hospital do usuário que criou
                'hospital_destino_id' => $campanha->hospital_id, // Hospital da campanha
                'data_consulta' => now()->format('Y-m-d'), // Data atual como padrão
                'hora_consulta' => null, // Sem hora
                'tipo_consulta' => 'Consulta de Especialidade', // Sempre especialidade
                'status' => 'agendada',
                'observacoes' => $request->observacoes,
                'agendada_online' => false, // Criada dentro da campanha, não pelo portal
            ]);

            // Vincular à campanha com hospital_criador_id
            DB::table('campanha_consulta')->insert([
                'campanha_id' => $id,
                'consulta_id' => $consulta->id,
                'data_vinculacao' => now(),
                'vinculado_por' => $user->id,
                'atendida_na_campanha' => false,
                'hospital_criador_id' => $user->hospital_id, // Hospital que criou a consulta na campanha
                'provincia_residencia' => $provinciaResidencia, // Província de residência do paciente
                'fase' => $campanha->tipo === 'cirurgias' ? 'avaliacao' : null, // Para campanhas de cirurgia, inicia na fase de avaliação
                'status_avaliacao' => $campanha->tipo === 'cirurgias' ? 'pendente' : null, // Inicia como pendente
                'status_exames' => $campanha->tipo === 'cirurgias' ? 'pendente' : null, // Inicia como pendente
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            // Se a campanha cobra pagamento, gerar RUPE automaticamente
            if ($campanha->cobra && $consulta->paciente && $consulta->paciente->nif) {
                try {
                    // Determinar qual hospital usar para RUPE (hospital destino se for municipal -> central, senão hospital origem)
                    $hospitalIdRupe = $consulta->hospital_destino_id ?? $consulta->hospital_id ?? null;
                    
                    if ($hospitalIdRupe) {
                        // Verificar se o hospital cobra consultas
                        $hospitalCobra = \App\Models\ConfiguracaoSistema::getValor('hospital_cobra_consulta', $hospitalIdRupe, false);
                        
                        if ($hospitalCobra) {
                            $rupeService = new RupeService($hospitalIdRupe);
                            
                            \Log::info('Gerando RUPE para consulta de campanha', [
                                'consulta_id' => $consulta->id,
                                'campanha_id' => $id,
                                'campanha_cobra' => $campanha->cobra,
                                'hospital_id_rupe' => $hospitalIdRupe,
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
                            
                            // Buscar valor da consulta do nível do hospital
                            $hospital = \App\Models\Hospital::find($hospitalIdRupe);
                            $valorConsulta = null;
                            $codigoImposto = null;
                            $nifHospital = $hospital ? $hospital->nif : null;
                            
                            if ($hospital && $hospital->nivel) {
                                $valorConsulta = $hospital->getValorConsulta();
                                $codigoImposto = $hospital->getCodigoImposto();
                            }
                            
                            // Fallback para código de imposto da configuração do sistema
                            if (empty($codigoImposto)) {
                                $codigoImposto = \App\Models\ConfiguracaoSistema::getValor('codigo_imposto_padrao', $hospitalIdRupe);
                            }
                            
                            // Buscar NIF do paciente e usar NIF do hospital como fallback
                            $nifPaciente = $consulta->paciente ? $consulta->paciente->nif : null;
                            $nifParaRupe = $nifPaciente ?? $nifHospital;
                            
                            // Gerar RUPE apenas se tiver todos os valores necessários e tiver NIF (paciente ou hospital)
                            if ($valorConsulta && $valorConsulta > 0 && !empty($codigoImposto) && $nifParaRupe) {
                                $dadosRupe = [
                                    'consulta_id' => $consulta->id,
                                    'nif' => $nifParaRupe, // NIF do paciente ou NIF do hospital (fallback)
                                    'valor' => $valorConsulta,
                                    'codigo_imposto' => $codigoImposto,
                                    'observacao' => 'Pagamento de consulta médica - Campanha: ' . $campanha->nome,
                                    'data_referencia' => $dataReferencia,
                                    // sistema_origem não informado - será usado o configurado pelo admin master
                                ];
                                
                                $resultado = $rupeService->gerarRupe($dadosRupe);
                                
                                if ($resultado['success']) {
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
                                            \Log::warning('Erro ao consultar estado do RUPE após geração: ' . $e->getMessage());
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
                                    
                                    \Log::info('RUPE gerado automaticamente para consulta de campanha', [
                                        'consulta_id' => $consulta->id,
                                        'campanha_id' => $id,
                                        'numero_rupe' => $consulta->numero_rupe,
                                        'hospital_id' => $hospitalIdRupe,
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
                                    
                                    // Enviar SMS automaticamente com dados do RUPE
                                    try {
                                        $smsService = app(SmsService::class);
                                        $consulta->load(['paciente', 'medico', 'hospital']);
                                        if ($consulta->paciente && $consulta->paciente->telefone) {
                                            $result = $smsService->sendConsultaAgendamento($consulta, true);
                                            if (!$result['success']) {
                                                \Log::warning('Falha ao enviar SMS de consulta com RUPE', [
                                                    'consulta_id' => $consulta->id,
                                                    'error' => $result['error'] ?? 'Erro desconhecido'
                                                ]);
                                            } else {
                                                \Log::info('SMS enviado com sucesso para consulta de campanha com RUPE', [
                                                    'consulta_id' => $consulta->id,
                                                    'telefone' => $consulta->paciente->telefone,
                                                ]);
                                            }
                                        }
                                    } catch (\Exception $e) {
                                        \Log::error('Erro ao enviar SMS para consulta de campanha: ' . $e->getMessage(), [
                                            'consulta_id' => $consulta->id,
                                        ]);
                                    }
                                } else {
                                    \Log::warning('Erro ao gerar RUPE para consulta de campanha', [
                                        'consulta_id' => $consulta->id,
                                        'campanha_id' => $id,
                                        'erro' => $resultado['message'] ?? 'Erro desconhecido',
                                    ]);
                                }
                            } else {
                                \Log::warning('Não foi possível gerar RUPE: valores não configurados', [
                                    'consulta_id' => $consulta->id,
                                    'campanha_id' => $id,
                                    'hospital_id' => $hospitalIdRupe,
                                    'tem_valor' => !empty($valorConsulta),
                                    'tem_codigo_imposto' => !empty($codigoImposto),
                                ]);
                            }
                        }
                    }
                } catch (\Exception $e) {
                    \Log::error('Erro ao gerar RUPE para consulta de campanha: ' . $e->getMessage(), [
                        'consulta_id' => $consulta->id,
                        'campanha_id' => $id,
                        'trace' => $e->getTraceAsString(),
                    ]);
                    // Não interromper o fluxo se houver erro ao gerar RUPE
                }
            }

            return response()->json([
                'message' => 'Consulta criada e adicionada à campanha com sucesso!',
                'data' => $consulta->load([
                    'paciente:id,nome,nif',
                    'medico:id,nome,especialidade',
                    'hospital:id,nome'
                ])
            ], 201);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao criar consulta: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Marcar consulta como atendida na campanha
     */
    public function marcarAtendidaNaCampanha(Request $request, $id, $consultaId)
    {
        try {
            $campanha = Campanha::findOrFail($id);
            $user = auth()->user();

            // Verificar permissão - permitir hospitais compartilhados também
            $temAcesso = false;
            if ($user->isAdminMaster()) {
                $temAcesso = true;
            } elseif ($user->hospital_id && $campanha->hospital_id === $user->hospital_id) {
                $temAcesso = true;
            } elseif ($user->hospital_id) {
                $compartilhamento = CampanhaCompartilhamento::where('campanha_id', $id)
                    ->where('hospital_id', $user->hospital_id)
                    ->first();
                if ($compartilhamento) {
                    $temAcesso = true;
                }
            }
            
            if (!$temAcesso) {
                return response()->json(['message' => 'Acesso negado'], 403);
            }

            // Atualizar pivot
            DB::table('campanha_consulta')
                ->where('campanha_id', $id)
                ->where('consulta_id', $consultaId)
                ->update([
                    'atendida_na_campanha' => true,
                    'updated_at' => now(),
                ]);

            return response()->json([
                'message' => 'Consulta marcada como atendida na campanha!'
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao marcar consulta: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Atualizar fase e status de uma consulta na campanha de cirurgia
     */
    public function atualizarFaseConsulta(Request $request, $id, $consultaId)
    {
        $validator = Validator::make($request->all(), [
            'fase' => 'required|in:avaliacao,exames_pre_operatorios,cirurgia',
            'status_avaliacao' => 'nullable|in:pendente,apto,nao_apto',
            'status_exames' => 'nullable|in:pendente,apto,nao_apto',
            'status_cirurgia' => 'nullable|in:pendente,agendada,em_andamento,concluida,cancelada',
            'status_pos_operatorio' => 'nullable|in:pendente,em_acompanhamento,alta_medica,complicacoes',
            'observacoes_avaliacao' => 'nullable|string',
            'observacoes_exames' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        try {
            $campanha = Campanha::findOrFail($id);
            $user = auth()->user();

            // Verificar se é campanha de cirurgia
            if ($campanha->tipo !== 'cirurgias') {
                return response()->json([
                    'message' => 'Este recurso é apenas para campanhas de cirurgia'
                ], 422);
            }

            // Verificar permissão
            $temAcesso = false;
            if ($user->isAdminMaster()) {
                $temAcesso = true;
            } elseif ($user->hospital_id && $campanha->hospital_id === $user->hospital_id) {
                $temAcesso = true;
            } elseif ($user->hospital_id) {
                $compartilhamento = CampanhaCompartilhamento::where('campanha_id', $id)
                    ->where('hospital_id', $user->hospital_id)
                    ->first();
                if ($compartilhamento) {
                    $temAcesso = true;
                }
            }
            
            if (!$temAcesso) {
                return response()->json(['message' => 'Acesso negado'], 403);
            }

            // Verificar se a consulta está vinculada à campanha
            $vinculo = DB::table('campanha_consulta')
                ->where('campanha_id', $id)
                ->where('consulta_id', $consultaId)
                ->first();

            if (!$vinculo) {
                return response()->json([
                    'message' => 'Consulta não está vinculada a esta campanha'
                ], 404);
            }

            // Validar progressão de fases
            $faseAtual = $vinculo->fase;
            $novaFase = $request->fase;
            
            // Regras de progressão:
            // 1. Só pode avançar se estiver APTO na fase anterior
            // 2. Não pode voltar para fase anterior se já avançou
            if ($novaFase === 'exames_pre_operatorios') {
                // Só pode ir para exames se estiver APTO na avaliação
                if ($request->status_avaliacao !== 'apto' && $faseAtual === 'avaliacao') {
                    return response()->json([
                        'message' => 'Paciente deve estar APTO na avaliação médica para avançar para exames pré-operatórios'
                    ], 422);
                }
            } elseif ($novaFase === 'cirurgia') {
                // Só pode ir para cirurgia se estiver APTO nos exames
                // Verifica o status atual no banco ou o que está sendo enviado no request
                $statusExames = $request->has('status_exames') ? $request->status_exames : $vinculo->status_exames;
                if ($statusExames !== 'apto' && $faseAtual === 'exames_pre_operatorios') {
                    return response()->json([
                        'message' => 'Paciente deve estar APTO nos exames pré-operatórios para avançar para cirurgia'
                    ], 422);
                }
                // Também verifica se estava APTO na avaliação (verifica o status atual no banco)
                $statusAvaliacao = $request->has('status_avaliacao') ? $request->status_avaliacao : $vinculo->status_avaliacao;
                if ($statusAvaliacao !== 'apto') {
                    return response()->json([
                        'message' => 'Paciente deve estar APTO na avaliação médica para avançar para cirurgia'
                    ], 422);
                }
            }

            // Preparar dados para atualização
            $updateData = [
                'fase' => $novaFase,
                'updated_at' => now(),
            ];

            // Atualizar status e observações conforme a fase
            if ($request->has('status_avaliacao')) {
                $updateData['status_avaliacao'] = $request->status_avaliacao;
            }
            if ($request->has('status_exames')) {
                $updateData['status_exames'] = $request->status_exames;
            }
            if ($request->has('status_cirurgia')) {
                $updateData['status_cirurgia'] = $request->status_cirurgia;
            }
            if ($request->has('status_pos_operatorio')) {
                $updateData['status_pos_operatorio'] = $request->status_pos_operatorio;
            }
            if ($request->has('observacoes_avaliacao')) {
                $updateData['observacoes_avaliacao'] = $request->observacoes_avaliacao;
            }
            if ($request->has('observacoes_exames')) {
                $updateData['observacoes_exames'] = $request->observacoes_exames;
            }

            // Atualizar pivot
            DB::table('campanha_consulta')
                ->where('campanha_id', $id)
                ->where('consulta_id', $consultaId)
                ->update($updateData);

            return response()->json([
                'message' => 'Fase e status atualizados com sucesso!',
                'data' => DB::table('campanha_consulta')
                    ->where('campanha_id', $id)
                    ->where('consulta_id', $consultaId)
                    ->first()
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao atualizar fase: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Atualizar contador de consultas atendidas (chamado quando uma consulta é marcada como realizada)
     */
    public function atualizarContador($campanhaId)
    {
        $campanha = Campanha::findOrFail($campanhaId);
        $totalAtendidas = $campanha->consultas()->where('status', 'realizada')->count();
        $campanha->update(['consultas_atendidas' => $totalAtendidas]);
        
        // Verificar se a meta foi atingida e atualizar status se necessário
        if ($campanha->meta_consultas && $totalAtendidas >= $campanha->meta_consultas && $campanha->status !== 'concluida') {
            // Opcional: atualizar status automaticamente quando meta é atingida
            // $campanha->update(['status' => 'concluida']);
        }
    }

    /**
     * Relatório de campanha
     */
    public function relatorio($id)
    {
        try {
            $user = auth()->user();
            $campanha = Campanha::with([
                'hospital:id,nome,tipo',
                'criador:id,name,email',
                'consultas' => function($query) {
                    $query->with([
                        'paciente:id,nome,nif,email,telefone',
                        'medico:id,nome,especialidade,crm',
                        'hospital:id,nome'
                    ])->orderBy('data_consulta', 'asc');
                }
            ])->findOrFail($id);

            // Verificar permissão - permitir hospitais compartilhados também
            $temAcesso = false;
            if ($user->isAdminMaster()) {
                $temAcesso = true;
            } elseif ($user->hospital_id && $campanha->hospital_id === $user->hospital_id) {
                $temAcesso = true;
            } elseif ($user->isMedico() && $user->medico_id) {
                // Médicos podem ver campanhas do hospital onde trabalham
                $medico = \App\Models\Medico::find($user->medico_id);
                if ($medico && $medico->hospital_id === $campanha->hospital_id) {
                    $temAcesso = true;
                } elseif ($medico && $medico->hospital_id) {
                    // Verificar se a campanha foi compartilhada com o hospital do médico
                    $compartilhamento = CampanhaCompartilhamento::where('campanha_id', $id)
                        ->where('hospital_id', $medico->hospital_id)
                        ->first();
                    if ($compartilhamento) {
                        $temAcesso = true;
                    }
                }
            } elseif ($user->hospital_id) {
                // Verificar se a campanha foi compartilhada com o hospital do usuário
                $compartilhamento = CampanhaCompartilhamento::where('campanha_id', $id)
                    ->where('hospital_id', $user->hospital_id)
                    ->first();
                if ($compartilhamento) {
                    $temAcesso = true;
                }
            }
            
            if (!$temAcesso) {
                return response()->json(['message' => 'Acesso negado'], 403);
            }

            // Calcular estatísticas
            $totalConsultas = $campanha->consultas()->count();
            $consultasAtendidas = $campanha->consultas()->where('status', 'realizada')->count();
            $consultasPendentes = $campanha->consultas()->whereIn('status', ['agendada', 'confirmada'])->count();
            $consultasCanceladas = $campanha->consultas()->where('status', 'cancelada')->count();
            
            // Tempo médio de espera
            $consultasComData = $campanha->consultas()
                ->whereNotNull('data_consulta')
                ->where('status', 'realizada')
                ->get();
            
            $tempoMedioEspera = 0;
            if ($consultasComData->count() > 0) {
                $somaDias = 0;
                foreach ($consultasComData as $consulta) {
                    $dataCriacao = Carbon::parse($consulta->created_at);
                    $dataConsulta = Carbon::parse($consulta->data_consulta);
                    $somaDias += $dataCriacao->diffInDays($dataConsulta);
                }
                $tempoMedioEspera = round($somaDias / $consultasComData->count(), 1);
            }

            // Taxa de sucesso
            $taxaSucesso = $totalConsultas > 0 
                ? round(($consultasAtendidas / $totalConsultas) * 100, 2) 
                : 0;

            // Progresso em relação à meta
            $progressoMeta = $campanha->meta_consultas && $campanha->meta_consultas > 0
                ? round(($consultasAtendidas / $campanha->meta_consultas) * 100, 2)
                : null;

            // Estatísticas por província de residência
            $inscricoesPorProvincia = [];
            if (Schema::hasTable('provincias') && Schema::hasColumn('campanha_consulta', 'provincia_residencia')) {
                $inscricoesPorProvincia = DB::table('campanha_consulta')
                    ->leftJoin('provincias', 'campanha_consulta.provincia_residencia', '=', 'provincias.codigo')
                    ->where('campanha_consulta.campanha_id', $id)
                    ->whereNotNull('campanha_consulta.provincia_residencia')
                    ->select(
                        'provincias.codigo',
                        'provincias.nome',
                        DB::raw('COUNT(*) as total')
                    )
                    ->groupBy('provincias.codigo', 'provincias.nome')
                    ->orderBy('total', 'desc')
                    ->get()
                    ->map(function($item) {
                        return [
                            'codigo' => $item->codigo,
                            'nome' => $item->nome ?? 'Não informado',
                            'total' => $item->total,
                        ];
                    });
            }

            return response()->json([
                'campanha' => [
                    'id' => $campanha->id,
                    'nome' => $campanha->nome,
                    'descricao' => $campanha->descricao,
                    'especialidade' => $campanha->especialidade,
                    'data_inicio' => $campanha->data_inicio,
                    'data_fim' => $campanha->data_fim,
                    'status' => $campanha->status,
                    'meta_consultas' => $campanha->meta_consultas,
                    'hospital' => $campanha->hospital,
                    'criador' => $campanha->criador,
                ],
                'estatisticas' => [
                    'total_consultas' => $totalConsultas,
                    'consultas_atendidas' => $consultasAtendidas,
                    'consultas_pendentes' => $consultasPendentes,
                    'consultas_canceladas' => $consultasCanceladas,
                    'tempo_medio_espera_dias' => $tempoMedioEspera,
                    'taxa_sucesso' => $taxaSucesso,
                    'progresso_meta' => $progressoMeta,
                    'inscricoes_por_provincia' => $inscricoesPorProvincia,
                ],
                'consultas' => $campanha->consultas,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao gerar relatório: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Anexar documento à campanha
     */
    public function anexarDocumento(Request $request, $id)
    {
        $validator = Validator::make($request->all(), [
            'arquivo' => 'required|file|max:10240', // Máximo 10MB
            'nome' => 'nullable|string|max:255',
            'descricao' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        try {
            $campanha = Campanha::findOrFail($id);
            $user = auth()->user();

            // Verificar permissão - apenas hospital criador ou admin_master pode anexar documentos
            // Hospitais compartilhados têm apenas permissão de visualização
            $temAcesso = false;
            if ($user->isAdminMaster()) {
                $temAcesso = true;
            } elseif ($user->hospital_id && $campanha->hospital_id === $user->hospital_id) {
                // Apenas o hospital criador da campanha pode anexar documentos
                $temAcesso = true;
            }
            
            if (!$temAcesso) {
                return response()->json([
                    'message' => 'Acesso negado. Apenas o hospital criador da campanha ou administrador master pode anexar documentos.'
                ], 403);
            }

            $arquivo = $request->file('arquivo');
            $nomeArquivo = $request->nome ?: $arquivo->getClientOriginalName();
            $caminho = $arquivo->store('campanhas/documentos', 'public');
            $tipo = $arquivo->getClientMimeType();
            $tamanho = $arquivo->getSize();

            $documento = CampanhaDocumento::create([
                'campanha_id' => $id,
                'nome' => $nomeArquivo,
                'arquivo' => $caminho,
                'tipo' => $tipo,
                'tamanho' => $tamanho,
                'descricao' => $request->descricao,
                'anexado_por' => $user->id,
            ]);

            return response()->json([
                'message' => 'Documento anexado com sucesso!',
                'data' => $documento->load('anexadoPor:id,name')
            ], 201);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao anexar documento: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Listar documentos da campanha
     */
    public function listarDocumentos($id)
    {
        try {
            $campanha = Campanha::findOrFail($id);
            $user = auth()->user();

            // Verificar permissão - permitir hospitais compartilhados também
            $temAcesso = false;
            if ($user->isAdminMaster()) {
                $temAcesso = true;
            } elseif ($user->hospital_id && $campanha->hospital_id === $user->hospital_id) {
                $temAcesso = true;
            } elseif ($user->hospital_id) {
                // Verificar se a campanha foi compartilhada com o hospital do usuário
                $compartilhamento = CampanhaCompartilhamento::where('campanha_id', $id)
                    ->where('hospital_id', $user->hospital_id)
                    ->first();
                if ($compartilhamento) {
                    $temAcesso = true;
                }
            }
            
            if (!$temAcesso) {
                return response()->json(['message' => 'Acesso negado'], 403);
            }

            $documentos = $campanha->documentos()->with('anexadoPor:id,name')->get();

            return response()->json(['data' => $documentos]);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao listar documentos: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Baixar documento
     */
    public function baixarDocumento($id, $documentoId)
    {
        try {
            $campanha = Campanha::findOrFail($id);
            $documento = CampanhaDocumento::findOrFail($documentoId);
            $user = auth()->user();

            // Verificar se o documento pertence à campanha
            if ($documento->campanha_id !== $campanha->id) {
                return response()->json(['message' => 'Documento não encontrado'], 404);
            }

            // Verificar permissão - permitir hospitais compartilhados também
            $temAcesso = false;
            if ($user->isAdminMaster()) {
                $temAcesso = true;
            } elseif ($user->hospital_id && $campanha->hospital_id === $user->hospital_id) {
                $temAcesso = true;
            } elseif ($user->hospital_id) {
                // Verificar se a campanha foi compartilhada com o hospital do usuário
                $compartilhamento = CampanhaCompartilhamento::where('campanha_id', $id)
                    ->where('hospital_id', $user->hospital_id)
                    ->first();
                if ($compartilhamento) {
                    $temAcesso = true;
                }
            }
            
            if (!$temAcesso) {
                return response()->json(['message' => 'Acesso negado'], 403);
            }

            if (!Storage::disk('public')->exists($documento->arquivo)) {
                return response()->json(['message' => 'Arquivo não encontrado'], 404);
            }

            return Storage::disk('public')->download($documento->arquivo, $documento->nome);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao baixar documento: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Excluir documento
     */
    public function excluirDocumento($id, $documentoId)
    {
        try {
            $campanha = Campanha::findOrFail($id);
            $documento = CampanhaDocumento::findOrFail($documentoId);
            $user = auth()->user();

            // Verificar se o documento pertence à campanha
            if ($documento->campanha_id !== $campanha->id) {
                return response()->json(['message' => 'Documento não encontrado'], 404);
            }

            // Verificar permissão - apenas hospital criador ou admin_master pode excluir documentos
            // Hospitais compartilhados têm apenas permissão de visualização
            $temAcesso = false;
            if ($user->isAdminMaster()) {
                $temAcesso = true;
            } elseif ($user->hospital_id && $campanha->hospital_id === $user->hospital_id) {
                // Apenas o hospital criador da campanha pode excluir documentos
                $temAcesso = true;
            }
            
            if (!$temAcesso) {
                return response()->json([
                    'message' => 'Acesso negado. Apenas o hospital criador da campanha ou administrador master pode excluir documentos.'
                ], 403);
            }

            // Deletar arquivo do storage
            if (Storage::disk('public')->exists($documento->arquivo)) {
                Storage::disk('public')->delete($documento->arquivo);
            }

            $documento->delete();

            return response()->json(['message' => 'Documento excluído com sucesso!']);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao excluir documento: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Compartilhar campanha com hospitais
     */
    public function compartilhar(Request $request, $id)
    {
        $validator = Validator::make($request->all(), [
            'hospitais' => 'required|array|min:1',
            'hospitais.*.hospital_id' => 'required|exists:hospitais,id',
            'hospitais.*.permissao' => 'required|in:visual,editar',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        try {
            $campanha = Campanha::findOrFail($id);
            $user = auth()->user();

            // Apenas admin_master ou criador da campanha pode compartilhar
            if (!$user->isAdminMaster() && $campanha->created_by !== $user->id) {
                return response()->json(['message' => 'Acesso negado'], 403);
            }

            $compartilhamentos = [];
            foreach ($request->hospitais as $hospitalData) {
                // Não permitir compartilhar com o próprio hospital da campanha
                if ($hospitalData['hospital_id'] == $campanha->hospital_id) {
                    continue;
                }

                // Verificar se já existe compartilhamento
                $existe = CampanhaCompartilhamento::where('campanha_id', $id)
                    ->where('hospital_id', $hospitalData['hospital_id'])
                    ->exists();

                if (!$existe) {
                    $compartilhamentos[] = [
                        'campanha_id' => $id,
                        'hospital_id' => $hospitalData['hospital_id'],
                        'permissao' => $hospitalData['permissao'],
                        'compartilhado_por' => $user->id,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ];
                } else {
                    // Atualizar permissão se já existe
                    CampanhaCompartilhamento::where('campanha_id', $id)
                        ->where('hospital_id', $hospitalData['hospital_id'])
                        ->update([
                            'permissao' => $hospitalData['permissao'],
                            'updated_at' => now(),
                        ]);
                }
            }

            if (!empty($compartilhamentos)) {
                CampanhaCompartilhamento::insert($compartilhamentos);
            }

            return response()->json([
                'message' => 'Campanha compartilhada com sucesso!',
                'data' => $campanha->compartilhamentos()->with('hospital:id,nome')->get()
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao compartilhar campanha: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Listar hospitais com os quais a campanha foi compartilhada
     */
    public function listarCompartilhamentos($id)
    {
        try {
            $campanha = Campanha::findOrFail($id);
            $user = auth()->user();

            // Verificar se usuário está autenticado
            if (!$user) {
                return response()->json(['message' => 'Não autenticado'], 401);
            }

            // Verificar permissão - permitir hospitais compartilhados também
            $temAcesso = false;
            if ($user->isAdminMaster()) {
                $temAcesso = true;
            } elseif ($campanha->created_by === $user->id) {
                $temAcesso = true;
            } elseif ($user->hospital_id && $campanha->hospital_id === $user->hospital_id) {
                // Hospital que criou a campanha tem acesso
                $temAcesso = true;
            } elseif ($user->hospital_id) {
                // Verificar se a campanha foi compartilhada com o hospital do usuário
                $compartilhamento = CampanhaCompartilhamento::where('campanha_id', $id)
                    ->where('hospital_id', $user->hospital_id)
                    ->first();
                if ($compartilhamento) {
                    $temAcesso = true;
                }
            }

            if (!$temAcesso) {
                return response()->json(['message' => 'Acesso negado'], 403);
            }

            $compartilhamentos = $campanha->compartilhamentos()
                ->with(['hospital:id,nome,tipo', 'compartilhadoPor:id,name'])
                ->get();

            return response()->json(['data' => $compartilhamentos]);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao listar compartilhamentos: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Remover compartilhamento com um hospital
     */
    public function removerCompartilhamento($id, $hospitalId)
    {
        try {
            $campanha = Campanha::findOrFail($id);
            $user = auth()->user();

            // Apenas admin_master ou criador da campanha pode remover compartilhamento
            if (!$user->isAdminMaster() && $campanha->created_by !== $user->id) {
                return response()->json(['message' => 'Acesso negado'], 403);
            }

            CampanhaCompartilhamento::where('campanha_id', $id)
                ->where('hospital_id', $hospitalId)
                ->delete();

            return response()->json(['message' => 'Compartilhamento removido com sucesso!']);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao remover compartilhamento: ' . $e->getMessage()
            ], 500);
        }
    }

}

