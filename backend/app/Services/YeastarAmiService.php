<?php

namespace App\Services;

use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Http;

/**
 * Serviço para interagir com Asterisk Manager Interface (AMI) do Yeastar
 * 
 * O Yeastar usa Asterisk por baixo, então podemos usar AMI para:
 * - Controlar chamadas em tempo real
 * - Tocar áudio dinamicamente
 * - Redirecionar chamadas para extensões que tocam áudio
 */
class YeastarAmiService
{
    protected string $amiHost;
    protected int $amiPort;
    protected string $amiUser;
    protected string $amiPassword;
    
    public function __construct()
    {
        $this->amiHost = config('yeastar.ami_host', config('yeastar.api_url'));
        $this->amiPort = (int) config('yeastar.ami_port', 5038);
        $this->amiUser = config('yeastar.ami_user', config('yeastar.from_extension', '1000'));
        $this->amiPassword = config('yeastar.ami_password', config('yeastar.sip_password'));
    }
    
    /**
     * Fazer chamada e tocar áudio via AMI
     * 
     * @param string $numero Número de destino
     * @param string $audioPath Caminho do arquivo de áudio
     * @return array
     */
    public function fazerChamadaComAudio(string $numero, string $audioPath): array
    {
        try {
            // Conectar ao AMI
            $connection = $this->conectarAmi();
            if (!$connection) {
                return ['success' => false, 'error' => 'Não foi possível conectar ao AMI'];
            }
            
            // Criar extensão temporária que toca o áudio
            $extensaoTemporaria = '999' . time(); // Extensão única
            
            // Originate chamada que vai para extensão que toca áudio
            $resultado = $this->originateChamada($connection, $numero, $extensaoTemporaria, $audioPath);
            
            fclose($connection);
            
            return $resultado;
            
        } catch (\Exception $e) {
            Log::error('Yeastar AMI: Exceção', ['erro' => $e->getMessage()]);
            return ['success' => false, 'error' => 'Exceção: ' . $e->getMessage()];
        }
    }
    
    /**
     * Conectar ao AMI
     * 
     * @return resource|false Socket connection
     */
    protected function conectarAmi()
    {
        try {
            $socket = @fsockopen($this->amiHost, $this->amiPort, $errno, $errstr, 5);
            if (!$socket) {
                Log::error('Yeastar AMI: Falha ao conectar', [
                    'host' => $this->amiHost,
                    'port' => $this->amiPort,
                    'erro' => "$errno: $errstr",
                ]);
                return false;
            }
            
            // Ler resposta de boas-vindas
            $response = fgets($socket, 1024);
            Log::info('Yeastar AMI: Conectado', ['response' => $response]);
            
            // Fazer login
            $login = "Action: Login\r\n";
            $login .= "Username: {$this->amiUser}\r\n";
            $login .= "Secret: {$this->amiPassword}\r\n";
            $login .= "\r\n";
            
            fwrite($socket, $login);
            
            // Ler resposta
            $response = '';
            while ($line = fgets($socket, 1024)) {
                $response .= $line;
                if (trim($line) === '') {
                    break;
                }
            }
            
            if (strpos($response, 'Success') !== false) {
                Log::info('Yeastar AMI: Login bem-sucedido');
                return $socket;
            }
            
            Log::error('Yeastar AMI: Falha no login', ['response' => $response]);
            fclose($socket);
            return false;
            
        } catch (\Exception $e) {
            Log::error('Yeastar AMI: Exceção ao conectar', ['erro' => $e->getMessage()]);
            return false;
        }
    }
    
    /**
     * Originate chamada via AMI
     * 
     * @param resource $socket Conexão AMI
     * @param string $numero Número de destino
     * @param string $extensao Extensão temporária
     * @param string $audioPath Caminho do áudio
     * @return array
     */
    protected function originateChamada($socket, string $numero, string $extensao, string $audioPath): array
    {
        try {
            // Originate chamada
            $action = "Action: Originate\r\n";
            $action .= "Channel: Local/{$extensao}@from-internal\r\n";
            $action .= "Exten: {$numero}\r\n";
            $action .= "Context: from-internal\r\n";
            $action .= "Priority: 1\r\n";
            $action .= "Async: true\r\n";
            $action .= "\r\n";
            
            fwrite($socket, $action);
            
            // Ler resposta
            $response = '';
            while ($line = fgets($socket, 1024)) {
                $response .= $line;
                if (trim($line) === '') {
                    break;
                }
            }
            
            Log::info('Yeastar AMI: Originate enviado', ['response' => $response]);
            
            if (strpos($response, 'Success') !== false) {
                return [
                    'success' => true,
                    'method' => 'ami',
                    'note' => 'Chamada iniciada via AMI. Áudio precisa ser tocado via dialplan.',
                ];
            }
            
            return ['success' => false, 'error' => 'Falha ao fazer originate via AMI'];
            
        } catch (\Exception $e) {
            Log::error('Yeastar AMI: Exceção ao fazer originate', ['erro' => $e->getMessage()]);
            return ['success' => false, 'error' => 'Exceção: ' . $e->getMessage()];
        }
    }
}
