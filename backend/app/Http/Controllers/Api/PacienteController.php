<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StorePacienteRequest;
use App\Http\Requests\UpdatePacienteRequest;
use App\Models\Paciente;
use App\Services\PacienteService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class PacienteController extends Controller
{
    protected $pacienteService;

    public function __construct(PacienteService $pacienteService)
    {
        $this->pacienteService = $pacienteService;
    }
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        $query = Paciente::withCount('consultas');

        // Todos os perfis podem ver todos os pacientes (sem filtro por hospital)

        if ($request->has('search')) {
            $search = $request->search;
            $query->where(function($q) use ($search) {
                $q->where('nome', 'like', "%{$search}%")
                  ->orWhere('nif', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if ($request->has('cidade')) {
            $query->where('cidade', $request->cidade);
        }

        if ($request->has('estado')) {
            $query->where('estado', $request->estado);
        }

        // Filtro por status (ativo/inativo)
        if ($request->has('ativo')) {
            $ativo = filter_var($request->ativo, FILTER_VALIDATE_BOOLEAN);
            $query->where('ativo', $ativo);
        }

        // Filtro por idade/faixa etária
        if ($request->has('idade_min') || $request->has('idade_max')) {
            $idadeMin = $request->get('idade_min');
            $idadeMax = $request->get('idade_max');
            
            if ($idadeMin !== null || $idadeMax !== null) {
                $query->where(function($q) use ($idadeMin, $idadeMax) {
                    if ($idadeMin !== null) {
                        // Data máxima de nascimento (mais antiga) para idade mínima
                        $dataMaxNascimento = now()->subYears($idadeMin)->format('Y-m-d');
                        $q->where('data_nascimento', '<=', $dataMaxNascimento);
                    }
                    if ($idadeMax !== null) {
                        // Data mínima de nascimento (mais recente) para idade máxima
                        $dataMinNascimento = now()->subYears($idadeMax + 1)->addDay()->format('Y-m-d');
                        $q->where('data_nascimento', '>=', $dataMinNascimento);
                    }
                });
            }
        }

        // Ordenação
        $sortField = $request->get('sort_field', 'nome');
        $sortDirection = $request->get('sort_direction', 'asc');
        
        // Validar campo de ordenação para evitar SQL injection
        $allowedFields = ['nome', 'nif', 'email', 'data_nascimento', 'created_at'];
        if (!in_array($sortField, $allowedFields)) {
            $sortField = 'nome';
        }
        
        if (!in_array($sortDirection, ['asc', 'desc'])) {
            $sortDirection = 'asc';
        }

        // Paginação
        $perPage = $request->get('per_page', 15);
        // Limitar per_page máximo para evitar problemas de memória
        if ($perPage > 100) {
            $perPage = 100;
        }

        try {
            $pacientes = $query->orderBy($sortField, $sortDirection)->paginate($perPage);
            
            // Garantir que items() retorna um array
            $items = $pacientes->items();
            if (!is_array($items)) {
                $items = $items->toArray();
            }
            
            // Retornar estrutura de paginação compatível com frontend existente
            return response()->json([
                'data' => $items,
                'current_page' => $pacientes->currentPage(),
                'last_page' => $pacientes->lastPage(),
                'per_page' => $pacientes->perPage(),
                'total' => $pacientes->total(),
                'from' => $pacientes->firstItem(),
                'to' => $pacientes->lastItem(),
            ], 200, [], JSON_UNESCAPED_UNICODE);
        } catch (\Exception $e) {
            Log::error('Erro ao listar pacientes', [
                'error' => $e->getMessage(),
                'request' => $request->all(),
                'trace' => $e->getTraceAsString(),
            ]);
            
            // Retornar estrutura compatível com frontend mesmo em caso de erro
            return response()->json([
                'data' => [],
                'current_page' => 1,
                'last_page' => 1,
                'per_page' => 15,
                'total' => 0,
                'from' => null,
                'to' => null,
                'error' => config('app.debug') ? $e->getMessage() : 'Erro ao listar pacientes',
            ], 500, [], JSON_UNESCAPED_UNICODE);
        }
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(StorePacienteRequest $request)
    {
        try {
            $paciente = $this->pacienteService->criarPaciente($request->validated());
            return $this->successResponse($paciente, 'Paciente criado com sucesso', 201);
        } catch (\Exception $e) {
            Log::error('Erro ao criar paciente', [
                'error' => $e->getMessage(),
                'data' => $request->all(),
            ]);
            return $this->errorResponse($e->getMessage(), 422);
        }
    }

    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        try {
            $user = auth()->user();
            $query = Paciente::with([
                'consultas' => function($query) use ($user) {
                    $query->with([
                        'medico', 
                        'sala', 
                        'hospital',
                        // IMPORTANTE: Filtrar exames por consulta_id para garantir isolamento
                        'solicitacoesExames' => function($examesQuery) {
                            // O relacionamento hasMany já filtra por consulta_id automaticamente
                            // Mas vamos garantir que apenas exames com consulta_id não nulo sejam carregados
                            $examesQuery->whereNotNull('consulta_id')
                                        ->with('exame');
                        }
                    ])->orderBy('data_consulta', 'desc');
                    
                    // IMPORTANTE: No histórico do paciente, mostrar TODAS as consultas
                    // de TODOS os hospitais e médicos (não filtrar por hospital_id ou medico_id)
                    // Removidos todos os filtros para permitir histórico completo
                },
                'atendimentos' => function($query) use ($user) {
                    $query->with([
                        'medico', 
                        'enfermeiro', 
                        'hospital', 
                        // IMPORTANTE: Filtrar exames por atendimento_id para garantir isolamento
                        'solicitacoesExames' => function($examesQuery) {
                            // O relacionamento hasMany já filtra por atendimento_id automaticamente
                            // Mas vamos garantir que apenas exames com atendimento_id não nulo sejam carregados
                            $examesQuery->whereNotNull('atendimento_id')
                                        ->with('exame');
                        }
                    ])->orderBy('data_atendimento', 'desc');
                    
                    // IMPORTANTE: No histórico do paciente, mostrar TODOS os atendimentos e banco de urgência
                    // de TODOS os hospitais (não filtrar por hospital_id)
                    // Removido filtro: $query->where('hospital_id', $user->hospital_id);
                }
            ]);
            
            $paciente = $query->findOrFail($id);
            return $this->successResponse($paciente, 'Paciente recuperado com sucesso');
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            return $this->notFoundResponse('Paciente não encontrado');
        } catch (\Exception $e) {
            Log::error('Erro ao buscar paciente', [
                'paciente_id' => $id,
                'error' => $e->getMessage(),
            ]);
            return $this->serverErrorResponse('Erro ao buscar paciente', $e);
        }
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(UpdatePacienteRequest $request, string $id)
    {
        try {
            $user = auth()->user();
            $paciente = Paciente::findOrFail($id);
            
            // Verificar permissão: apenas admin_master pode atualizar dados básicos
            $camposBasicos = $request->only([
                'nome', 'nif', 'email', 'telefone', 'data_nascimento',
                'endereco', 'cidade', 'estado', 'ativo'
            ]);
            
            // Filtrar campos básicos não vazios
            $camposBasicos = array_filter($camposBasicos, function($value) {
                return $value !== null && $value !== '';
            });
            
            if (!empty($camposBasicos)) {
                if (!$user || !$user->isAdminMaster()) {
                    return $this->unauthorizedResponse('Apenas administrador master pode atualizar dados básicos do paciente.');
                }
                $paciente = $this->pacienteService->atualizarPaciente($paciente, $camposBasicos);
            }
            
            // Atualizar campos históricos médicos (qualquer usuário autenticado pode atualizar)
            $camposHistoricos = $request->only([
                'historia_patologica_pregressa', 'historia_familiar', 'historia_social',
                'alergias', 'medicacoes_uso_continuo', 'cirurgias_anteriores',
                'doencas_cronicas', 'menarca', 'gestacoes', 'partos', 'abortos',
                'historia_gestacional', 'fatores_risco_cardiovascular', 'exposicao_solar',
                'historia_psiquiatrica', 'uso_substancias', 'historia_tabagismo',
                'exposicao_ocupacional', 'historia_alimentar', 'historia_renal'
            ]);
            
            // Filtrar campos históricos não vazios
            $camposHistoricos = array_filter($camposHistoricos, function($value) {
                return $value !== null && $value !== '';
            });
            
            if (!empty($camposHistoricos)) {
                $paciente->update($camposHistoricos);
            }

            return $this->successResponse($paciente->fresh(), 'Paciente atualizado com sucesso');
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            return $this->notFoundResponse('Paciente não encontrado');
        } catch (\Exception $e) {
            Log::error('Erro ao atualizar paciente', [
                'paciente_id' => $id,
                'error' => $e->getMessage(),
                'data' => $request->all(),
            ]);
            return $this->errorResponse($e->getMessage(), 422);
        }
    }

    /**
     * Remove the specified resource from storage.
     * Apenas admin_master pode deletar pacientes.
     */
    public function destroy(string $id)
    {
        try {
            $user = auth()->user();
            
            // Verificar se o usuário é admin_master
            if (!$user || !$user->isAdminMaster()) {
                return $this->unauthorizedResponse('Apenas administrador master pode deletar pacientes.');
            }
            
            $paciente = Paciente::findOrFail($id);
            
            // Verificar se o paciente tem registros associados (consultas, exames, atendimentos)
            if ($this->pacienteService->pacienteTemRegistros($paciente)) {
                return $this->errorResponse(
                    'Não é possível remover este paciente pois ele possui consultas, exames ou atendimentos associados.',
                    422
                );
            }
            
            $this->pacienteService->deletarPaciente($paciente);

            return $this->successResponse(null, 'Paciente removido com sucesso');
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            return $this->notFoundResponse('Paciente não encontrado');
        } catch (\Exception $e) {
            Log::error('Erro ao remover paciente', [
                'paciente_id' => $id,
                'error' => $e->getMessage(),
            ]);
            return $this->errorResponse($e->getMessage(), 422);
        }
    }
}
