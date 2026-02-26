<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ConfiguracaoSistema;
use Illuminate\Http\Request;

class ConfiguracaoSistemaController extends Controller
{
    /**
     * Obter todas as configurações (opcionalmente filtradas por hospital)
     */
    public function index(Request $request)
    {
        try {
            $query = ConfiguracaoSistema::query();
            
            if ($request->has('hospital_id')) {
                $query->where('hospital_id', $request->hospital_id);
            } else {
                // Se não especificar hospital_id, retorna apenas configurações globais
                $query->whereNull('hospital_id');
            }
            
            $configuracoes = $query->with('hospital:id,nome')->get()->map(function ($config) {
                return [
                    'id' => $config->id,
                    'chave' => $config->chave,
                    'valor' => $this->parseValor($config->valor, $config->tipo),
                    'tipo' => $config->tipo,
                    'descricao' => $config->descricao,
                    'hospital_id' => $config->hospital_id,
                    'hospital' => $config->hospital ? [
                        'id' => $config->hospital->id,
                        'nome' => $config->hospital->nome,
                    ] : null,
                ];
            });

            return response()->json($configuracoes);
        } catch (\Exception $e) {
            \Log::error('Erro ao buscar configurações: ' . $e->getMessage());
            return response()->json(['message' => 'Erro ao buscar configurações'], 500);
        }
    }

    /**
     * Obter uma configuração específica publicamente (sem autenticação)
     * Usado para configurações que precisam ser acessíveis no portal público
     * Se o usuário estiver autenticado, permite acesso a todas as configurações
     */
    public function showPublic(Request $request, $chave)
    {
        // Lista de configurações que podem ser acessadas publicamente
        $configuracoesPublicas = ['atribuicao_medico_manual', 'hospital_cobra_consulta', 'hospital_cobra_exame', 'sistema_multiprovincia'];
        
        // Tentar autenticar o usuário se houver token (opcional)
        $user = null;
        if ($request->bearerToken()) {
            try {
                $user = \Laravel\Sanctum\PersonalAccessToken::findToken($request->bearerToken())?->tokenable;
            } catch (\Exception $e) {
                // Ignorar erros de autenticação
            }
        }
        
        // Se o usuário estiver autenticado, permite acesso a todas as configurações
        if ($user) {
            // Definir o usuário no request para que show() possa usá-lo
            $request->setUserResolver(function () use ($user) {
                return $user;
            });
            return $this->show($request, $chave);
        }
        
        // Se não estiver autenticado, só permite configurações públicas
        if (!in_array($chave, $configuracoesPublicas)) {
            return response()->json(['message' => 'Configuração não disponível publicamente'], 403);
        }
        
        return $this->show($request, $chave);
    }

    /**
     * Obter uma configuração específica (por hospital ou global)
     */
    public function show(Request $request, $chave)
    {
        try {
            $hospitalId = $request->query('hospital_id');
            
            // Primeiro tenta buscar configuração específica do hospital
            $config = null;
            if ($hospitalId) {
                $config = ConfiguracaoSistema::where('chave', $chave)
                    ->where('hospital_id', $hospitalId)
                    ->with('hospital:id,nome')
                    ->first();
            }
            
            // Se não encontrou configuração do hospital, busca configuração global
            if (!$config) {
                $config = ConfiguracaoSistema::where('chave', $chave)
                    ->whereNull('hospital_id')
                    ->first();
            }

            // Se não encontrou, criar configuração padrão baseada na chave
            if (!$config) {
                $defaultConfigs = $this->getDefaultConfigs();
                
                if (isset($defaultConfigs[$chave])) {
                    try {
                        $default = $defaultConfigs[$chave];
                        $config = ConfiguracaoSistema::create([
                            'chave' => $chave,
                            'valor' => is_bool($default['valor']) ? ($default['valor'] ? 'true' : 'false') : (string) $default['valor'],
                            'tipo' => $default['tipo'],
                            'descricao' => $default['descricao'],
                            'hospital_id' => null,
                        ]);
                        // Carregar relacionamento hospital (será null, mas evita erro)
                        $config->load('hospital:id,nome');
                        \Log::info("Configuração '{$chave}' criada automaticamente com valor padrão");
                    } catch (\Exception $e) {
                        \Log::error("Erro ao criar configuração padrão '{$chave}': " . $e->getMessage());
                        // Se falhar ao criar, retornar valor padrão mesmo assim
                        return response()->json([
                            'id' => null,
                            'chave' => $chave,
                            'valor' => $default['valor'],
                            'tipo' => $default['tipo'],
                            'descricao' => $default['descricao'],
                            'hospital_id' => null,
                            'hospital' => null,
                        ]);
                    }
                } else {
                    \Log::warning("Configuração '{$chave}' não encontrada e sem padrão definido");
                return response()->json(['message' => 'Configuração não encontrada'], 404);
                }
            }

            return response()->json([
                'id' => $config->id,
                'chave' => $config->chave,
                'valor' => $this->parseValor($config->valor, $config->tipo),
                'tipo' => $config->tipo,
                'descricao' => $config->descricao,
                'hospital_id' => $config->hospital_id,
                'hospital' => $config->hospital ? [
                    'id' => $config->hospital->id,
                    'nome' => $config->hospital->nome,
                ] : null,
            ]);
        } catch (\Exception $e) {
            \Log::error('Erro ao buscar configuração: ' . $e->getMessage());
            return response()->json(['message' => 'Erro ao buscar configuração'], 500);
        }
    }

