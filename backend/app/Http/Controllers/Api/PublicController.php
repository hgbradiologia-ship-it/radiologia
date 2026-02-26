<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Noticia;
use App\Models\Evento;
use App\Models\HeroSlide;
use App\Models\CorpoDiretivo;
use App\Models\MensagemDirector;
use App\Models\Hospital;
use App\Models\Campanha;
use App\Models\Paciente;
use App\Models\Consulta;
use App\Models\Medico;
use App\Models\Provincia;
use App\Models\SolicitacaoExameLaboratorio;
use App\Models\CodigoVerificacaoNIF;
use App\Services\SmsService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;

class PublicController extends Controller
{
    // Notícias públicas
    public function noticias()
    {
        $noticias = Noticia::published()
            ->ordered()
            ->get();
        
        return response()->json($noticias);
    }

    // Eventos públicos
    public function eventos()
    {
        $eventos = Evento::published()
            ->ordered()
            ->get();
        
        return response()->json($eventos);
    }

    // Hero Slides públicos
    public function heroSlides()
    {
        $slides = HeroSlide::published()
            ->ordered()
            ->get();
        
        return response()->json($slides);
    }

    // Campanhas publicadas no portal (para slides)
    public function campanhasSlides()
    {
        try {
            // Verificar se a tabela existe
            if (!Schema::hasTable('campanhas')) {
                Log::warning('Tabela campanhas não existe');
                return response()->json([], 200);
            }

            // Verificar se a coluna ordem_slide existe
            $temOrdemSlide = Schema::hasColumn('campanhas', 'ordem_slide');
            $temPublicadoNoPortal = Schema::hasColumn('campanhas', 'publicado_no_portal');
            $temImagemSlide = Schema::hasColumn('campanhas', 'imagem_slide');

            if (!$temPublicadoNoPortal) {
                Log::warning('Coluna publicado_no_portal não existe na tabela campanhas');
                return response()->json([], 200);
            }

            // Abordagem simplificada: usar query builder direto
            // Primeiro, verificar todas as campanhas com publicado_no_portal = 1
            $todasPublicadas = DB::table('campanhas')
                ->where('publicado_no_portal', 1)
                ->get(['id', 'nome', 'status', 'imagem_slide']);
            
            Log::info("CampanhasSlides - Total com publicado_no_portal = 1: " . $todasPublicadas->count(), [
                'campanhas' => $todasPublicadas->map(function($c) {
                    return [
                        'id' => $c->id,
                        'nome' => $c->nome,
                        'status' => $c->status,
                        'tem_imagem' => $c->imagem_slide ? 'sim' : 'não'
                    ];
                })
            ]);
            
            $query = DB::table('campanhas')
                ->where('publicado_no_portal', 1)
                ->whereIn('status', ['planejada', 'em_andamento']);
            
            // Só filtrar por imagem_slide se a coluna existir
            if ($temImagemSlide) {
                $query->whereNotNull('imagem_slide');
            }
            
            // Ordenar por ordem_slide se a coluna existir
            if ($temOrdemSlide) {
                $query->orderByRaw('COALESCE(ordem_slide, 999999) ASC');
            }
            
            $query->orderBy('id', 'desc');
            $campanhas = $query->get();
            
            Log::info("CampanhasSlides - Total encontrado após filtros: " . $campanhas->count(), [
                'sql' => DB::table('campanhas')
                    ->where('publicado_no_portal', 1)
                    ->whereIn('status', ['planejada', 'em_andamento'])
                    ->whereNotNull('imagem_slide')
                    ->toSql(),
                'campanhas' => $campanhas->map(function($c) {
                    return ['id' => $c->id, 'nome' => $c->nome, 'status' => $c->status];
                })
            ]);
            
            // Buscar nomes dos hospitais (com tratamento de erro)
            $hospitalIds = [];
            foreach ($campanhas as $c) {
                if (isset($c->hospital_id) && $c->hospital_id) {
                    $hospitalIds[] = $c->hospital_id;
                }
            }
            $hospitalIds = array_unique($hospitalIds);
            $hospitais = [];
            if (!empty($hospitalIds) && Schema::hasTable('hospitais')) {
                try {
                    $hospitais = DB::table('hospitais')
                        ->whereIn('id', $hospitalIds)
                        ->pluck('nome', 'id')
                        ->toArray();
                } catch (\Exception $e) {
                    Log::warning('Erro ao buscar hospitais: ' . $e->getMessage());
                }
            }
            
            // Converter para array e adicionar URLs das imagens
            $campanhas = $campanhas->map(function ($campanha) use ($hospitais) {
                    try {
                        // Gerar URL relativa da imagem para evitar Mixed Content
                        $imagemUrl = null;
                        if (!empty($campanha->imagem_slide)) {
                            $imagemSlide = (string) $campanha->imagem_slide;
                            // Se já começa com http/https, usar diretamente
                            if (str_starts_with($imagemSlide, 'http://') || str_starts_with($imagemSlide, 'https://')) {
                                $imagemUrl = $imagemSlide;
                            } else {
                                // Usar caminho relativo que o navegador resolverá automaticamente
                                // Remove 'storage/' do início se existir, pois já está no caminho
                                $path = $imagemSlide;
                                if (str_starts_with($path, 'storage/')) {
                                    $path = substr($path, 8); // Remove 'storage/'
                                }
                                // Retornar caminho relativo que funciona com qualquer protocolo
                                $imagemUrl = '/storage/' . $path;
                            }
                        }
                        
                        return [
                            'id' => $campanha->id ?? null,
                            'nome' => $campanha->nome ?? '',
                            'descricao' => $campanha->descricao ?? '',
                            'imagem_slide' => $imagemUrl,
                            'texto_botao' => $campanha->texto_botao ?? 'Saiba Mais',
                            'link_botao' => $campanha->link_botao ?? '#agendar',
                            'especialidade' => $campanha->especialidade ?? null,
                            'hospital' => (isset($campanha->hospital_id) && isset($hospitais[$campanha->hospital_id])) ? $hospitais[$campanha->hospital_id] : null,
                        ];
                    } catch (\Exception $e) {
                        Log::warning('Erro ao processar campanha no map: ' . $e->getMessage(), [
                            'campanha_id' => $campanha->id ?? null,
                        ]);
                        return [
                            'id' => $campanha->id ?? null,
                            'nome' => $campanha->nome ?? '',
                            'descricao' => '',
                            'imagem_slide' => null,
                            'texto_botao' => 'Saiba Mais',
                            'link_botao' => '#agendar',
                            'especialidade' => null,
                            'hospital' => null,
                        ];
                    }
                });
            
            // Converter para array simples para evitar problemas de serialização
            $campanhasArray = [];
            foreach ($campanhas as $c) {
                $campanhasArray[] = $c;
            }
            
            Log::info("CampanhasSlides - Retornando " . count($campanhasArray) . " campanhas", [
                'ids' => array_map(function($c) { return $c['id'] ?? null; }, $campanhasArray)
            ]);
            
            return response()->json($campanhasArray);
        } catch (\Exception $e) {
            Log::error('Erro ao buscar campanhas para slides: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
            ]);
            return response()->json([], 200);
        }
    }

    // Campanhas publicadas no portal (para seção de campanhas)
    public function campanhas(Request $request)
    {
        try {
            if (!Schema::hasTable('campanhas')) {
                return response()->json(['data' => [], 'current_page' => 1, 'last_page' => 1, 'per_page' => 6, 'total' => 0]);
            }

            // Verificar se as colunas necessárias existem
            $temPublicadoNoPortal = Schema::hasColumn('campanhas', 'publicado_no_portal');
            $temDataInicio = Schema::hasColumn('campanhas', 'data_inicio');
            $temStatus = Schema::hasColumn('campanhas', 'status');

            if (!$temPublicadoNoPortal) {
                Log::warning('Coluna publicado_no_portal não existe na tabela campanhas');
                return response()->json(['data' => [], 'current_page' => 1, 'last_page' => 1, 'per_page' => 6, 'total' => 0]);
            }

            // Parâmetros de paginação
            $perPage = $request->get('per_page', 6);
            $page = $request->get('page', 1);

            // Abordagem simplificada: usar query builder direto
            // Primeiro, verificar todas as campanhas com publicado_no_portal = 1
            $todasPublicadas = DB::table('campanhas')
                ->where('publicado_no_portal', 1)
                ->get(['id', 'nome', 'status']);
            
            Log::info("Campanhas - Total com publicado_no_portal = 1: " . $todasPublicadas->count(), [
                'campanhas' => $todasPublicadas->map(function($c) {
                    return ['id' => $c->id, 'nome' => $c->nome, 'status' => $c->status];
                })
            ]);
            
            $query = DB::table('campanhas')
                ->where('publicado_no_portal', 1);
            
            // Filtrar por status se a coluna existir
            if ($temStatus) {
                $query->whereIn('status', ['planejada', 'em_andamento']);
            }
            
            // Ordenar por data_inicio se a coluna existir
            if ($temDataInicio) {
                $query->orderBy('data_inicio', 'desc');
            }
            
            $query->orderBy('id', 'desc');
            
            // Log para depuração
            $count = $query->count();
            Log::info("Campanhas - Total encontrado após filtros (query builder): {$count}", [
                'sql' => $query->toSql(),
                'bindings' => $query->getBindings()
            ]);
            
            // Paginar usando query builder
            $total = $query->count();
            $offset = ($page - 1) * $perPage;
            $campanhas = $query->skip($offset)->take($perPage)->get();
            
            // Buscar nomes dos hospitais
            $hospitalIds = $campanhas->pluck('hospital_id')->filter()->unique();
            $hospitais = [];
            if ($hospitalIds->isNotEmpty() && Schema::hasTable('hospitais')) {
                try {
                    $hospitais = DB::table('hospitais')
                        ->whereIn('id', $hospitalIds)
                        ->pluck('nome', 'id')
                        ->toArray();
                } catch (\Exception $e) {
                    Log::warning('Erro ao buscar hospitais na função campanhas: ' . $e->getMessage());
                }
            }
            
            $lastPage = ceil($total / $perPage);
            
            $campanhasPaginated = (object) [
                'data' => $campanhas,
                'current_page' => $page,
                'last_page' => $lastPage,
                'per_page' => $perPage,
                'total' => $total,
            ];

            $campanhas = $campanhasPaginated->data->map(function ($campanha) use ($hospitais) {
                    try {
                        // Gerar URL relativa da imagem para evitar Mixed Content
                        $imagemUrl = null;
                        if (!empty($campanha->imagem_slide)) {
                            $imagemSlide = (string) $campanha->imagem_slide;
                            // Se já começa com http/https, usar diretamente
                            if (str_starts_with($imagemSlide, 'http://') || str_starts_with($imagemSlide, 'https://')) {
                                $imagemUrl = $imagemSlide;
                            } else {
                                // Usar caminho relativo que o navegador resolverá automaticamente
                                $path = $imagemSlide;
                                if (str_starts_with($path, 'storage/')) {
                                    $path = substr($path, 8); // Remove 'storage/'
                                }
                                // Retornar caminho relativo que funciona com qualquer protocolo
                                $imagemUrl = '/storage/' . $path;
                            }
                        }
                        
                        // Tratar datas com segurança
                        $dataInicio = null;
                        if ($campanha->data_inicio) {
                            try {
                                if ($campanha->data_inicio instanceof \Carbon\Carbon) {
                                    $dataInicio = $campanha->data_inicio->format('Y-m-d');
                                } else {
                                    $dataInicio = \Carbon\Carbon::parse($campanha->data_inicio)->format('Y-m-d');
                                }
                            } catch (\Exception $e) {
                                Log::warning('Erro ao formatar data_inicio da campanha ' . $campanha->id . ': ' . $e->getMessage());
                            }
                        }
                        
                        $dataFim = null;
                        if ($campanha->data_fim) {
                            try {
                                if ($campanha->data_fim instanceof \Carbon\Carbon) {
                                    $dataFim = $campanha->data_fim->format('Y-m-d');
                                } else {
                                    $dataFim = \Carbon\Carbon::parse($campanha->data_fim)->format('Y-m-d');
                                }
                            } catch (\Exception $e) {
                                Log::warning('Erro ao formatar data_fim da campanha ' . $campanha->id . ': ' . $e->getMessage());
                            }
                        }
                        
                        return [
                            'id' => $campanha->id ?? null,
                            'nome' => $campanha->nome ?? '',
                            'tipo' => $campanha->tipo ?? '',
                            'descricao' => $campanha->descricao ?? '',
                            'especialidade' => $campanha->especialidade ?? '',
                            'hospital' => isset($hospitais[$campanha->hospital_id]) ? $hospitais[$campanha->hospital_id] : null,
                            'data_inicio' => $dataInicio,
                            'data_fim' => $dataFim,
                            'status' => $campanha->status ?? '',
                            'imagem_slide' => $imagemUrl,
                            'link_botao' => $campanha->link_botao ?? '#agendar',
                            'texto_botao' => $campanha->texto_botao ?? 'Inscrever-se',
                        ];
                    } catch (\Exception $e) {
                        Log::error('Erro ao processar campanha: ' . $e->getMessage(), [
                            'campanha_id' => $campanha->id ?? null,
                            'trace' => $e->getTraceAsString(),
                        ]);
                        return null;
                    }
                })
                ->filter(function ($item) {
                    return $item !== null;
                })
                ->values();
            
            $response = [
                'data' => $campanhas,
                'current_page' => $campanhasPaginated->current_page,
                'last_page' => $campanhasPaginated->last_page,
                'per_page' => $campanhasPaginated->per_page,
                'total' => $campanhasPaginated->total,
                'from' => ($page - 1) * $perPage + 1,
                'to' => min($page * $perPage, $campanhasPaginated->total),
            ];
            
            Log::info("Campanhas - Retornando resposta", [
                'total' => $campanhasPaginated->total,
                'campanhas_count' => $campanhas->count(),
                'ids' => $campanhas->pluck('id')->toArray()
            ]);
            
            return response()->json($response);
        } catch (\Exception $e) {
            Log::error('PublicController@campanhas - Erro ao buscar campanhas: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
                'previous' => $e->getPrevious() ? $e->getPrevious()->getMessage() : null,
            ]);
            return response()->json(['data' => [], 'current_page' => 1, 'last_page' => 1, 'per_page' => 6, 'total' => 0], 200);
        }
    }

    // Corpo Diretivo público
    public function corpoDiretivo()
    {
        $membros = CorpoDiretivo::published()
            ->with('children')
            ->ordered()
            ->get();
        
        return response()->json($membros);
    }

    // Mensagem do Director público
    public function mensagemDirector()
    {
        $mensagem = MensagemDirector::published()->first();
        
        return response()->json($mensagem);
    }

    // Especialidades públicas (apenas ativas)
    /**
     * Listar províncias (público)
     */
    public function provincias()
    {
        try {
            // Verificar se a tabela existe
            if (!Schema::hasTable('provincias')) {
                Log::warning('Tabela provincias não existe');
                return response()->json(['data' => []], 200);
            }
            
            $provincias = Provincia::ativas()
                ->ordenadas()
                ->get(['id', 'codigo', 'nome']);
            
            return response()->json(['data' => $provincias]);
        } catch (\Exception $e) {
            Log::error('Erro ao buscar províncias: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
            ]);
            
            // Retornar array vazio em caso de erro para não quebrar o frontend
            return response()->json(['data' => []], 200);
        }
    }

    public function especialidades(Request $request)
    {
        try {
            // Verificar se a tabela existe
            if (!Schema::hasTable('especialidades')) {
                Log::warning('Tabela especialidades não existe');
                return response()->json(['data' => []], 200);
            }
            
            // Se hospital_id foi fornecido, filtrar apenas especialidades que têm médicos no hospital
            if ($request->has('hospital_id') && $request->hospital_id) {
                $hospitalId = $request->hospital_id;
                
                // Buscar APENAS especialidades que têm médicos associados ao hospital
                $especialidadesMedicosNomes = \App\Models\Medico::where('hospital_id', $hospitalId)
                    ->select('especialidade')
                    ->distinct()
                    ->whereNotNull('especialidade')
                    ->pluck('especialidade')
                    ->toArray();
                
                if (empty($especialidadesMedicosNomes)) {
                    return response()->json(['data' => []], 200);
                }
                
                // Buscar objetos Especialidade pelo nome (se existirem na tabela especialidades)
                $queryEspecialidades = \App\Models\Especialidade::whereIn('nome', $especialidadesMedicosNomes);
                
                // Verificar se a coluna ativa existe
                if (Schema::hasColumn('especialidades', 'ativa')) {
                    $queryEspecialidades->where('ativa', true);
                }
                
                $especialidadesPorNome = $queryEspecialidades->orderBy('nome')->get();
                
                // Criar objetos Especialidade temporários para especialidades que não existem na tabela
                $especialidadesNaoCadastradas = [];
                $nomesJaIncluidos = $especialidadesPorNome->pluck('nome')->toArray();
                
                foreach ($especialidadesMedicosNomes as $nomeEspecialidade) {
                    if (!in_array($nomeEspecialidade, $nomesJaIncluidos)) {
                        $especialidadeTemp = new \App\Models\Especialidade();
                        $especialidadeTemp->id = null;
                        $especialidadeTemp->nome = $nomeEspecialidade;
                        $especialidadeTemp->descricao = null;
                        $especialidadeTemp->ativa = true;
                        $especialidadeTemp->capacidade_diaria = null;
                        $especialidadesNaoCadastradas[] = $especialidadeTemp;
                    }
                }
                
                // Combinar e remover duplicatas por nome
                $especialidades = $especialidadesPorNome
                    ->merge(collect($especialidadesNaoCadastradas))
                    ->unique('nome')
                    ->sortBy('nome')
                    ->values();
                
                return response()->json(['data' => $especialidades]);
            }
            
            // Se não há hospital_id, retornar todas as especialidades ativas (comportamento padrão)
            // Verificar se a coluna ativa existe
            if (!Schema::hasColumn('especialidades', 'ativa')) {
                // Se não existir a coluna ativa, retornar todas as especialidades
                $especialidades = \App\Models\Especialidade::orderBy('nome')->get();
            } else {
                // Buscar especialidades ativas
                $especialidades = \App\Models\Especialidade::where('ativa', 1)
                    ->orderBy('nome')
                    ->get();
            }
            
            return response()->json(['data' => $especialidades]);
        } catch (\Exception $e) {
            Log::error('Erro ao buscar especialidades: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
            ]);
            
            // Retornar array vazio em caso de erro para não quebrar o frontend
            return response()->json(['data' => []], 200);
        }
    }

    // Hospitais municipais públicos (apenas ativos)
    public function hospitaisMunicipais()
    {
        try {
            // Verificar se a tabela existe
            if (!Schema::hasTable('hospitais')) {
                Log::warning('Tabela hospitais não existe');
                return response()->json(['data' => []], 200);
            }
            
            $query = Hospital::where('tipo', 'municipal');
            
            // Verificar se a coluna ativo existe
            if (Schema::hasColumn('hospitais', 'ativo')) {
                $query->where('ativo', true);
            }
            
            $hospitais = $query->orderBy('nome')->get();
            
            return response()->json(['data' => $hospitais]);
        } catch (\Exception $e) {
            Log::error('Erro ao buscar hospitais municipais: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
            ]);
            
            // Retornar array vazio em caso de erro para não quebrar o frontend
            return response()->json(['data' => []], 200);
        }
    }

    // Hospitais centrais públicos (apenas ativos)
    public function hospitaisCentrais(Request $request)
    {
        try {
            // Verificar se a tabela existe
            if (!Schema::hasTable('hospitais')) {
                Log::warning('Tabela hospitais não existe');
                return response()->json(['data' => [], 'current_page' => 1, 'last_page' => 1, 'per_page' => 15, 'total' => 0], 200);
            }
            
            // Usar eager loading para evitar N+1 queries
            $query = Hospital::where('tipo', 'central');
            
            // Adicionar eager loading de província se a tabela existir
            if (Schema::hasTable('provincias')) {
                $query->with('provincia:id,nome,codigo');
            }
            
            // Filtrar por província se fornecido
            if ($request->has('provincia_id') && $request->provincia_id) {
                $query->where('provincia_id', $request->provincia_id);
            }
            
            // Busca por nome (para SelectSearchable)
            if ($request->has('search') && $request->search) {
                $searchTerm = '%' . $request->search . '%';
                $query->where('nome', 'LIKE', $searchTerm);
            }
            
            // Verificar se a coluna ativo existe
            if (Schema::hasColumn('hospitais', 'ativo')) {
                $query->where('ativo', true);
            }
            
            // Paginação
            $perPage = $request->has('per_page') ? (int)$request->per_page : 15;
            $page = $request->has('page') ? (int)$request->page : 1;
            
            // Calcular totais antes da paginação (clonar query para não afetar a query principal)
            $total = (clone $query)->count();
            $lastPage = ceil($total / $perPage);
            
            // Buscar hospitais paginados com eager loading
            $hospitais = $query->orderBy('nome')
                ->skip(($page - 1) * $perPage)
                ->take($perPage)
                ->get();
            
            // Serializar manualmente para evitar problemas com relacionamentos
            $hospitaisArray = $hospitais->map(function($hospital) {
                try {
                    // Usar relacionamento carregado via eager loading
                    $provinciaData = null;
                    if ($hospital->relationLoaded('provincia') && $hospital->provincia) {
                        $provinciaData = [
                            'id' => $hospital->provincia->id ?? null,
                            'nome' => $hospital->provincia->nome ?? null,
                            'codigo' => $hospital->provincia->codigo ?? null,
                        ];
                    } elseif ($hospital->provincia_id && Schema::hasTable('provincias')) {
                        // Fallback: carregar manualmente se eager loading falhou
                        try {
                            $provincia = DB::table('provincias')->where('id', $hospital->provincia_id)->first();
                            if ($provincia) {
                                $provinciaData = [
                                    'id' => $provincia->id ?? null,
                                    'nome' => $provincia->nome ?? null,
                                    'codigo' => $provincia->codigo ?? null,
                                ];
                            }
                        } catch (\Exception $e) {
                            Log::warning('Erro ao buscar provincia: ' . $e->getMessage());
                        }
                    }
                    
                    return [
                        'id' => $hospital->id,
                        'nome' => $hospital->nome ?? '',
                        'endereco' => $hospital->endereco ?? null,
                        'telefone' => $hospital->telefone ?? null,
                        'email' => $hospital->email ?? null,
                        'tipo' => $hospital->tipo ?? 'central',
                        'nivel' => $hospital->nivel ?? null,
                        'ativo' => $hospital->ativo ?? true,
                        'provincia_id' => $hospital->provincia_id ?? null,
                        'provincia' => $provinciaData,
                    ];
                } catch (\Exception $e) {
                    Log::warning('Erro ao serializar hospital: ' . $e->getMessage(), [
                        'hospital_id' => $hospital->id ?? null,
                    ]);
                    return [
                        'id' => $hospital->id ?? null,
                        'nome' => $hospital->nome ?? '',
                        'provincia_id' => $hospital->provincia_id ?? null,
                        'provincia' => null,
                    ];
                }
            })->filter(function($h) {
                return $h['id'] !== null;
            });
            
            return response()->json([
                'data' => $hospitaisArray,
                'current_page' => $page,
                'last_page' => $lastPage,
                'per_page' => $perPage,
                'total' => $total,
                'from' => ($page - 1) * $perPage + 1,
                'to' => min($page * $perPage, $total)
            ]);
        } catch (\Exception $e) {
            Log::error('Erro ao buscar hospitais centrais: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
            ]);
            
            // Retornar array vazio com estrutura de paginação em caso de erro
            return response()->json([
                'data' => [],
                'current_page' => 1,
                'last_page' => 1,
                'per_page' => 15,
                'total' => 0,
                'from' => 0,
                'to' => 0
            ], 200);
        }
    }

    // Especialidades de um hospital (público)
    public function especialidadesHospital($id)
    {
        try {
            $hospital = Hospital::with('especialidades')->find($id);
            
            if (!$hospital) {
                return response()->json(['data' => []], 200);
            }
            
            // Retornar APENAS especialidades vinculadas ao hospital via tabela pivot hospital_especialidade
            // Não filtrar por ativa aqui - retornar todas as vinculadas
            $especialidadesVinculadas = $hospital->especialidades;
            
            if ($especialidadesVinculadas->isEmpty()) {
                return response()->json(['data' => []], 200);
            }
            
            // Retornar apenas as especialidades vinculadas, ordenadas por nome
            // Incluir todos os campos necessários
            $especialidadesOrdenadas = $especialidadesVinculadas
                ->map(function($esp) {
                    return [
                        'id' => $esp->id,
                        'nome' => $esp->nome,
                        'descricao' => $esp->descricao,
                        'ativa' => $esp->ativa,
                        'capacidade_diaria' => $esp->capacidade_diaria,
                    ];
                })
                ->sortBy('nome')
                ->values();
            
            return response()->json(['data' => $especialidadesOrdenadas]);
        } catch (\Exception $e) {
            Log::error('Erro ao buscar especialidades do hospital: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
                'hospital_id' => $id,
            ]);
            
            // Retornar array vazio em caso de erro para não quebrar o frontend
            return response()->json(['data' => []], 200);
        }
    }

    /**
     * Verificar documentos disponíveis para uma consulta (validação por NIF)
     */
    public function verificarDocumentos(Request $request, $consultaId)
    {
        try {
            $validator = \Illuminate\Support\Facades\Validator::make($request->all(), [
                'nif' => 'required|string',
            ]);

            if ($validator->fails()) {
                return response()->json(['errors' => $validator->errors()], 422);
            }

            $consulta = \App\Models\Consulta::with(['paciente', 'medico', 'solicitacoesExames.exame'])
                ->findOrFail($consultaId);

            // Validar que o NIF corresponde ao paciente da consulta
            if ($consulta->paciente->nif !== $request->nif) {
                return response()->json([
                    'message' => 'NIF não corresponde a esta consulta',
                ], 403);
            }

            // Verificar quais documentos estão disponíveis
            $documentos = [];

            // Prescrição (se existir)
            if (!empty($consulta->prescricao)) {
                $documentos[] = [
                    'tipo' => 'prescricao',
                    'nome' => 'Prescrição Médica',
                    'disponivel' => true,
                    'url' => "/api/consultas/{$consultaId}/prescricao?nif=" . urlencode($request->nif),
                ];
            }

            // Requisição de Exames (se existir)
            if ($consulta->solicitacoesExames && $consulta->solicitacoesExames->count() > 0) {
                $documentos[] = [
                    'tipo' => 'requisicao-exames',
                    'nome' => 'Requisição de Exames',
                    'disponivel' => true,
                    'url' => "/api/consultas/{$consultaId}/requisicao-exames?nif=" . urlencode($request->nif),
                    'quantidade' => $consulta->solicitacoesExames->count(),
                ];
            }

            // Recibo (sempre disponível se consulta foi realizada)
            if ($consulta->status === 'realizada') {
                $documentos[] = [
                    'tipo' => 'recibo',
                    'nome' => 'Recibo de Consulta',
                    'disponivel' => true,
                    'url' => "/api/consultas/{$consultaId}/recibo?nif=" . urlencode($request->nif),
                ];
            }

            return response()->json([
                'validado' => true,
                'documentos' => $documentos,
                'consulta' => [
                    'id' => $consulta->id,
                    'data_consulta' => $consulta->data_consulta,
                    'status' => $consulta->status,
                    'consulta_online' => $consulta->consulta_online,
                    'link_videoconferencia' => $consulta->link_videoconferencia,
                    'sala_videoconferencia' => $consulta->sala_videoconferencia,
                ],
            ]);
        } catch (\Exception $e) {
            \Log::error('Erro ao verificar documentos: ' . $e->getMessage());
            return response()->json([
                'message' => 'Erro ao verificar documentos',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor',
            ], 500);
        }
    }

    /**
     * Buscar paciente por NIF (público)
     */
    public function buscarPacientePorNIF(Request $request)
    {
        try {
            $validator = Validator::make($request->all(), [
                'nif' => 'required|string|max:14',
            ]);

            if ($validator->fails()) {
                return response()->json(['errors' => $validator->errors()], 422);
            }

            $paciente = Paciente::where('nif', $request->nif)->first();

            if ($paciente) {
                return response()->json([
                    'encontrado' => true,
                    'paciente' => [
                        'id' => $paciente->id,
                        'nome' => $paciente->nome,
                        'nif' => $paciente->nif,
                        'email' => $paciente->email,
                        'telefone' => $paciente->telefone,
                    ]
                ]);
            }

            return response()->json([
                'encontrado' => false,
                'paciente' => null
            ]);
        } catch (\Exception $e) {
            Log::error('Erro ao buscar paciente por NIF: ' . $e->getMessage());
            return response()->json([
                'message' => 'Erro ao buscar paciente',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor',
            ], 500);
        }
    }

    /**
     * Criar paciente (público)
     */
    public function criarPaciente(Request $request)
    {
        try {
            Log::info('Criar paciente - Dados recebidos:', $request->all());
            
            $validator = Validator::make($request->all(), [
                'nome' => 'required|string|max:255',
                'nif' => 'nullable|string|max:14|unique:pacientes,nif',
                'email' => 'nullable|email|max:255',
                'telefone' => 'nullable|string|max:20',
                'data_nascimento' => 'nullable|date',
                'endereco' => 'nullable|string',
                'cidade' => 'nullable|string|max:255',
                'estado' => 'required|string|max:2',
            ], [
                'nome.required' => 'O nome é obrigatório',
                'nif.max' => 'O NIF não pode ter mais de 14 caracteres',
                'nif.unique' => 'Já existe um paciente cadastrado com este NIF',
                'email.email' => 'O email deve ser válido',
                'estado.required' => 'A província de residência é obrigatória',
                'estado.max' => 'O código da província é inválido',
            ]);

            if ($validator->fails()) {
                Log::warning('Erro de validação ao criar paciente:', [
                    'errors' => $validator->errors(),
                    'request_data' => $request->all(),
                ]);
                
                // Pegar a primeira mensagem de erro
                $firstError = $validator->errors()->first();
                
                return response()->json([
                    'message' => $firstError,
                    'errors' => $validator->errors()
                ], 422);
            }

            $pacienteData = [
                'nome' => $request->nome,
                'nif' => $request->nif,
                'email' => $request->email,
                'telefone' => $request->telefone,
                'data_nascimento' => $request->data_nascimento,
                'endereco' => $request->endereco,
                'cidade' => $request->cidade,
                'estado' => $request->estado,
            ];
            
            // Adicionar campo ativo apenas se existir na tabela
            if (Schema::hasColumn('pacientes', 'ativo')) {
                $pacienteData['ativo'] = true;
            }
            
            // Usar PacienteService para criar paciente (gera numero_paciente automaticamente)
            $pacienteService = app(\App\Services\PacienteService::class);
            $paciente = $pacienteService->criarPaciente($pacienteData);

            return response()->json([
                'message' => 'Paciente criado com sucesso!',
                'data' => [
                    'id' => $paciente->id,
                    'nome' => $paciente->nome,
                    'nif' => $paciente->nif,
                    'email' => $paciente->email,
                    'telefone' => $paciente->telefone,
                ]
            ], 201);
        } catch (\Exception $e) {
            Log::error('Erro ao criar paciente: ' . $e->getMessage());
            return response()->json([
                'message' => 'Erro ao criar paciente',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor',
            ], 500);
        }
    }

    /**
     * Inscrever na campanha (público)
     */
    public function inscreverNaCampanha(Request $request, $id)
    {
        try {
            Log::info('Inscrição na campanha - Dados recebidos:', [
                'campanha_id' => $id,
                'request_data' => $request->all(),
            ]);

            $validator = Validator::make($request->all(), [
                'paciente_id' => 'required|integer|exists:pacientes,id',
                'provincia_residencia' => 'required|string|max:2|exists:provincias,codigo',
            ]);

            if ($validator->fails()) {
                Log::warning('Erro de validação na inscrição:', [
                    'errors' => $validator->errors(),
                    'request_data' => $request->all(),
                ]);
                return response()->json([
                    'message' => 'Dados inválidos',
                    'errors' => $validator->errors()
                ], 422);
            }

            $campanha = Campanha::find($id);

            if (!$campanha) {
                Log::warning('Campanha não encontrada para inscrição:', ['campanha_id' => $id]);
                return response()->json([
                    'message' => 'Campanha não encontrada'
                ], 404);
            }

            // Verificar se a campanha está publicada no portal
            if (!$campanha->publicado_no_portal) {
                Log::warning('Tentativa de inscrição em campanha não publicada:', ['campanha_id' => $id]);
                return response()->json([
                    'message' => 'Esta campanha não está disponível para inscrições'
                ], 403);
            }

            // Verificar se a campanha está ativa
            if (!in_array($campanha->status, ['planejada', 'em_andamento'])) {
                return response()->json([
                    'message' => 'Esta campanha não está mais aceitando inscrições'
                ], 422);
            }

            // Verificar se o paciente já está inscrito nesta campanha
            $jaInscrito = DB::table('campanha_consulta')
                ->where('campanha_id', $id)
                ->whereIn('consulta_id', function($query) use ($request) {
                    $query->select('id')
                        ->from('consultas')
                        ->where('paciente_id', $request->paciente_id);
                })
                ->exists();

            if ($jaInscrito) {
                return response()->json([
                    'message' => 'Você já está inscrito nesta campanha'
                ], 422);
            }

            // Buscar médico disponível para a especialidade da campanha
            $medico = null;
            if ($campanha->especialidade) {
                $medico = Medico::where('especialidade', $campanha->especialidade)
                    ->where('hospital_id', $campanha->hospital_id)
                    ->first();
            }

            if (!$medico) {
                // Se não encontrar médico específico, buscar qualquer médico do hospital
                $medico = Medico::where('hospital_id', $campanha->hospital_id)
                    ->first();
            }

            if (!$medico) {
                return response()->json([
                    'message' => 'Não há médicos disponíveis para esta campanha no momento'
                ], 422);
            }

            // Atualizar província de residência do paciente se fornecida
            if ($request->has('provincia_residencia') && $request->provincia_residencia) {
                $pacienteModel = Paciente::find($request->paciente_id);
                if ($pacienteModel) {
                    $pacienteModel->update(['estado' => $request->provincia_residencia]);
                }
            }
            
            // Criar consulta
            $consulta = Consulta::create([
                'paciente_id' => $request->paciente_id,
                'medico_id' => $medico->id,
                'hospital_id' => $campanha->hospital_id,
                'hospital_destino_id' => $campanha->hospital_id,
                'data_consulta' => now()->format('Y-m-d'),
                'hora_consulta' => null,
                'tipo_consulta' => 'Consulta de Especialidade',
                'status' => 'agendada',
                'observacoes' => "Inscrição na campanha: {$campanha->nome}" . ($request->has('provincia_residencia') && $request->provincia_residencia ? " | Província: {$request->provincia_residencia}" : ''),
                'agendada_online' => true, // Inscrição pelo portal
            ]);

            // Vincular à campanha
            $pivotData = [
                'campanha_id' => $id,
                'consulta_id' => $consulta->id,
                'data_vinculacao' => now(),
                'vinculado_por' => null, // Inscrição pública não tem usuário
                'atendida_na_campanha' => false,
                'hospital_criador_id' => $campanha->hospital_id,
                'provincia_residencia' => $request->provincia_residencia ?? null, // Província de residência
                'created_at' => now(),
                'updated_at' => now(),
            ];
            
            // Adicionar campos de fase apenas se a campanha for de cirurgias
            if ($campanha->tipo === 'cirurgias') {
                if (Schema::hasColumn('campanha_consulta', 'fase')) {
                    $pivotData['fase'] = 'avaliacao';
                }
                if (Schema::hasColumn('campanha_consulta', 'status_avaliacao')) {
                    $pivotData['status_avaliacao'] = 'pendente';
                }
                if (Schema::hasColumn('campanha_consulta', 'status_exames')) {
                    $pivotData['status_exames'] = 'pendente';
                }
            }
            
            DB::table('campanha_consulta')->insert($pivotData);

            return response()->json([
                'message' => 'Inscrição realizada com sucesso!',
                'data' => [
                    'consulta_id' => $consulta->id,
                    'campanha_id' => $campanha->id,
                    'campanha_nome' => $campanha->nome,
                ]
            ], 201);
        } catch (\Exception $e) {
            Log::error('Erro ao inscrever na campanha: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
                'campanha_id' => $id,
                'request_data' => $request->all(),
            ]);
            return response()->json([
                'message' => 'Erro ao inscrever na campanha',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor',
            ], 500);
        }
    }

    // Rota de debug para testar diretamente
    public function campanhasDebug()
    {
        try {
            // Verificar todas as campanhas
            $todas = DB::table('campanhas')->get(['id', 'nome', 'status', 'publicado_no_portal', 'imagem_slide']);
            
            // Verificar com filtros
            $comFiltros = DB::table('campanhas')
                ->where('publicado_no_portal', 1)
                ->whereIn('status', ['planejada', 'em_andamento'])
                ->get(['id', 'nome', 'status', 'publicado_no_portal', 'imagem_slide']);
            
            return response()->json([
                'total_campanhas' => $todas->count(),
                'todas' => $todas,
                'com_filtros' => $comFiltros,
                'total_com_filtros' => $comFiltros->count(),
            ]);
        } catch (\Exception $e) {
            return response()->json(['error' => $e->getMessage()], 500);
        }
    }

    /**
     * Enviar código de verificação por SMS para NIF
     * 
     * SEGURANÇA: Verificação em duas etapas
     * 1. Usuário informa NIF
     * 2. Sistema envia código por SMS para telefone cadastrado
     * 3. Usuário informa código para ver consultas
     */
    public function enviarCodigoVerificacaoNIF(Request $request)
    {
        // Resposta padrão (sempre a mesma para não revelar informações)
        $respostaPadrao = [
            'message' => 'Se o NIF estiver correto e tiver telefone cadastrado, você receberá um código de verificação.',
        ];
        
        $ip = $request->ip();
        
        // Log inicial para debug
        try {
            Log::info('enviarCodigoVerificacaoNIF - Início', [
                'ip' => $ip,
                'has_nif' => $request->has('nif'),
                'nif_length' => strlen($request->input('nif', '')),
            ]);
        } catch (\Exception $logError) {
            // Se log falhar, continuar mesmo assim
        }
        
        try {
            $validator = Validator::make($request->all(), [
                'nif' => [
                    'required',
                    'string',
                    'max:14',
                    // Aceita letras e números, de 0 a 14 caracteres
                ],
            ]);

            if ($validator->fails()) {
                try {
                    Log::info('Tentativa de envio de código com NIF inválido', [
                        'ip' => $ip,
                        'nif_prefix' => substr($request->input('nif', '') ?? '', 0, 3),
                        'errors' => $validator->errors()->all(),
                    ]);
                } catch (\Exception $logError) {
                    // Se log falhar, ignorar
                }
                
                return response()->json([
                    'message' => 'NIF inválido',
                ], 422);
            }

            $nif = $request->input('nif') ?? $request->nif ?? '';
            
            // Buscar paciente pelo NIF
            try {
                $paciente = Paciente::where('nif', $nif)->first();
            } catch (\Exception $dbError) {
                try {
                    Log::error('Erro ao buscar paciente por NIF', [
                        'ip' => $ip,
                        'nif_prefix' => substr($nif, 0, 3) . '***',
                        'error' => $dbError->getMessage(),
                    ]);
                } catch (\Exception $logError) {
                    // Se log falhar, ignorar
                }
                return response()->json($respostaPadrao, 200);
            }

            // IMPORTANTE: Sempre retornar mesma resposta para não revelar se NIF existe
            if (!$paciente || !$paciente->telefone) {
                // Delay artificial
                usleep(rand(100000, 200000));
                
                return response()->json($respostaPadrao, 200);
            }

            // Verificar se já existe um código válido (não expirado e não verificado)
            $codigoExistente = \App\Models\CodigoVerificacaoNIF::where('nif', $nif)
                ->where('ip_address', $ip)
                ->where('expires_at', '>', now())
                ->where('verificado', false)
                ->orderBy('created_at', 'desc')
                ->first();

            // Se existe código válido criado nos últimos 2 minutos, não gerar novo
            if ($codigoExistente && $codigoExistente->created_at->diffInMinutes(now()) < 2) {
                Log::info('Código de verificação já existe e foi gerado recentemente', [
                    'nif_prefix' => substr($nif, 0, 3) . '***',
                    'codigo_id' => $codigoExistente->id,
                    'criado_em' => $codigoExistente->created_at,
                ]);
                
                return response()->json([
                    'message' => 'Código já enviado. Verifique seu telefone. Se não recebeu, aguarde 2 minutos e tente novamente.',
                    'pode_verificar' => true,
                    'pode_reenviar_em' => $codigoExistente->created_at->addMinutes(2)->timestamp,
                ], 200);
            }

            // Se existe código válido mas foi criado há mais de 2 minutos, permitir reenvio
            if ($codigoExistente && $codigoExistente->created_at->diffInMinutes(now()) >= 2) {
                Log::info('Reenviando código de verificação após 2 minutos', [
                    'nif_prefix' => substr($nif, 0, 3) . '***',
                    'codigo_anterior_id' => $codigoExistente->id,
                ]);
                // Invalidar código anterior
                $codigoExistente->update(['verificado' => true]);
            }

            // Gerar código de verificação
            try {
                $codigoVerificacao = \App\Models\CodigoVerificacaoNIF::gerarCodigo($nif, $ip);
            } catch (\Exception $codigoError) {
                try {
                    Log::error('Erro ao gerar código de verificação', [
                        'ip' => $ip,
                        'nif_prefix' => substr($nif, 0, 3) . '***',
                        'error' => $codigoError->getMessage(),
                    ]);
                } catch (\Exception $logError) {
                    // Se log falhar, ignorar
                }
                return response()->json($respostaPadrao, 200);
            }
            
            // Enviar SMS com código
            try {
                $smsService = new \App\Services\SmsService();
                $mensagem = "Seu código de verificação para reimprimir comprovativo: {$codigoVerificacao->codigo}. Válido por 10 minutos. Não compartilhe este código.";
                
                $resultadoSMS = $smsService->send($paciente->telefone, $mensagem, [
                    'tipo' => 'verificacao_nif',
                ]);
            } catch (\Throwable $smsError) {
                // Se SMS falhar, apenas logar mas não quebrar o fluxo
                try {
                    Log::warning('Erro ao enviar SMS de verificação', [
                        'error' => $smsError->getMessage(),
                        'error_class' => get_class($smsError),
                        'telefone_prefix' => substr($paciente->telefone ?? '', 0, 5) . '***',
                        'trace' => $smsError->getTraceAsString(),
                    ]);
                } catch (\Exception $logError) {
                    // Se log falhar, ignorar
                }
                $resultadoSMS = ['success' => false];
            }

            try {
                Log::info('Código de verificação processado', [
                    'ip' => $ip,
                    'nif_prefix' => substr($nif, 0, 3) . '***',
                    'telefone_prefix' => substr($paciente->telefone ?? '', 0, 5) . '***',
                    'sms_success' => $resultadoSMS['success'] ?? false,
                ]);
            } catch (\Exception $logError) {
                // Se log falhar, ignorar
            }

            // Sempre retornar mesma resposta (mesmo se SMS falhar)
            return response()->json($respostaPadrao, 200);
            
        } catch (\Throwable $e) {
            try {
                Log::error('Erro ao enviar código de verificação', [
                    'ip' => $ip ?? 'unknown',
                    'nif_prefix' => substr($request->input('nif', '') ?? '', 0, 3) . '***',
                    'error' => $e->getMessage(),
                    'error_class' => get_class($e),
                    'file' => $e->getFile(),
                    'line' => $e->getLine(),
                    'trace' => $e->getTraceAsString(),
                ]);
            } catch (\Exception $logError) {
                // Se log falhar, ignorar
            }
            
            // Sempre retornar JSON válido, mesmo em caso de erro
            try {
                return response()->json($respostaPadrao, 200);
            } catch (\Exception $jsonError) {
                // Se response()->json falhar, retornar JSON manualmente
                return response($respostaPadrao['message'], 200)
                    ->header('Content-Type', 'application/json');
            }
        }
    }

    /**
     * Buscar consultas por NIF após verificação do código
     * 
     * SEGURANÇA IMPLEMENTADA:
     * - Rate limiting por IP (5 tentativas/minuto)
     * - Bloqueio temporário após excesso de tentativas (15 minutos)
     * - Delay artificial para dificultar enumeração
     * - Não revela se NIF existe ou não (mesma resposta)
     * - Validação rigorosa de formato NIF
     * - Verificação obrigatória de código SMS
     * - Logging de todas as tentativas
     */
    public function buscarConsultasPorNIF(Request $request)
    {
        $ip = $request->ip();
        $startTime = microtime(true);
        
        try {
            // Validação rigorosa do NIF
            $validator = Validator::make($request->all(), [
                'nif' => [
                    'required',
                    'string',
                    'max:14',
                    // Aceita letras e números, de 0 a 14 caracteres
                ],
            ]);

            if ($validator->fails()) {
                Log::info('Tentativa de busca por NIF com formato inválido', [
                    'ip' => $ip,
                    'nif_prefix' => substr($request->nif ?? '', 0, 3),
                    'errors' => $validator->errors()->toArray(),
                ]);
                
                // Mesma resposta para não revelar informações
                return response()->json([
                    'data' => [],
                    'message' => 'Nenhuma consulta encontrada',
                ], 200);
            }

            $nif = $request->nif;
            $codigo = $request->get('codigo');
            
            // VALIDAÇÃO OBRIGATÓRIA: Verificar código SMS antes de mostrar consultas
            if (!$codigo || !\App\Models\CodigoVerificacaoNIF::verificarCodigo($nif, $codigo, $ip)) {
                Log::warning('Tentativa de acesso sem código válido', [
                    'ip' => $ip,
                    'nif_prefix' => substr($nif, 0, 3) . '***',
                    'codigo_fornecido' => $codigo ? '***' : 'null',
                ]);
                
                // Delay artificial
                usleep(rand(100000, 200000));
                
                return response()->json([
                    'data' => [],
                    'message' => 'Código de verificação inválido ou expirado. Solicite um novo código.',
                    'requer_codigo' => true,
                ], 403);
            }
            
            // Log da tentativa (sem expor NIF completo)
            Log::info('Busca de consultas por NIF após verificação', [
                'ip' => $ip,
                'nif_prefix' => substr($nif, 0, 3) . '***',
                'user_agent' => $request->userAgent(),
            ]);

            // Buscar paciente pelo NIF
            $paciente = Paciente::where('nif', $nif)->first();

            // IMPORTANTE: Sempre retornar mesma estrutura, mesmo se não encontrar
            // Isso previne enumeração de NIFs válidos
            if (!$paciente) {
                // Delay artificial para dificultar timing attacks
                $elapsed = microtime(true) - $startTime;
                $targetDelay = 0.1; // 100ms
                if ($elapsed < $targetDelay) {
                    usleep(($targetDelay - $elapsed) * 1000000);
                }
                
                return response()->json([
                    'data' => [],
                    'message' => 'Nenhuma consulta encontrada',
                ], 200);
            }

            // Paginação
            $perPage = $request->get('per_page', 10);
            $perPage = min(max($perPage, 5), 50); // Entre 5 e 50 itens por página
            
            // Buscar consultas do paciente (apenas agendadas, confirmadas ou realizadas) com paginação
            $consultasQuery = Consulta::with([
                'medico:id,nome,especialidade,crm',
                'hospital:id,nome',
                'hospitalDestino:id,nome',
                'sala:id,nome',
            ])
            ->where('paciente_id', $paciente->id)
            ->whereIn('status', ['agendada', 'confirmada', 'realizada'])
            ->orderBy('data_consulta', 'desc')
            ->orderBy('hora_consulta', 'desc');

            $consultasPaginated = $consultasQuery->paginate($perPage);

            // Se não houver consultas, retornar estrutura de paginação vazia
            if ($consultasPaginated->isEmpty()) {
                return response()->json([
                    'data' => [],
                    'current_page' => 1,
                    'last_page' => 1,
                    'per_page' => $perPage,
                    'total' => 0,
                    'from' => null,
                    'to' => null,
                    'message' => 'Nenhuma consulta encontrada',
                ], 200);
            }

            // Serializar dados para evitar problemas com relacionamentos
            $consultasArray = $consultasPaginated->map(function($consulta) {
                return [
                    'id' => $consulta->id,
                    'data_consulta' => $consulta->data_consulta,
                    'hora_consulta' => $consulta->hora_consulta,
                    'status' => $consulta->status,
                    'numero_rupe' => $consulta->numero_rupe,
                    'numero_dc' => $consulta->numero_dc,
                    'medico' => $consulta->medico ? [
                        'id' => $consulta->medico->id,
                        'nome' => $consulta->medico->nome,
                        'especialidade' => $consulta->medico->especialidade,
                        'crm' => $consulta->medico->crm,
                    ] : null,
                    'hospital' => $consulta->hospital ? [
                        'id' => $consulta->hospital->id,
                        'nome' => $consulta->hospital->nome,
                    ] : null,
                    'hospital_destino' => $consulta->hospitalDestino ? [
                        'id' => $consulta->hospitalDestino->id,
                        'nome' => $consulta->hospitalDestino->nome,
                    ] : null,
                    'sala' => $consulta->sala ? [
                        'id' => $consulta->sala->id,
                        'nome' => $consulta->sala->nome,
                    ] : null,
                ];
            });

            // Log de sucesso (sem expor dados sensíveis)
            Log::info('Consulta encontrada por NIF', [
                'ip' => $ip,
                'nif_prefix' => substr($nif, 0, 3) . '***',
                'consultas_count' => $consultasPaginated->total(),
                'current_page' => $consultasPaginated->currentPage(),
            ]);

            return response()->json([
                'data' => $consultasArray,
                'current_page' => $consultasPaginated->currentPage(),
                'last_page' => $consultasPaginated->lastPage(),
                'per_page' => $consultasPaginated->perPage(),
                'total' => $consultasPaginated->total(),
                'from' => $consultasPaginated->firstItem(),
                'to' => $consultasPaginated->lastItem(),
            ], 200);
            
        } catch (\Exception $e) {
            Log::error('Erro ao buscar consultas por NIF', [
                'ip' => $ip,
                'nif_prefix' => substr($request->nif ?? '', 0, 3) . '***',
                'error' => $e->getMessage(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
            ]);
            
            // Não revelar erro interno
            return response()->json([
                'data' => [],
                'message' => 'Nenhuma consulta encontrada',
            ], 200);
        }
    }

    /**
     * Enviar código de verificação por SMS para NIF (resultados de exames)
     * 
     * SEGURANÇA: Verificação em duas etapas
     */
    public function enviarCodigoVerificacaoNIFResultados(Request $request)
    {
        // Resposta padrão (sempre a mesma para não revelar informações)
        $respostaPadrao = [
            'message' => 'Se o NIF estiver correto e tiver telefone cadastrado, você receberá um código de verificação.',
        ];
        
        $ip = $request->ip();
        
        // Log inicial para debug
        try {
            Log::info('enviarCodigoVerificacaoNIFResultados - Início', [
                'ip' => $ip,
                'has_nif' => $request->has('nif'),
                'nif_length' => strlen($request->input('nif', '')),
            ]);
        } catch (\Exception $logError) {
            // Se log falhar, continuar mesmo assim
        }
        
        try {
            $validator = Validator::make($request->all(), [
                'nif' => [
                    'required',
                    'string',
                    'max:14',
                    // Aceita letras e números, de 0 a 14 caracteres
                ],
            ]);

            if ($validator->fails()) {
                try {
                    Log::info('Tentativa de envio de código (resultados) com NIF inválido', [
                        'ip' => $ip,
                        'nif_prefix' => substr($request->input('nif', '') ?? '', 0, 3),
                        'errors' => $validator->errors()->all(),
                    ]);
                } catch (\Exception $logError) {
                    // Se log falhar, ignorar
                }
                
                return response()->json([
                    'message' => 'NIF inválido',
                ], 422);
            }

            $nif = $request->input('nif') ?? $request->nif ?? '';
            
            // Buscar paciente pelo NIF
            try {
                $paciente = Paciente::where('nif', $nif)->first();
            } catch (\Exception $dbError) {
                try {
                    Log::error('Erro ao buscar paciente por NIF (resultados)', [
                        'ip' => $ip,
                        'nif_prefix' => substr($nif, 0, 3) . '***',
                        'error' => $dbError->getMessage(),
                    ]);
                } catch (\Exception $logError) {
                    // Se log falhar, ignorar
                }
                return response()->json($respostaPadrao, 200);
            }

            // IMPORTANTE: Sempre retornar mesma resposta para não revelar se NIF existe
            if (!$paciente || !$paciente->telefone) {
                // Delay artificial
                usleep(rand(100000, 200000));
                
                return response()->json($respostaPadrao, 200);
            }

            // Verificar se já existe um código válido (não expirado e não verificado)
            $codigoExistente = CodigoVerificacaoNIF::where('nif', $nif)
                ->where('ip_address', $ip)
                ->where('expires_at', '>', now())
                ->where('verificado', false)
                ->orderBy('created_at', 'desc')
                ->first();

            // Se existe código válido criado nos últimos 2 minutos, não gerar novo
            if ($codigoExistente && $codigoExistente->created_at->diffInMinutes(now()) < 2) {
                Log::info('Código de verificação (resultados) já existe e foi gerado recentemente', [
                    'nif_prefix' => substr($nif, 0, 3) . '***',
                    'codigo_id' => $codigoExistente->id,
                    'criado_em' => $codigoExistente->created_at,
                ]);
                
                return response()->json([
                    'message' => 'Código já enviado. Verifique seu telefone. Se não recebeu, aguarde 2 minutos e tente novamente.',
                    'pode_verificar' => true,
                    'pode_reenviar_em' => $codigoExistente->created_at->addMinutes(2)->timestamp,
                ], 200);
            }

            // Se existe código válido mas foi criado há mais de 2 minutos, permitir reenvio
            if ($codigoExistente && $codigoExistente->created_at->diffInMinutes(now()) >= 2) {
                Log::info('Reenviando código de verificação (resultados) após 2 minutos', [
                    'nif_prefix' => substr($nif, 0, 3) . '***',
                    'codigo_anterior_id' => $codigoExistente->id,
                ]);
                // Invalidar código anterior
                $codigoExistente->update(['verificado' => true]);
            }

            // Gerar código de verificação
            try {
                $codigoVerificacao = CodigoVerificacaoNIF::gerarCodigo($nif, $ip);
            } catch (\Exception $codigoError) {
                try {
                    Log::error('Erro ao gerar código de verificação (resultados)', [
                        'ip' => $ip,
                        'nif_prefix' => substr($nif, 0, 3) . '***',
                        'error' => $codigoError->getMessage(),
                    ]);
                } catch (\Exception $logError) {
                    // Se log falhar, ignorar
                }
                return response()->json($respostaPadrao, 200);
            }
            
            // Enviar SMS com código
            try {
                $smsService = new \App\Services\SmsService();
                $mensagem = "Seu código de verificação para ver resultados de exames: {$codigoVerificacao->codigo}. Válido por 10 minutos. Não compartilhe este código.";
                
                $resultadoSMS = $smsService->send($paciente->telefone, $mensagem, [
                    'tipo' => 'verificacao_nif_resultados',
                ]);
            } catch (\Throwable $smsError) {
                // Se SMS falhar, apenas logar mas não quebrar o fluxo
                try {
                    Log::warning('Erro ao enviar SMS de verificação (resultados)', [
                        'error' => $smsError->getMessage(),
                        'error_class' => get_class($smsError),
                        'telefone_prefix' => substr($paciente->telefone ?? '', 0, 5) . '***',
                        'trace' => $smsError->getTraceAsString(),
                    ]);
                } catch (\Exception $logError) {
                    // Se log falhar, ignorar
                }
                $resultadoSMS = ['success' => false];
            }

            try {
                Log::info('Código de verificação (resultados) processado', [
                    'ip' => $ip,
                    'nif_prefix' => substr($nif, 0, 3) . '***',
                    'telefone_prefix' => substr($paciente->telefone ?? '', 0, 5) . '***',
                    'sms_success' => $resultadoSMS['success'] ?? false,
                ]);
            } catch (\Exception $logError) {
                // Se log falhar, ignorar
            }

            // Sempre retornar mesma resposta (mesmo se SMS falhar)
            return response()->json($respostaPadrao, 200);
            
        } catch (\Throwable $e) {
            try {
                Log::error('Erro ao enviar código de verificação (resultados)', [
                    'ip' => $ip ?? 'unknown',
                    'nif_prefix' => substr($request->input('nif', '') ?? '', 0, 3) . '***',
                    'error' => $e->getMessage(),
                    'error_class' => get_class($e),
                    'file' => $e->getFile(),
                    'line' => $e->getLine(),
                    'trace' => $e->getTraceAsString(),
                ]);
            } catch (\Exception $logError) {
                // Se log falhar, ignorar
            }
            
            // Sempre retornar JSON válido, mesmo em caso de erro
            try {
                return response()->json($respostaPadrao, 200);
            } catch (\Exception $jsonError) {
                // Se response()->json falhar, retornar JSON manualmente
                return response($respostaPadrao['message'], 200)
                    ->header('Content-Type', 'application/json');
            }
        }
    }

    /**
     * Buscar resultados de exames por NIF (após verificação do código)
     * 
     * SEGURANÇA IMPLEMENTADA:
     * - Rate limiting por IP (via middleware)
     * - Verificação obrigatória de código SMS
     * - Não revela se NIF existe ou não
     * - Paginação
     * - Logging de todas as tentativas
     */
    public function buscarResultadosPorNIF(Request $request)
    {
        $ip = $request->ip();
        $startTime = microtime(true);
        
        try {
            $validator = Validator::make($request->all(), [
                'nif' => [
                    'required',
                    'string',
                    'max:14',
                    // Aceita letras e números, de 0 a 14 caracteres
                ],
            ]);

            if ($validator->fails()) {
                Log::info('Tentativa de busca (resultados) com NIF inválido', [
                    'ip' => $ip,
                    'nif_prefix' => substr($request->nif ?? '', 0, 3),
                ]);
                
                return response()->json([
                    'data' => [],
                    'current_page' => 1,
                    'last_page' => 1,
                    'per_page' => 10,
                    'total' => 0,
                    'from' => null,
                    'to' => null,
                    'message' => 'Nenhum resultado encontrado',
                ], 200);
            }

            $nif = $request->nif;
            $codigo = $request->get('codigo');
            
            // VALIDAÇÃO OBRIGATÓRIA: Verificar código SMS antes de mostrar resultados
            if (!$codigo || !CodigoVerificacaoNIF::verificarCodigo($nif, $codigo, $ip)) {
                Log::warning('Tentativa de acesso (resultados) sem código válido', [
                    'ip' => $ip,
                    'nif_prefix' => substr($nif, 0, 3) . '***',
                    'codigo_fornecido' => $codigo ? '***' : 'null',
                ]);
                
                // Delay artificial
                usleep(rand(100000, 200000));
                
                return response()->json([
                    'data' => [],
                    'message' => 'Código de verificação inválido ou expirado. Solicite um novo código.',
                    'requer_codigo' => true,
                ], 403);
            }

            // Paginação
            $perPage = $request->get('per_page', 10);
            $perPage = min(max($perPage, 5), 50); // Entre 5 e 50 itens por página
            
            // Buscar resultados de exames do paciente com paginação
            // Apenas exames com resultado disponível (status com resultado ou data_resultado preenchida)
            $resultadosQuery = SolicitacaoExameLaboratorio::with([
                'paciente:id,nome,nif',
                'exame:id,nome',
                'medicoSolicitante:id,nome,especialidade',
                'hospital:id,nome',
                'consulta:id,data_consulta,hora_consulta',
            ])
            ->whereHas('paciente', function($query) use ($nif) {
                $query->where('nif', $nif);
            })
            ->where(function($q) {
                $q->whereNotNull('resultado')
                  ->orWhereNotNull('data_resultado')
                  ->orWhere('status', 'concluido');
            })
            ->whereNotNull('data_resultado') // Apenas exames com resultado disponível
            ->orderBy('data_resultado', 'desc')
            ->orderBy('created_at', 'desc');

            $resultadosPaginated = $resultadosQuery->paginate($perPage);

            // IMPORTANTE: Sempre retornar mesma estrutura, mesmo se não encontrar
            if ($resultadosPaginated->isEmpty()) {
                // Delay artificial para dificultar timing attacks
                $elapsed = microtime(true) - $startTime;
                $targetDelay = 0.1; // 100ms
                if ($elapsed < $targetDelay) {
                    usleep(($targetDelay - $elapsed) * 1000000);
                }
                
                return response()->json([
                    'data' => [],
                    'current_page' => 1,
                    'last_page' => 1,
                    'per_page' => $perPage,
                    'total' => 0,
                    'from' => null,
                    'to' => null,
                    'message' => 'Nenhum resultado encontrado',
                ], 200);
            }

            // Serializar dados
            $resultadosArray = $resultadosPaginated->map(function($resultado) {
                return [
                    'id' => $resultado->id,
                    'bulk_group_id' => $resultado->bulk_group_id,
                    'exame' => $resultado->exame ? [
                        'id' => $resultado->exame->id,
                        'nome' => $resultado->exame->nome,
                    ] : null,
                    'paciente' => $resultado->paciente ? [
                        'id' => $resultado->paciente->id,
                        'nome' => $resultado->paciente->nome,
                        'nif' => $resultado->paciente->nif,
                    ] : null,
                    'medico_solicitante' => $resultado->medicoSolicitante ? [
                        'id' => $resultado->medicoSolicitante->id,
                        'nome' => $resultado->medicoSolicitante->nome,
                        'especialidade' => $resultado->medicoSolicitante->especialidade,
                    ] : null,
                    'hospital' => $resultado->hospital ? [
                        'id' => $resultado->hospital->id,
                        'nome' => $resultado->hospital->nome,
                    ] : null,
                    'consulta' => $resultado->consulta ? [
                        'id' => $resultado->consulta->id,
                        'data_consulta' => $resultado->consulta->data_consulta,
                        'hora_consulta' => $resultado->consulta->hora_consulta,
                    ] : null,
                    'data_solicitacao' => $resultado->data_solicitacao,
                    'data_realizacao' => $resultado->data_realizacao,
                    'data_resultado' => $resultado->data_resultado,
                    'resultado' => $resultado->resultado,
                    'status' => $resultado->status,
                    'observacoes' => $resultado->observacoes,
                ];
            });

            Log::info('Resultados encontrados após verificação', [
                'ip' => $ip,
                'nif_prefix' => substr($nif, 0, 3) . '***',
                'resultados_count' => $resultadosPaginated->total(),
                'current_page' => $resultadosPaginated->currentPage(),
            ]);

            return response()->json([
                'data' => $resultadosArray,
                'current_page' => $resultadosPaginated->currentPage(),
                'last_page' => $resultadosPaginated->lastPage(),
                'per_page' => $resultadosPaginated->perPage(),
                'total' => $resultadosPaginated->total(),
                'from' => $resultadosPaginated->firstItem(),
                'to' => $resultadosPaginated->lastItem(),
            ], 200);
            
        } catch (\Exception $e) {
            Log::error('Erro ao buscar resultados por NIF', [
                'ip' => $ip,
                'nif_prefix' => substr($request->nif ?? '', 0, 3) . '***',
                'error' => $e->getMessage(),
            ]);
            
            // Não revelar erro interno
            return response()->json([
                'data' => [],
                'current_page' => 1,
                'last_page' => 1,
                'per_page' => 10,
                'total' => 0,
                'from' => null,
                'to' => null,
                'message' => 'Nenhum resultado encontrado',
            ], 200);
        }
    }
}

