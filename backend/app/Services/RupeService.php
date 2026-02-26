<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class RupeService
{
    private $apiUrl;
    private $username;
    private $password;
    private $hospitalId;
    private $sistemaOrigemPadrao;

    public function __construct($hospitalId = null)
    {
        $this->hospitalId = $hospitalId;
        
        // URL base da API RUPE oficial do Ministério das Finanças
        // URL base: http://sifphml.minfin.gov.ao/sigfe/tributario/receita/ape/v5/
        // Nota: Usando HTTP (sem HTTPS) conforme testado e funcionando no servidor
        $defaultUrl = env('RUPE_API_URL', 'http://sifphml.minfin.gov.ao/sigfe/tributario/receita/ape/v5');
        
        // Remover barra final da URL para evitar barras duplas ao concatenar endpoints
        $this->apiUrl = rtrim($defaultUrl, '/');
        
        // Credenciais e sistema origem são específicos por hospital
        // Buscar configurações do hospital nas configurações do sistema
        if ($hospitalId) {
            // Credenciais específicas do hospital (configuráveis pelo admin master)
            $this->username = \App\Models\ConfiguracaoSistema::getValor('rupe_api_username', $hospitalId, env('RUPE_API_USERNAME', 'ws.hml.sgsk'));
            $this->password = \App\Models\ConfiguracaoSistema::getValor('rupe_api_password', $hospitalId, env('RUPE_API_PASSWORD', 'mfn565632026'));
            
            // Sistema origem específico do hospital (OBRIGATÓRIO - configurável pelo admin master)
            // Ex: HGBA, HGBC, HGBN, etc.
            // NÃO há valor padrão - deve ser configurado pelo admin master para cada hospital
            $this->sistemaOrigemPadrao = \App\Models\ConfiguracaoSistema::getValor('rupe_sistema_origem', $hospitalId);
            
            // Se não encontrou sistema origem configurado, usar variável de ambiente (se disponível)
            if (empty($this->sistemaOrigemPadrao)) {
                $this->sistemaOrigemPadrao = env('RUPE_SISTEMA_ORIGEM'); // Sem valor padrão hardcoded
            }
        } else {
            // Fallback para variáveis de ambiente se não tiver hospital_id
            $this->username = env('RUPE_API_USERNAME', 'ws.hml.sgsk');
            $this->password = env('RUPE_API_PASSWORD', 'mfn565632026');
            $this->sistemaOrigemPadrao = env('RUPE_SISTEMA_ORIGEM'); // Sem valor padrão hardcoded
        }
    }

    /**
     * Obter próximo número sequencial para RUPE
     * Conta quantas RUPEs já foram geradas e retorna o próximo número
     * Este número é infinito e aumenta a cada RUPE gerada
     * Suporta até bilhões de RUPEs com padding dinâmico
     */
    private function getProximoSequencialRupe()
    {
        // Contar quantas RUPEs já foram geradas no sistema
        $totalRupesGeradas = \App\Models\Consulta::where('rupe_gerado', true)->count();
        
        // Retornar o próximo número sequencial (começa em 1)
        return $totalRupesGeradas + 1;
    }

    /**
     * Formatar número sequencial com padding dinâmico
     * Ajusta o número de dígitos conforme necessário (mínimo 6, máximo conforme necessário)
     */
    private function formatarSequencial($numero)
    {
        // Mínimo de 6 dígitos, mas aumenta automaticamente se necessário
        // Exemplos: 1 → 000001, 100 → 000100, 1000 → 001000, 1000000 → 1000000
        $digitosMinimos = 6;
        
        // Se o número já tem mais dígitos que o mínimo, usar o tamanho necessário
        $numeroDigitos = strlen((string)$numero);
        $digitosNecessarios = max($digitosMinimos, $numeroDigitos);
        
        return str_pad($numero, $digitosNecessarios, '0', STR_PAD_LEFT);
    }

    /**
     * Gerar RUPE para uma consulta
     *
     * @param array $data Dados da consulta e paciente
     * @return array|null
     */
    public function gerarRupe(array $data)
    {
        try {
            // idOrigem = sistemaOrigem + número sequencial infinito (com zeros à esquerda)
            // O número sequencial aumenta a cada RUPE gerada, independente do ID da consulta
            // Formato: sistemaOrigem + número com 6 dígitos (ex: HGBA000001, HGBC000001, ...)
            // Sistema origem OBRIGATÓRIO - deve vir dos dados ou das configurações do hospital (configurado pelo admin master)
            $sistemaOrigem = $data['sistema_origem'] ?? $this->sistemaOrigemPadrao;
            
            // Validar se sistema origem foi definido (obrigatório - sem padrão)
            if (empty($sistemaOrigem)) {
                Log::error('RupeService: Sistema origem não configurado', [
                    'hospital_id' => $this->hospitalId,
                    'data_keys' => array_keys($data),
                    'sistema_origem_no_data' => isset($data['sistema_origem']),
                    'sistema_origem_padrao' => $this->sistemaOrigemPadrao,
                ]);
                return [
                    'success' => false,
                    'message' => 'Sistema origem não configurado para este hospital. Por favor, configure através do admin master nas configurações do sistema.',
                    'id_origem' => null,
                ];
            }
            
            // Se id_origem não foi fornecido, gerar usando contador sequencial infinito
            // O padding é dinâmico: mínimo 6 dígitos, aumenta conforme necessário
            if (isset($data['id_origem']) && !empty($data['id_origem'])) {
                $idOrigem = $data['id_origem'];
            } else {
                $sequencial = $this->getProximoSequencialRupe();
                $sequencialFormatado = $this->formatarSequencial($sequencial);
                $idOrigem = $sistemaOrigem . $sequencialFormatado;
            }
            
            // Formato do payload conforme documentação oficial
            // Exemplo: { "sistemaOrigem": "HGBA", "idOrigem": "HGBA003", ... }
            $payload = [
                'sistemaOrigem' => $sistemaOrigem,
                'idOrigem' => $idOrigem,
                'nif' => $data['nif'],
                'cdRepFiscal' => $data['cd_rep_fiscal'] ?? '',
                'dtReferencia' => $data['data_referencia'] ?? date('Y-m-d'),
                'dtValidade' => $data['data_validade'] ?? date('Y-m-d', strtotime('+14 days')),
                'observacao' => $data['observacao'] ?? 'HML-HGBA',
                'multas' => $data['multas'] ?? '',
                'ImpostosCollection' => [
                    'codigoImposto' => $data['codigo_imposto'] ?? '01O',
                    'valor' => (string) ($data['valor'] ?? 0),
                ],
                'AtributosCollection' => [
                    'nome' => $data['atributo_nome'] ?? '',
                    'valor' => $data['atributo_valor'] ?? '',
                ],
            ];

            // Log do payload antes de enviar (incluindo idOrigem)
            Log::info('RupeService: Enviando requisição para gerar DC', [
                'idOrigem' => $idOrigem,
                'sistemaOrigem' => $sistemaOrigem,
                'nif' => $data['nif'],
                'valor' => $data['valor'] ?? 0,
                'payload_keys' => array_keys($payload),
            ]);

            // Usando HTTP (sem SSL) conforme funcionamento confirmado no servidor
            $response = Http::withBasicAuth($this->username, $this->password)
                ->withHeaders([
                    'Content-Type' => 'application/json',
                    'Accept' => 'application/json',
                ])
                ->timeout(60)
                ->connectTimeout(60)
                ->post("{$this->apiUrl}/gerarDC", $payload);

            if ($response->successful()) {
                $result = $response->json();
                
                // Status "S" = Sucesso, Status "E" = Erro de negócio
                if (isset($result['status']) && $result['status'] === 'S' && isset($result['DC'][0])) {
                    $dc = $result['DC'][0];
                    
                    return [
                        'success' => true,
                        'numero_rupe' => $dc['numeroRUP'] ?? null,
                        'numero_dc' => $dc['numeroDC'] ?? null,
                        'valor' => $dc['valor'] ?? null,
                        'parcela' => $dc['parcela'] ?? 1,
                        'data_vencimento' => $dc['dtVencimento'] ?? null,
                        'id_origem' => $result['idOrigem'] ?? $idOrigem, // Usar o idOrigem enviado se não vier na resposta
                    ];
                } else {
                    // Extrair mensagem de erro da API (pode estar em Error.TypeFault[].errorMsg)
                    $mensagemErro = 'Erro desconhecido ao gerar RUPE';
                    
                    if (isset($result['Error']['TypeFault'][0]['errorMsg'])) {
                        $mensagemErro = $result['Error']['TypeFault'][0]['errorMsg'];
                    } elseif (isset($result['mensagem'])) {
                        $mensagemErro = $result['mensagem'];
                    } elseif (isset($result['Error']['TypeFault'][0]['errorCode'])) {
                        $mensagemErro = 'Erro ao gerar RUPE (Código: ' . $result['Error']['TypeFault'][0]['errorCode'] . ')';
                    }
                    
                    Log::error('Erro ao gerar RUPE: Status não é S ou erro de negócio', [
                        'status' => $result['status'] ?? null,
                        'response' => $result,
                        'idOrigem_enviado' => $idOrigem,
                        'payload' => $payload,
                    ]);
                    
                    return [
                        'success' => false,
                        'message' => $mensagemErro,
                        'id_origem' => $idOrigem, // Sempre retornar o idOrigem enviado
                        'status_api' => $result['status'] ?? null,
                    ];
                }
            } else {
                $errorBody = $response->json();
                $errorMessage = $errorBody['mensagem'] ?? 'Erro ao comunicar com API RUPE';
                Log::error('Erro HTTP ao gerar RUPE', [
                    'status' => $response->status(),
                    'response' => $response->body(),
                    'idOrigem_enviado' => $idOrigem,
                    'payload' => $payload,
                ]);
                
                return [
                    'success' => false,
                    'message' => $errorMessage,
                    'id_origem' => $idOrigem, // Sempre retornar o idOrigem enviado
                ];
            }
        } catch (\Exception $e) {
            // Tentar obter idOrigem mesmo em caso de exceção
            $idOrigemExcecao = null;
            try {
                $sistemaOrigemTemp = $data['sistema_origem'] ?? 'HGBA';
                if (isset($data['id_origem']) && !empty($data['id_origem'])) {
                    $idOrigemExcecao = $data['id_origem'];
                } else {
                    $sequencial = $this->getProximoSequencialRupe();
                    $sequencialFormatado = $this->formatarSequencial($sequencial);
                    $idOrigemExcecao = $sistemaOrigemTemp . $sequencialFormatado;
                }
            } catch (\Exception $e2) {
                // Ignorar erro ao tentar gerar idOrigem
            }
            
            Log::error('Exceção ao gerar RUPE', [
                'message' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
                'idOrigem_tentado' => $idOrigemExcecao,
            ]);
            
            return [
                'success' => false,
                'message' => 'Erro ao comunicar com API RUPE: ' . $e->getMessage(),
                'id_origem' => $idOrigemExcecao, // Retornar idOrigem mesmo em caso de exceção
            ];
        }
    }

    /**
     * Consultar RUPE
     *
     * @param string $numeroDC Número do DC ou RUPE
     * @return array|null
     */
    public function consultarRupe(string $numeroDC)
    {
        try {
            $response = Http::withBasicAuth($this->username, $this->password)
                ->timeout(30)
                ->get("{$this->apiUrl}/obterDC", [
                    'numeroDC' => $numeroDC,
                    'tipoDC' => 'RUPE',
                ]);

            if ($response->successful()) {
                $result = $response->json();
                
                if (isset($result['status']) && $result['status'] === 'S') {
                    return [
                        'success' => true,
                        'data' => $result,
                    ];
                } else {
                    return [
                        'success' => false,
                        'message' => $result['mensagem'] ?? 'RUPE não encontrada',
                    ];
                }
            } else {
                return [
                    'success' => false,
                    'message' => 'Erro ao consultar RUPE',
                ];
            }
        } catch (\Exception $e) {
            Log::error('Exceção ao consultar RUPE', [
                'message' => $e->getMessage(),
            ]);
            
            return [
                'success' => false,
                'message' => 'Erro ao comunicar com API RUPE: ' . $e->getMessage(),
            ];
        }
    }

    /**
     * Pagar RUPE
     *
     * @param string $numeroRUPE Número da RUPE
     * @param array $dadosPagamento Dados do pagamento
     * @return array
     */
    public function pagarRupe(string $numeroRUPE, array $dadosPagamento = [])
    {
        try {
            $payload = [
                'numeroRUPE' => $numeroRUPE,
                'sitDC' => 'P', // P = Paga
                'balcaoPagamento' => $dadosPagamento['balcao_pagamento'] ?? '',
                'bancoPagamento' => $dadosPagamento['banco_pagamento'] ?? '',
                'autenticacao' => $dadosPagamento['autenticacao'] ?? '',
                'observacao' => $dadosPagamento['observacao'] ?? 'Pagamento realizado',
            ];

            $response = Http::withBasicAuth($this->username, $this->password)
                ->timeout(30)
                ->post("{$this->apiUrl}/pagarDC", $payload);

            if ($response->successful()) {
                $result = $response->json();
                
                if (isset($result['status']) && $result['status'] === 'S') {
                    return [
                        'success' => true,
                        'message' => $result['mensagem'] ?? 'RUPE paga com sucesso',
                        'data' => $result['DC'] ?? null,
                    ];
                } else {
                    return [
                        'success' => false,
                        'message' => $result['mensagem'] ?? 'Erro ao pagar RUPE',
                    ];
                }
            } else {
                return [
                    'success' => false,
                    'message' => 'Erro ao comunicar com API RUPE',
                ];
            }
        } catch (\Exception $e) {
            Log::error('Exceção ao pagar RUPE', [
                'message' => $e->getMessage(),
            ]);
            
            return [
                'success' => false,
                'message' => 'Erro ao comunicar com API RUPE: ' . $e->getMessage(),
            ];
        }
    }

    /**
     * Cancelar RUPE
     *
     * @param string $numeroRUPE Número da RUPE ou DC
     * @param string|null $numeroDC Número do DC (opcional)
     * @param string|null $sistemaOrigem Sistema de origem (opcional)
     * @param string|null $idOrigem ID de origem (opcional)
     * @return array
     */
    public function cancelarRupe(string $numeroRUPE, string $numeroDC = null, string $sistemaOrigem = null, string $idOrigem = null)
    {
        try {
            $payload = [
                'numeroRUPE' => $numeroRUPE,
            ];

            if ($numeroDC) {
                $payload['numeroDC'] = $numeroDC;
            }
            if ($sistemaOrigem) {
                $payload['sistemaOrigem'] = $sistemaOrigem;
            }
            if ($idOrigem) {
                $payload['idOrigem'] = $idOrigem;
            }

            $response = Http::withBasicAuth($this->username, $this->password)
                ->timeout(30)
                ->post("{$this->apiUrl}/cancelarDC", $payload);

            if ($response->successful()) {
                $result = $response->json();
                
                if (isset($result['status']) && $result['status'] === 'S') {
                    return [
                        'success' => true,
                        'message' => $result['mensagem'] ?? 'RUPE cancelada com sucesso',
                    ];
                } else {
                    return [
                        'success' => false,
                        'message' => $result['mensagem'] ?? 'Erro ao cancelar RUPE',
                    ];
                }
            } else {
                return [
                    'success' => false,
                    'message' => 'Erro ao comunicar com API RUPE',
                ];
            }
        } catch (\Exception $e) {
            Log::error('Exceção ao cancelar RUPE', [
                'message' => $e->getMessage(),
            ]);
            
            return [
                'success' => false,
                'message' => 'Erro ao comunicar com API RUPE: ' . $e->getMessage(),
            ];
        }
    }

    /**
     * Listar RUPEs por período
     *
     * @param string $dataInicio Data inicial no formato YYYY-MM-DD
     * @param string $dataFim Data final no formato YYYY-MM-DD
     * @return array
     */
    public function listarPeriodoDC(string $dataInicio, string $dataFim)
    {
        try {
            $response = Http::withBasicAuth($this->username, $this->password)
                ->withHeaders([
                    'Content-Type' => 'application/json',
                    'Accept' => 'application/json',
                ])
                ->timeout(60)
                ->get("{$this->apiUrl}/listarPeriodoDC", [
                    'dataInicio' => $dataInicio,
                    'dataFim' => $dataFim,
                ]);

            if ($response->successful()) {
                $result = $response->json();
                
                if (isset($result['status']) && $result['status'] === 'S') {
                    return [
                        'success' => true,
                        'data' => $result,
                    ];
                } else {
                    return [
                        'success' => false,
                        'message' => $result['mensagem'] ?? 'Erro ao listar RUPEs do período',
                    ];
                }
            } else {
                Log::error('Erro HTTP ao listar RUPEs por período', [
                    'status' => $response->status(),
                    'response' => $response->body(),
                ]);
                
                return [
                    'success' => false,
                    'message' => 'Erro ao comunicar com API RUPE',
                ];
            }
        } catch (\Exception $e) {
            Log::error('Exceção ao listar RUPEs por período', [
                'message' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            
            return [
                'success' => false,
                'message' => 'Erro ao comunicar com API RUPE: ' . $e->getMessage(),
            ];
        }
    }
}

