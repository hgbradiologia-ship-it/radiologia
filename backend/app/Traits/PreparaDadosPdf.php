<?php

namespace App\Traits;

use App\Models\PdfConfiguracao;
use Carbon\Carbon;

trait PreparaDadosPdf
{
    /**
     * Prepara dados comuns do cabeçalho para todos os documentos PDF
     * Busca automaticamente do banco de dados baseado no hospital
     * 
     * @param int|null $hospitalId ID do hospital para buscar configuração específica
     * @return array
     */
    protected function prepararDadosComuns($hospitalId = null)
    {
        // Buscar configuração do PDF específica do hospital
        $configuracao = null;
        
        if ($hospitalId) {
            // Primeiro tenta buscar configuração específica do hospital
            $configuracao = PdfConfiguracao::where('hospital_id', $hospitalId)->first();
        }
        
        // Se não encontrou configuração específica do hospital, busca uma configuração padrão
        if (!$configuracao) {
            // Busca configuração sem hospital_id (padrão) ou a primeira disponível
            $configuracao = PdfConfiguracao::whereNull('hospital_id')->first();
            
            // Se ainda não encontrou, pega a primeira disponível
            if (!$configuracao) {
                $configuracao = PdfConfiguracao::first();
            }
        }
        
        // Preparar logo em base64 se existir
        $logoBase64 = null;
        if ($configuracao && $configuracao->logo_path && $configuracao->mostrar_logo) {
            try {
                $logoPath = storage_path('app/public/' . $configuracao->logo_path);
                if (file_exists($logoPath)) {
                    $logoContent = file_get_contents($logoPath);
                    $logoBase64 = 'data:image/' . pathinfo($logoPath, PATHINFO_EXTENSION) . ';base64,' . base64_encode($logoContent);
                }
            } catch (\Exception $e) {
                \Log::warning('Erro ao carregar logo para PDF: ' . $e->getMessage());
            }
        }
        
        return [
            'configuracao' => $configuracao,
            'logo_base64' => $logoBase64,
            'data_emissao' => Carbon::now()->format('d/m/Y H:i:s'),
        ];
    }
}

