<?php

namespace App\Services;

use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;

/**
 * Serviço para fazer upload de áudio para o Yeastar via métodos alternativos
 * 
 * Como a API de upload não funciona, tentamos:
 * 1. FTP/SSH (se acesso disponível)
 * 2. Hospedar publicamente e fazer Yeastar baixar (se suportar)
 * 3. Usar Call Flow Designer com TTS dinâmico
 */
class YeastarUploadService
{
    protected string $apiUrl;
    protected string $apiVersion;
    
    public function __construct()
    {
        $this->apiUrl = config('yeastar.api_url');
        $this->apiVersion = config('yeastar.api_version', 'v1.0');
    }
    
    /**
     * Tentar fazer upload via FTP/SSH (se acesso disponível)
     * 
     * @param string $audioPath Caminho local do arquivo
     * @param string $nomePrompt Nome do prompt (sem extensão)
     * @return array
     */
    public function uploadViaFtp(string $audioPath, string $nomePrompt): array
    {
        try {
            // Verificar se temos credenciais FTP/SSH configuradas
            $ftpHost = env('YEASTAR_FTP_HOST');
            $ftpUser = env('YEASTAR_FTP_USER');
            $ftpPass = env('YEASTAR_FTP_PASSWORD');
            $ftpPath = env('YEASTAR_FTP_PATH', '/var/lib/asterisk/sounds/custom/');
            
            if (empty($ftpHost) || empty($ftpUser)) {
                return ['success' => false, 'error' => 'Credenciais FTP não configuradas'];
            }
            
            Log::info('Yeastar FTP: Tentando upload via FTP', [
                'host' => $ftpHost,
                'path' => $ftpPath,
                'nome' => $nomePrompt,
            ]);
            
            // Tentar conexão FTP
            $connection = @ftp_connect($ftpHost);
            if (!$connection) {
                return ['success' => false, 'error' => 'Não foi possível conectar ao FTP'];
            }
            
            $login = @ftp_login($connection, $ftpUser, $ftpPass);
            if (!$login) {
                ftp_close($connection);
                return ['success' => false, 'error' => 'Falha na autenticação FTP'];
            }
            
            // Converter para formato compatível (WAV, GSM, etc.)
            $arquivoFinal = $this->converterParaFormatoCompativel($audioPath, $nomePrompt);
            
            // Fazer upload
            $remotePath = $ftpPath . $nomePrompt . '.wav';
            $upload = @ftp_put($connection, $remotePath, $arquivoFinal, FTP_BINARY);
            
            ftp_close($connection);
            
            if ($upload) {
                Log::info('Yeastar FTP: Upload bem-sucedido', [
                    'remote_path' => $remotePath,
                ]);
                return [
                    'success' => true,
                    'method' => 'ftp',
                    'prompt_name' => $nomePrompt,
                ];
            }
            
            return ['success' => false, 'error' => 'Falha ao fazer upload via FTP'];
            
        } catch (\Exception $e) {
            Log::error('Yeastar FTP: Exceção', ['erro' => $e->getMessage()]);
            return ['success' => false, 'error' => 'Exceção: ' . $e->getMessage()];
        }
    }
    
    /**
     * Converter áudio para formato compatível com Yeastar
     * 
     * @param string $audioPath Caminho do arquivo original
     * @param string $nomePrompt Nome do prompt
     * @return string Caminho do arquivo convertido
     */
    protected function converterParaFormatoCompativel(string $audioPath, string $nomePrompt): string
    {
        // Yeastar geralmente aceita: WAV (8kHz, mono), GSM, ULAW, ALAW
        $formatoDestino = storage_path('app/temp/' . $nomePrompt . '.wav');
        
        // Usar ffmpeg para converter (se disponível)
        if (shell_exec('which ffmpeg')) {
            $comando = sprintf(
                'ffmpeg -i "%s" -ar 8000 -ac 1 -f wav "%s" 2>&1',
                escapeshellarg($audioPath),
                escapeshellarg($formatoDestino)
            );
            
            exec($comando, $output, $returnCode);
            
            if ($returnCode === 0 && file_exists($formatoDestino)) {
                return $formatoDestino;
            }
        }
        
        // Se ffmpeg não disponível, retornar original
        return $audioPath;
    }
}
