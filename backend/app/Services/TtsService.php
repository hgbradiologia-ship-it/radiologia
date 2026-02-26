<?php

namespace App\Services;

use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;

class TtsService
{
    /**
     * Gerar áudio a partir de texto usando Google TTS (gratuito)
     * 
     * @param string $texto Texto para converter em áudio
     * @param string $idioma Idioma (pt-PT, pt-BR, en-US, etc.)
     * @param string $voz Voz (pt-PT-Wavenet-A, pt-BR-Wavenet-A, etc.)
     * @return array ['success' => bool, 'audio_path' => string|null, 'error' => string|null]
     */
    public function gerarAudio(string $texto, string $idioma = 'pt-PT', string $voz = 'pt-PT-Wavenet-A'): array
    {
        try {
            // Limpar texto (remover caracteres especiais que podem quebrar a URL)
            $textoLimpo = $this->limparTexto($texto);
            
            if (empty($textoLimpo)) {
                return ['success' => false, 'error' => 'Texto vazio após limpeza'];
            }

            // Google TTS API (gratuito, sem autenticação para uso básico)
            // URL: https://translate.google.com/translate_tts
            $url = 'https://translate.google.com/translate_tts';
            
            $params = [
                'ie' => 'UTF-8',
                'q' => $textoLimpo,
                'tl' => $idioma, // pt-PT, pt-BR, etc.
                'client' => 'tw-ob', // cliente web
            ];

            Log::info('TTS: Gerando áudio', [
                'texto' => $textoLimpo,
                'idioma' => $idioma,
                'voz' => $voz,
            ]);

            $response = Http::timeout(30)->get($url, $params);

            if (!$response->successful()) {
                Log::error('TTS: Erro ao gerar áudio', [
                    'status' => $response->status(),
                    'texto' => $textoLimpo,
                ]);
                return ['success' => false, 'error' => 'Erro ao gerar áudio: ' . $response->status()];
            }

            $audioData = $response->body();
            
            if (empty($audioData)) {
                return ['success' => false, 'error' => 'Áudio vazio retornado'];
            }

            // Salvar arquivo temporário
            $nomeArquivo = 'tts_' . md5($textoLimpo . time()) . '.mp3';
            $caminho = storage_path('app/temp/' . $nomeArquivo);
            
            // Criar diretório se não existir
            $diretorio = dirname($caminho);
            if (!is_dir($diretorio)) {
                mkdir($diretorio, 0755, true);
            }

            file_put_contents($caminho, $audioData);

            Log::info('TTS: Áudio gerado com sucesso', [
                'caminho' => $caminho,
                'tamanho' => filesize($caminho),
                'texto' => substr($textoLimpo, 0, 100),
            ]);

            return [
                'success' => true,
                'audio_path' => $caminho,
                'audio_url' => null, // Pode ser usado para URL pública se necessário
                'tamanho' => filesize($caminho),
            ];

        } catch (\Exception $e) {
            Log::error('TTS: Exceção ao gerar áudio', [
                'erro' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return ['success' => false, 'error' => 'Exceção: ' . $e->getMessage()];
        }
    }

    /**
     * Limpar texto para TTS (remover caracteres problemáticos)
     * 
     * @param string $texto
     * @return string
     */
    protected function limparTexto(string $texto): string
    {
        // Remover quebras de linha e espaços múltiplos
        $texto = preg_replace('/\s+/', ' ', $texto);
        $texto = trim($texto);
        
        // Limitar tamanho (Google TTS tem limite de ~200 caracteres por requisição)
        // Vamos dividir em partes se necessário
        if (strlen($texto) > 200) {
            // Dividir em frases
            $partes = preg_split('/([.!?]+\s*)/', $texto, -1, PREG_SPLIT_DELIM_CAPTURE);
            $texto = '';
            foreach ($partes as $parte) {
                if (strlen($texto . $parte) <= 200) {
                    $texto .= $parte;
                } else {
                    break; // Parar na primeira frase que ultrapassar
                }
            }
        }
        
        return $texto;
    }

    /**
     * Gerar áudio para texto longo (divide em partes e concatena)
     * 
     * @param string $texto
     * @param string $idioma
     * @return array
     */
    public function gerarAudioLongo(string $texto, string $idioma = 'pt-PT'): array
    {
        try {
            // Dividir texto em frases
            $frases = preg_split('/([.!?]+\s*)/', $texto, -1, PREG_SPLIT_DELIM_CAPTURE);
            $partes = [];
            $parteAtual = '';
            
            foreach ($frases as $frase) {
                if (strlen($parteAtual . $frase) <= 200) {
                    $parteAtual .= $frase;
                } else {
                    if (!empty($parteAtual)) {
                        $partes[] = trim($parteAtual);
                    }
                    $parteAtual = $frase;
                }
            }
            if (!empty($parteAtual)) {
                $partes[] = trim($parteAtual);
            }

            if (empty($partes)) {
                return $this->gerarAudio($texto, $idioma);
            }

            $arquivosAudio = [];
            foreach ($partes as $index => $parte) {
                $resultado = $this->gerarAudio($parte, $idioma);
                if (!$resultado['success']) {
                    // Limpar arquivos já gerados
                    foreach ($arquivosAudio as $arquivo) {
                        if (file_exists($arquivo)) {
                            unlink($arquivo);
                        }
                    }
                    return $resultado;
                }
                $arquivosAudio[] = $resultado['audio_path'];
                
                // Pequeno delay entre requisições
                usleep(500000); // 0.5 segundos
            }

            // Concatenar arquivos MP3
            $nomeFinal = 'tts_completo_' . md5($texto . time()) . '.mp3';
            $caminhoFinal = storage_path('app/temp/' . $nomeFinal);
            
            // Usar ffmpeg se disponível, senão apenas usar o primeiro arquivo
            if ($this->temFfmpeg()) {
                $comando = 'ffmpeg -i "concat:' . implode('|', $arquivosAudio) . '" -acodec copy "' . $caminhoFinal . '" 2>&1';
                exec($comando, $output, $returnCode);
                
                if ($returnCode === 0 && file_exists($caminhoFinal)) {
                    // Limpar arquivos temporários
                    foreach ($arquivosAudio as $arquivo) {
                        if (file_exists($arquivo)) {
                            unlink($arquivo);
                        }
                    }
                    return [
                        'success' => true,
                        'audio_path' => $caminhoFinal,
                        'tamanho' => filesize($caminhoFinal),
                    ];
                }
            }

            // Fallback: retornar primeiro arquivo se não conseguir concatenar
            Log::warning('TTS: Não foi possível concatenar áudios, retornando primeiro');
            return [
                'success' => true,
                'audio_path' => $arquivosAudio[0],
                'tamanho' => filesize($arquivosAudio[0]),
                'nota' => 'Áudio dividido, apenas primeira parte retornada',
            ];

        } catch (\Exception $e) {
            Log::error('TTS: Exceção ao gerar áudio longo', [
                'erro' => $e->getMessage(),
            ]);
            return ['success' => false, 'error' => 'Exceção: ' . $e->getMessage()];
        }
    }

    /**
     * Verificar se ffmpeg está disponível
     * 
     * @return bool
     */
    protected function temFfmpeg(): bool
    {
        exec('which ffmpeg 2>&1', $output, $returnCode);
        return $returnCode === 0;
    }

    /**
     * Limpar arquivos temporários antigos
     * 
     * @param int $horas Idade máxima em horas (padrão: 24)
     * @return int Número de arquivos removidos
     */
    public function limparArquivosAntigos(int $horas = 24): int
    {
        $diretorio = storage_path('app/temp');
        if (!is_dir($diretorio)) {
            return 0;
        }

        $arquivos = glob($diretorio . '/tts_*.mp3');
        $removidos = 0;
        $limite = time() - ($horas * 3600);

        foreach ($arquivos as $arquivo) {
            if (filemtime($arquivo) < $limite) {
                unlink($arquivo);
                $removidos++;
            }
        }

        return $removidos;
    }
}