    /**
     * Atualizar uma configuração (por hospital ou global)
     */
    public function update(Request $request, $chave)
    {
        try {
            // Validação customizada para hospital_id
            $rules = [
                'valor' => 'nullable', // Permitir null ou string vazia
                'tipo' => 'nullable|string',
                'descricao' => 'nullable|string',
            ];
            
            if ($request->has('hospital_id') && $request->input('hospital_id') !== null) {
                $rules['hospital_id'] = 'required|integer|exists:hospitais,id';
            } else {
                $rules['hospital_id'] = 'nullable';
            }
            
            $request->validate($rules, [
                'hospital_id.integer' => 'O ID do hospital deve ser um número',
                'hospital_id.exists' => 'Hospital não encontrado',
            ]);
            
            // Se valor não foi fornecido ou é null, usar string vazia
            $valor = $request->input('valor', '');

            $hospitalId = $request->has('hospital_id') && $request->input('hospital_id') !== null 
                ? (int) $request->input('hospital_id') 
                : null;
            
            // Obter valor do request (pode ser string vazia)
            $valorRequest = $request->input('valor', '');
            
            // Buscar ou criar configuração
            $config = ConfiguracaoSistema::where('chave', $chave)
                ->where(function($query) use ($hospitalId) {
                    if ($hospitalId === null) {
                        $query->whereNull('hospital_id');
                    } else {
                        $query->where('hospital_id', $hospitalId);
                    }
                })
                ->first();
            
            if (!$config) {
                // Se não existe, buscar configuração global para pegar tipo e descrição
                $globalConfig = ConfiguracaoSistema::where('chave', $chave)
                    ->whereNull('hospital_id')
                    ->first();
                
                // Se não existe global, verificar se há padrão definido
                if (!$globalConfig) {
                    $defaultConfigs = $this->getDefaultConfigs();
                    if (isset($defaultConfigs[$chave])) {
                        $default = $defaultConfigs[$chave];
                        $tipo = $request->input('tipo', $default['tipo']);
                        $descricao = $request->input('descricao', $default['descricao']);
                    } else {
                        // Se não tem padrão e não tem tipo/descricao no request, retornar erro
                        if (!$request->has('tipo')) {
                            return response()->json(['message' => 'Configuração não encontrada e tipo não fornecido'], 404);
                        }
                        $tipo = $request->input('tipo');
                        $descricao = $request->input('descricao', '');
                    }
                } else {
                    $tipo = $request->input('tipo', $globalConfig->tipo);
                    $descricao = $request->input('descricao', $globalConfig->descricao);
                }
                
                // Converter valor baseado no tipo antes de salvar
                if ($tipo === 'boolean') {
                    $valor = is_bool($valorRequest) ? ($valorRequest ? 'true' : 'false') : (string) $valorRequest;
                } elseif ($tipo === 'integer') {
                    $valor = (string) (int) $valorRequest;
                } else {
                    $valor = (string) $valorRequest;
                }
                
                // Usar updateOrCreate para evitar erro de duplicata
                $config = ConfiguracaoSistema::updateOrCreate(
                    [
                        'chave' => $chave,
                        'hospital_id' => $hospitalId,
                    ],
                    [
                        'tipo' => $tipo,
                        'descricao' => $descricao,
                        'valor' => $valor,
                    ]
                );
            } else {
                // Converter valor baseado no tipo
                if ($config->tipo === 'boolean') {
                    $valor = is_bool($valorRequest) ? ($valorRequest ? 'true' : 'false') : (string) $valorRequest;
                } elseif ($config->tipo === 'integer') {
                    $valor = (string) (int) $valorRequest;
                } else {
                    $valor = (string) $valorRequest;
                }

                $updateData = ['valor' => $valor];
                
                // Atualizar tipo e descrição se fornecidos
                if ($request->has('tipo')) {
                    $updateData['tipo'] = $request->input('tipo');
                }
                if ($request->has('descricao')) {
                    $updateData['descricao'] = $request->input('descricao');
                }

                $config->update($updateData);
            }

            $config->load('hospital:id,nome');

            return response()->json([
                'message' => 'Configuração atualizada com sucesso',
                'configuracao' => [
                    'id' => $config->id,
                    'chave' => $config->chave,
                    'valor' => $this->parseValor($config->valor, $config->tipo),
                    'tipo' => $config->tipo,
                    'descricao' => $config->descricao,
                    'hospital_id' => $config->hospital_id,
                    'hospital' => $config->hospital ? [
                        'id' => $config->hospital->id,
                        'nome' => $config->hospital->nome,
                    ] : null,
                ],
            ]);
        } catch (\Illuminate\Validation\ValidationException $e) {
            \Log::error('Erro de validação ao atualizar configuração: ' . json_encode($e->errors()));
            return response()->json([
                'message' => 'Erro de validação',
                'errors' => $e->errors()
            ], 422);
        } catch (\Exception $e) {
            \Log::error('Erro ao atualizar configuração: ' . $e->getMessage());
            \Log::error('Stack trace: ' . $e->getTraceAsString());
            return response()->json([
                'message' => 'Erro ao atualizar configuração: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Parse valor baseado no tipo
     */
    private function parseValor($valor, $tipo)
    {
        switch ($tipo) {
            case 'boolean':
                return filter_var($valor, FILTER_VALIDATE_BOOLEAN);
            case 'integer':
                return (int) $valor;
            default:
                return $valor;
        }
    }

    /**
     * Obter configurações padrão do sistema
     */
    private function getDefaultConfigs()
    {
        return [
            'atribuicao_medico_manual' => [
                'valor' => false,
                'tipo' => 'boolean',
                'descricao' => 'Permitir atribuição manual de médico nas consultas. Se desativado, o sistema atribui automaticamente.',
            ],
            'sms_enviar_confirmacao' => [
                'valor' => false,
                'tipo' => 'boolean',
                'descricao' => 'Enviar SMS quando consulta é confirmada',
            ],
            'sms_enviar_cancelamento' => [
                'valor' => false,
                'tipo' => 'boolean',
                'descricao' => 'Enviar SMS quando consulta é cancelada',
            ],
            'sms_enviar_lembrete' => [
                'valor' => false,
                'tipo' => 'boolean',
                'descricao' => 'Enviar SMS de lembrete antes da consulta',
            ],
            'sms_lembrete_horas_antes' => [
                'valor' => 24,
                'tipo' => 'integer',
                'descricao' => 'Horas antes da consulta para enviar lembrete',
            ],
            'sms_mensagem_confirmacao' => [
                'valor' => "Olá {nome_paciente}, sua consulta foi confirmada! Data: {data_consulta}. Especialidade: {especialidade}. Médico: {medico}. Hospital: {hospital}. Compareça na data agendada.",
                'tipo' => 'text',
                'descricao' => 'Mensagem de SMS para confirmação de consulta. Placeholders: {nome_paciente}, {data_consulta}, {especialidade}, {medico}, {hospital}',
            ],
            'sms_mensagem_cancelamento' => [
                'valor' => "Olá {nome_paciente}, sua consulta do dia {data_consulta} no {hospital} foi cancelada. Para reagendar, entre em contato conosco.",
                'tipo' => 'text',
                'descricao' => 'Mensagem de SMS para cancelamento de consulta. Placeholders: {nome_paciente}, {data_consulta}, {hospital}',
            ],
            'sms_mensagem_lembrete' => [
                'valor' => "Olá {nome_paciente}, lembrete: você tem consulta agendada para {data_consulta}. Especialidade: {especialidade}. Médico: {medico}. Hospital: {hospital}. Compareça na data agendada.",
                'tipo' => 'text',
                'descricao' => 'Mensagem de SMS para lembrete de consulta. Placeholders: {nome_paciente}, {data_consulta}, {especialidade}, {medico}, {hospital}',
            ],
            'hospital_cobra_consulta' => [
                'valor' => false,
                'tipo' => 'boolean',
                'descricao' => 'Se o hospital cobra consultas. Quando ativado, apenas consultas pagas ou marcadas como "pedido" podem ser atendidas.',
            ],
            'hospital_cobra_exame' => [
                'valor' => false,
                'tipo' => 'boolean',
                'descricao' => 'Se o hospital cobra exames. Quando desativado, exames aceitos na triagem vão direto para o laboratório sem necessidade de pagamento.',
            ],
            'sistema_multiprovincia' => [
                'valor' => false,
                'tipo' => 'boolean',
                'descricao' => 'Se o sistema permite seleção de província antes de selecionar hospital. Quando ativado, o usuário deve selecionar a província primeiro.',
            ],
            'rupe_api_username' => [
                'valor' => '',
                'tipo' => 'string',
                'descricao' => 'Usuário para autenticação na API RUPE (específico por hospital)',
            ],
            'rupe_api_password' => [
                'valor' => '',
                'tipo' => 'string',
                'descricao' => 'Senha para autenticação na API RUPE (específico por hospital)',
            ],
            'rupe_sistema_origem' => [
                'valor' => '',
                'tipo' => 'string',
                'descricao' => 'Código do sistema origem para RUPE (OBRIGATÓRIO - específico por hospital). Ex: HGBA, HGBC, HGBN. Usado para gerar idOrigem no formato: SISTEMA000001. Deve ser configurado pelo admin master.',
            ],
            'valor_consulta_padrao' => [
                'valor' => '',
                'tipo' => 'integer',
                'descricao' => 'Valor padrão para consultas (em AOA). Usado quando gerar RUPE automaticamente para consultas do portal.',
            ],
            'codigo_imposto_padrao' => [
                'valor' => '',
                'tipo' => 'string',
                'descricao' => 'Código de imposto padrão para RUPEs gerados automaticamente.',
            ],
        ];
    }
}

