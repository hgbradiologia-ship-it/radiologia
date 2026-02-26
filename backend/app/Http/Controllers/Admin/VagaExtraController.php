<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\VagaExtra;
use App\Models\Hospital;
use App\Models\Medico;
use App\Models\Especialidade;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class VagaExtraController extends Controller
{
    /**
     * Listar todas as vagas extras
     */
    public function index(Request $request)
    {
        try {
            $user = auth()->user();
            
            // Começar com query simples
            $query = VagaExtra::query();

            // Filtrar por hospital se não for admin_master
            if ($user && !$user->isAdminMaster() && $user->hospital_id) {
                $query->where('hospital_id', $user->hospital_id);
            }

            // Filtros opcionais
            if ($request->has('hospital_id') && $request->hospital_id) {
                $query->where('hospital_id', $request->hospital_id);
            }

            if ($request->has('especialidade') && $request->especialidade) {
                $query->where('especialidade', $request->especialidade);
            }

            if ($request->has('medico_id') && $request->medico_id) {
                $query->where('medico_id', $request->medico_id);
            }

            // Filtro de data: se não especificar data_inicio, filtrar apenas datas futuras (hoje ou depois)
            $hoje = Carbon::today()->toDateString();
            
            if ($request->filled('data_inicio')) {
                $query->whereDate('data', '>=', $request->data_inicio);
            } else {
                // Por padrão, mostrar apenas vagas de hoje em diante (não mostrar datas passadas)
                $query->whereDate('data', '>=', $hoje);
            }

            if ($request->filled('data_fim')) {
                $query->whereDate('data', '<=', $request->data_fim);
            }

            // Ordenar
            $query->orderBy('data', 'asc')
                ->orderBy('created_at', 'desc');

            // Paginar
            $perPage = $request->get('per_page', 15);
            $vagas = $query->paginate($perPage);

            // Carregar relacionamentos após paginar (mais eficiente)
            try {
                $vagas->load([
                    'hospital:id,nome',
                    'medico:id,nome,especialidade,crm',
                    'criadoPor:id,name'
                ]);
            } catch (\Exception $e) {
                \Log::warning('Erro ao carregar relacionamentos: ' . $e->getMessage());
                // Tentar carregar sem criadoPor se houver erro
                try {
                    $vagas->load([
                        'hospital:id,nome',
                        'medico:id,nome,especialidade,crm'
                    ]);
                } catch (\Exception $e2) {
                    \Log::error('Erro ao carregar relacionamentos básicos: ' . $e2->getMessage());
                }
            }

            return response()->json($vagas);
        } catch (\Exception $e) {
            \Log::error('Erro ao listar vagas extras: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
                'request' => $request->all()
            ]);
            return response()->json([
                'message' => 'Erro ao listar vagas extras.',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor.',
                'debug' => config('app.debug') ? [
                    'file' => $e->getFile(),
                    'line' => $e->getLine(),
                ] : null
            ], 500);
        }
    }

    /**
     * Criar nova vaga extra
     */
    public function store(Request $request)
    {
        $user = auth()->user();

        $validator = Validator::make($request->all(), [
            'hospital_id' => 'nullable|exists:hospitais,id',
            'especialidade' => 'nullable|string|max:255',
            'medico_id' => 'nullable|exists:medicos,id',
            'data' => 'required|date|after_or_equal:today',
            'quantidade' => 'required|integer|min:1|max:1000',
            'observacoes' => 'nullable|string|max:1000',
        ], [
            'data.after_or_equal' => 'A data deve ser hoje ou uma data futura.',
            'quantidade.min' => 'A quantidade deve ser no mínimo 1.',
            'quantidade.max' => 'A quantidade não pode exceder 1000 vagas.',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        // Validar que ou especialidade OU medico_id foi fornecido (não ambos)
        if (empty($request->especialidade) && empty($request->medico_id)) {
            return response()->json([
                'errors' => [
                    'especialidade' => ['É necessário fornecer uma especialidade OU um médico.'],
                    'medico_id' => ['É necessário fornecer uma especialidade OU um médico.'],
                ]
            ], 422);
        }

        if (!empty($request->especialidade) && !empty($request->medico_id)) {
            return response()->json([
                'errors' => [
                    'especialidade' => ['Forneça apenas especialidade OU médico, não ambos.'],
                    'medico_id' => ['Forneça apenas especialidade OU médico, não ambos.'],
                ]
            ], 422);
        }

        // Se médico fornecido, validar que existe
        if ($request->medico_id) {
            try {
                $medico = Medico::find($request->medico_id);
                if (!$medico) {
                    return response()->json(['errors' => ['medico_id' => ['Médico não encontrado.']]], 422);
                }

                // Se não forneceu hospital_id, usar o hospital do médico (apenas para admin_master)
                // Para admin normal, sempre usar hospital do usuário
                if (!$request->hospital_id && $medico->hospital_id && $user->isAdminMaster()) {
                    $request->merge(['hospital_id' => $medico->hospital_id]);
                }
            } catch (\Exception $e) {
                \Log::error('Erro ao buscar médico: ' . $e->getMessage());
                return response()->json(['errors' => ['medico_id' => ['Erro ao validar médico.']]], 422);
            }
        }

        // Para admin normal (não admin_master), forçar uso do hospital do usuário
        if ($user && !$user->isAdminMaster() && $user->hospital_id) {
            // Validar que não está tentando adicionar para outro hospital
            if ($request->hospital_id && $request->hospital_id != $user->hospital_id) {
                return response()->json([
                    'errors' => [
                        'hospital_id' => ['Você só pode adicionar vagas extras para o seu próprio hospital.']
                    ]
                ], 403);
            }
            // Sempre usar o hospital do usuário (ignorar hospital_id enviado)
            $request->merge(['hospital_id' => $user->hospital_id]);
        }

        // Verificar se já existe vaga extra para a mesma combinação
        try {
            $dataFormatada = Carbon::parse($request->data)->format('Y-m-d');
        } catch (\Exception $e) {
            return response()->json([
                'errors' => [
                    'data' => ['Data inválida: ' . $e->getMessage()]
                ]
            ], 422);
        }
        
        try {
            $query = VagaExtra::whereDate('data', $dataFormatada);
            
            // Filtro por hospital: buscar apenas vagas do mesmo hospital (não incluir globais para evitar conflitos)
            if ($request->hospital_id) {
                $query->where('hospital_id', $request->hospital_id);
            } else {
                // Se não especificou hospital, buscar apenas vagas globais
                $query->whereNull('hospital_id');
            }

            // Filtro por especialidade OU médico
            if (!empty($request->especialidade)) {
                $query->where('especialidade', $request->especialidade)
                    ->whereNull('medico_id');
            } else if (!empty($request->medico_id)) {
                $query->where('medico_id', $request->medico_id)
                    ->whereNull('especialidade');
            } else {
                // Validação de segurança: não deveria chegar aqui devido à validação anterior
                return response()->json([
                    'errors' => [
                        'especialidade' => ['É necessário fornecer uma especialidade OU um médico.'],
                        'medico_id' => ['É necessário fornecer uma especialidade OU um médico.'],
                    ]
                ], 422);
            }

            $vagaExistente = $query->first();
        } catch (\Exception $e) {
            \Log::error('Erro ao buscar vaga existente: ' . $e->getMessage(), [
                'data' => $dataFormatada,
                'hospital_id' => $request->hospital_id,
                'especialidade' => $request->especialidade ?? null,
                'medico_id' => $request->medico_id ?? null,
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'message' => 'Erro ao verificar vagas existentes.',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor.',
            ], 500);
        }

        DB::beginTransaction();
        try {
            if ($vagaExistente) {
                // Atualizar quantidade existente
                $vagaExistente->quantidade += $request->quantidade;
                $vagaExistente->observacoes = ($vagaExistente->observacoes ? $vagaExistente->observacoes . "\n" : '') . 
                    "[Adicionado em " . Carbon::now()->format('d/m/Y H:i') . "]: " . ($request->observacoes ?? 'Adição de vagas');
                $vagaExistente->criado_por = $user->id ?? null;
                $vagaExistente->save();
                $vagaExtra = $vagaExistente;
            } else {
                // Criar nova vaga extra
                // Garantir formato correto da data usando Carbon
                $dataParaSalvar = Carbon::parse($request->data)->format('Y-m-d');
                
                // Preparar dados para criação (tratar strings vazias como null)
                $dadosParaCriar = [
                    'data' => $dataParaSalvar,
                    'quantidade' => (int) $request->quantidade,
                    'criado_por' => $user->id ?? null,
                ];
                
                // Adicionar hospital_id (null se vazio ou não fornecido)
                if (!empty($request->hospital_id)) {
                    $dadosParaCriar['hospital_id'] = (int) $request->hospital_id;
                } else {
                    $dadosParaCriar['hospital_id'] = null;
                }
                
                // Adicionar especialidade OU medico_id (mas nunca ambos)
                if (!empty($request->especialidade)) {
                    $dadosParaCriar['especialidade'] = $request->especialidade;
                    $dadosParaCriar['medico_id'] = null;
                } else if (!empty($request->medico_id)) {
                    $dadosParaCriar['medico_id'] = (int) $request->medico_id;
                    $dadosParaCriar['especialidade'] = null;
                }
                
                // Adicionar observações (opcional)
                if (!empty($request->observacoes)) {
                    $dadosParaCriar['observacoes'] = $request->observacoes;
                } else {
                    $dadosParaCriar['observacoes'] = null;
                }
                
                $vagaExtra = VagaExtra::create($dadosParaCriar);
            }

            DB::commit();

            return response()->json([
                'message' => 'Vaga(s) extra(s) adicionada(s) com sucesso.',
                'data' => $vagaExtra->load(['hospital:id,nome', 'medico:id,nome,especialidade,crm', 'criadoPor:id,name']),
            ], 201);

        } catch (\Exception $e) {
            DB::rollBack();
            \Log::error('Erro ao criar vaga extra: ' . $e->getMessage(), [
                'request_data' => $request->all(),
                'user_id' => $user->id ?? null,
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json([
                'message' => 'Erro ao criar vaga extra.',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor.',
                'debug' => config('app.debug') ? [
                    'file' => $e->getFile(),
                    'line' => $e->getLine(),
                    'message' => $e->getMessage(),
                ] : null,
            ], 500);
        }
    }

    /**
     * Exibir vaga extra específica
     */
    public function show($id)
    {
        $vagaExtra = VagaExtra::with(['hospital:id,nome', 'medico:id,nome,especialidade,crm', 'criadoPor:id,name'])->find($id);

        if (!$vagaExtra) {
            return response()->json(['message' => 'Vaga extra não encontrada.'], 404);
        }

        // Verificar permissões
        $user = auth()->user();
        if (!$user->isAdminMaster() && $user->hospital_id && $vagaExtra->hospital_id !== $user->hospital_id) {
            return response()->json(['message' => 'Você não tem permissão para visualizar esta vaga extra.'], 403);
        }

        return response()->json(['data' => $vagaExtra]);
    }

    /**
     * Atualizar vaga extra
     */
    public function update(Request $request, $id)
    {
        $user = auth()->user();
        $vagaExtra = VagaExtra::find($id);

        if (!$vagaExtra) {
            return response()->json(['message' => 'Vaga extra não encontrada.'], 404);
        }

        // Verificar permissões: admin normal só pode atualizar vagas do seu hospital
        if (!$user->isAdminMaster() && $user->hospital_id && $vagaExtra->hospital_id !== $user->hospital_id) {
            return response()->json(['message' => 'Você só pode atualizar vagas extras do seu próprio hospital.'], 403);
        }

        // Validar que admin normal não pode alterar hospital_id
        if (!$user->isAdminMaster() && $request->has('hospital_id') && $request->hospital_id != $user->hospital_id) {
            return response()->json([
                'errors' => [
                    'hospital_id' => ['Você não pode alterar o hospital desta vaga extra.']
                ]
            ], 403);
        }

        $validator = Validator::make($request->all(), [
            'quantidade' => 'sometimes|required|integer|min:1|max:1000',
            'observacoes' => 'nullable|string|max:1000',
            'data' => 'sometimes|required|date|after_or_equal:today',
            'hospital_id' => 'nullable|exists:hospitais,id', // Apenas admin_master pode alterar
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        DB::beginTransaction();
        try {
            if ($request->has('quantidade')) {
                $vagaExtra->quantidade = $request->quantidade;
            }

            if ($request->has('observacoes')) {
                $vagaExtra->observacoes = $request->observacoes;
            }

            if ($request->has('data')) {
                $vagaExtra->data = $request->data;
            }

            // Apenas admin_master pode alterar hospital_id
            if ($request->has('hospital_id') && $user->isAdminMaster()) {
                $vagaExtra->hospital_id = $request->hospital_id ?: null;
            }
            // Admin normal: hospital_id permanece inalterado (sempre o hospital do usuário)

            $vagaExtra->save();

            DB::commit();

            return response()->json([
                'message' => 'Vaga extra atualizada com sucesso.',
                'data' => $vagaExtra->load(['hospital:id,nome', 'medico:id,nome,especialidade,crm', 'criadoPor:id,name']),
            ]);

        } catch (\Exception $e) {
            DB::rollBack();
            \Log::error('Erro ao atualizar vaga extra: ' . $e->getMessage(), [
                'vaga_extra_id' => $id,
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json([
                'message' => 'Erro ao atualizar vaga extra.',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor.',
            ], 500);
        }
    }

    /**
     * Remover vaga extra
     */
    public function destroy($id)
    {
        $user = auth()->user();
        $vagaExtra = VagaExtra::find($id);

        if (!$vagaExtra) {
            return response()->json(['message' => 'Vaga extra não encontrada.'], 404);
        }

        // Verificar permissões: admin normal só pode remover vagas do seu hospital
        if (!$user->isAdminMaster() && $user->hospital_id && $vagaExtra->hospital_id !== $user->hospital_id) {
            return response()->json(['message' => 'Você só pode remover vagas extras do seu próprio hospital.'], 403);
        }

        DB::beginTransaction();
        try {
            $vagaExtra->delete();

            DB::commit();

            return response()->json([
                'message' => 'Vaga extra removida com sucesso.',
            ]);

        } catch (\Exception $e) {
            DB::rollBack();
            \Log::error('Erro ao remover vaga extra: ' . $e->getMessage(), [
                'vaga_extra_id' => $id,
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json([
                'message' => 'Erro ao remover vaga extra.',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor.',
            ], 500);
        }
    }

    /**
     * Limpar todas as vagas extras (temporário para debug)
     */
    public function limparTodos()
    {
        try {
            $user = auth()->user();
            
            // Apenas admin_master pode limpar todos os dados
            if (!$user || !$user->isAdminMaster()) {
                return response()->json(['message' => 'Apenas admin_master pode limpar os dados.'], 403);
            }

            DB::table('vagas_extras')->truncate();

            return response()->json([
                'message' => 'Todas as vagas extras foram removidas com sucesso.',
            ]);
        } catch (\Exception $e) {
            \Log::error('Erro ao limpar vagas extras: ' . $e->getMessage());
            return response()->json([
                'message' => 'Erro ao limpar vagas extras.',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor.',
            ], 500);
        }
    }
}

