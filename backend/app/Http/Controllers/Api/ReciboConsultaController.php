<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Consulta;
use App\Traits\PreparaDadosPdf;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Carbon\Carbon;

class ReciboConsultaController extends Controller
{
    use PreparaDadosPdf;
    
    /**
     * Gera o PDF do recibo de marcação de consulta
     */
    public function gerarRecibo($id)
    {
        try {
            $consulta = Consulta::with(['paciente', 'medico', 'sala', 'hospital', 'hospitalDestino'])->findOrFail($id);
            
            // Preparar dados comuns do cabeçalho baseado no hospital da consulta
            $hospitalId = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? ($consulta->medico->hospital_id ?? null);
            $dadosComuns = $this->prepararDadosComuns($hospitalId);
            
            // Preparar dados para a view
            $data = array_merge($dadosComuns, [
                'consulta' => $consulta,
            ]);
            
            // Gerar PDF
            $pdf = Pdf::loadView('recibos.consulta', $data);
            
            // Nome do arquivo
            $nomeArquivo = 'recibo-consulta-' . $consulta->id . '-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            return $pdf->download($nomeArquivo);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao gerar recibo',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }
    
    /**
     * Visualiza o recibo no navegador
     */
    public function visualizarRecibo($id)
    {
        try {
            $consulta = Consulta::with(['paciente', 'medico', 'sala', 'hospital', 'hospitalDestino'])->findOrFail($id);
            
            // Preparar dados comuns do cabeçalho baseado no hospital da consulta
            $hospitalId = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? ($consulta->medico->hospital_id ?? null);
            $dadosComuns = $this->prepararDadosComuns($hospitalId);
            
            // Preparar dados para a view
            $data = array_merge($dadosComuns, [
                'consulta' => $consulta,
            ]);
            
            // Gerar PDF
            $pdf = Pdf::loadView('recibos.consulta', $data);
            
            return $pdf->stream('recibo-consulta-' . $consulta->id . '.pdf');
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao gerar recibo',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Gerar recibo público (validação por NIF)
     */
    public function gerarReciboPublico(Request $request, $id)
    {
        $ip = $request->ip();
        $startTime = microtime(true);
        
        try {
            $validator = \Illuminate\Support\Facades\Validator::make($request->all(), [
                'nif' => [
                    'required',
                    'string',
                    'max:14',
                    // Aceita letras e números, de 0 a 14 caracteres
                ],
            ]);

            if ($validator->fails()) {
                \Log::warning('Tentativa de gerar recibo com NIF inválido', [
                    'ip' => $ip,
                    'consulta_id' => $id,
                    'nif_prefix' => substr($request->nif ?? '', 0, 3),
                ]);
                return response()->json([
                    'message' => 'Dados inválidos',
                ], 422);
            }

            $consulta = Consulta::with(['paciente', 'medico', 'sala', 'hospital', 'hospitalDestino'])->findOrFail($id);

            // Verificar se a consulta existe
            if (!$consulta) {
                // Delay artificial para não revelar que consulta não existe
                $elapsed = microtime(true) - $startTime;
                if ($elapsed < 0.1) {
                    usleep((0.1 - $elapsed) * 1000000);
                }
                return response()->json([
                    'message' => 'Consulta não encontrada',
                ], 404);
            }

            // Verificar se o paciente existe
            if (!$consulta->paciente) {
                \Log::error('Consulta sem paciente associado', [
                    'ip' => $ip,
                    'consulta_id' => $id,
                ]);
                return response()->json([
                    'message' => 'Consulta não encontrada',
                ], 404);
            }

            // Validar que o NIF corresponde ao paciente da consulta
            if ($consulta->paciente->nif !== $request->nif) {
                \Log::warning('Tentativa de acesso a recibo com NIF incorreto', [
                    'ip' => $ip,
                    'consulta_id' => $id,
                    'nif_fornecido_prefix' => substr($request->nif, 0, 3) . '***',
                    'nif_correto_prefix' => substr($consulta->paciente->nif, 0, 3) . '***',
                ]);
                
                // Delay artificial para não revelar timing
                $elapsed = microtime(true) - $startTime;
                if ($elapsed < 0.1) {
                    usleep((0.1 - $elapsed) * 1000000);
                }
                
                return response()->json([
                    'message' => 'Consulta não encontrada',
                ], 404);
            }
            
            \Log::info('Recibo público gerado com sucesso', [
                'ip' => $ip,
                'consulta_id' => $consulta->id,
                'nif_prefix' => substr($request->nif, 0, 3) . '***',
            ]);

            // Permitir gerar comprovativo para qualquer status de consulta (agendada, confirmada, realizada)

            // Preparar dados comuns do cabeçalho baseado no hospital da consulta
            $hospitalId = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? ($consulta->medico->hospital_id ?? null);
            $dadosComuns = $this->prepararDadosComuns($hospitalId);
            
            // Preparar dados para a view
            $data = array_merge($dadosComuns, [
                'consulta' => $consulta,
            ]);
            
            // Verificar se a view existe
            if (!view()->exists('recibos.consulta')) {
                \Log::error('View de recibo não encontrada: recibos.consulta');
                return response()->json([
                    'message' => 'Template de recibo não encontrado',
                ], 500);
            }

            // Gerar PDF
            try {
                $pdf = Pdf::loadView('recibos.consulta', $data);
                $pdf->setPaper('A4', 'portrait');
                
                // Retornar PDF diretamente com headers explícitos para permitir acesso de outras máquinas
                $response = $pdf->stream('recibo-consulta-' . $consulta->id . '.pdf');
                
                // Adicionar headers CORS e Content-Type explícitos
                $response->headers->set('Content-Type', 'application/pdf');
                $response->headers->set('Content-Disposition', 'inline; filename="recibo-consulta-' . $consulta->id . '.pdf"');
                $response->headers->set('Access-Control-Allow-Origin', '*');
                $response->headers->set('Access-Control-Allow-Methods', 'GET, OPTIONS');
                $response->headers->set('Access-Control-Allow-Headers', 'Content-Type');
                $response->headers->set('Cache-Control', 'no-cache, no-store, must-revalidate');
                $response->headers->set('Pragma', 'no-cache');
                $response->headers->set('Expires', '0');
                
                return $response;
            } catch (\Exception $pdfError) {
                \Log::error('Erro ao gerar PDF: ' . $pdfError->getMessage(), [
                    'trace' => $pdfError->getTraceAsString(),
                    'consulta_id' => $consulta->id ?? 'unknown'
                ]);
                throw $pdfError;
            }
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            \Log::error('Consulta não encontrada', ['id' => $id, 'nif' => $request->nif]);
            return response()->json([
                'message' => 'Consulta não encontrada',
            ], 404);
        } catch (\Exception $e) {
            \Log::error('Erro ao gerar recibo público', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
                'consulta_id' => $id ?? 'unknown',
                'nif' => $request->nif ?? 'unknown'
            ]);
            return response()->json([
                'message' => 'Erro ao gerar recibo',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Download do recibo público (validação por NIF)
     */
    public function gerarReciboPublicoDownload(Request $request, $id)
    {
        try {
            \Log::info('Baixando recibo público', ['id' => $id, 'nif' => $request->nif]);
            
            $validator = \Illuminate\Support\Facades\Validator::make($request->all(), [
                'nif' => 'required|string',
            ]);

            if ($validator->fails()) {
                \Log::warning('Validação falhou', ['errors' => $validator->errors()]);
                return response()->json(['errors' => $validator->errors()], 422);
            }

            $consulta = Consulta::with(['paciente', 'medico', 'sala', 'hospital', 'hospitalDestino'])->findOrFail($id);
            \Log::info('Consulta encontrada', ['consulta_id' => $consulta->id, 'paciente_id' => $consulta->paciente_id]);

            // Verificar se a consulta existe
            if (!$consulta) {
                return response()->json([
                    'message' => 'Consulta não encontrada',
                ], 404);
            }

            // Verificar se o paciente existe
            if (!$consulta->paciente) {
                \Log::error('Consulta sem paciente associado', ['consulta_id' => $id]);
                return response()->json([
                    'message' => 'Paciente não encontrado para esta consulta',
                ], 404);
            }

            // Validar que o NIF corresponde ao paciente da consulta
            if ($consulta->paciente->nif !== $request->nif) {
                return response()->json([
                    'message' => 'NIF não corresponde a esta consulta',
                ], 403);
            }

            // Preparar dados comuns do cabeçalho baseado no hospital da consulta
            $hospitalId = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? ($consulta->medico->hospital_id ?? null);
            $dadosComuns = $this->prepararDadosComuns($hospitalId);
            
            // Preparar dados para a view
            $data = array_merge($dadosComuns, [
                'consulta' => $consulta,
            ]);
            
            // Verificar se a view existe
            if (!view()->exists('recibos.consulta')) {
                \Log::error('View de recibo não encontrada: recibos.consulta');
                return response()->json([
                    'message' => 'Template de recibo não encontrado',
                ], 500);
            }

            // Gerar PDF para download
            try {
                $pdf = Pdf::loadView('recibos.consulta', $data);
                $pdf->setPaper('A4', 'portrait');
                
                // Nome do arquivo
                $nomeArquivo = 'comprovativo-consulta-' . $consulta->id . '-' . Carbon::now()->format('YmdHis') . '.pdf';
                
                return $pdf->download($nomeArquivo);
            } catch (\Exception $pdfError) {
                \Log::error('Erro ao gerar PDF: ' . $pdfError->getMessage(), [
                    'trace' => $pdfError->getTraceAsString(),
                    'consulta_id' => $consulta->id ?? 'unknown'
                ]);
                throw $pdfError;
            }
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            \Log::error('Consulta não encontrada', ['id' => $id, 'nif' => $request->nif]);
            return response()->json([
                'message' => 'Consulta não encontrada',
            ], 404);
        } catch (\Exception $e) {
            \Log::error('Erro ao gerar recibo público', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
                'consulta_id' => $id ?? 'unknown',
                'nif' => $request->nif ?? 'unknown'
            ]);
            return response()->json([
                'message' => 'Erro ao gerar recibo',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }
}

