<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Consulta;
use App\Models\SolicitacaoExameLaboratorio;
use App\Models\Atendimento;
use App\Models\Triagem;
use App\Traits\PreparaDadosPdf;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Carbon\Carbon;

class DocumentoMedicoController extends Controller
{
    use PreparaDadosPdf;

    /**
     * Adiciona headers CORS para permitir acesso de outras máquinas
     */
    private function adicionarHeadersCors($response, $nomeArquivo)
    {
        $response->headers->set('Content-Type', 'application/pdf');
        $response->headers->set('Content-Disposition', 'inline; filename="' . $nomeArquivo . '"');
        $response->headers->set('Access-Control-Allow-Origin', '*');
        $response->headers->set('Access-Control-Allow-Methods', 'GET, OPTIONS');
        $response->headers->set('Access-Control-Allow-Headers', 'Content-Type');
        $response->headers->set('Cache-Control', 'no-cache, no-store, must-revalidate');
        $response->headers->set('Pragma', 'no-cache');
        $response->headers->set('Expires', '0');
        
        return $response;
    }

    /**
     * 1. PRESCRIÇÃO MÉDICA
     */
    public function gerarPrescricao($id)
    {
        try {
            $consulta = Consulta::with(['paciente', 'medico', 'sala', 'hospital', 'hospitalDestino'])->findOrFail($id);
            
            // Permitir gerar prescrição para qualquer consulta (mesmo sem prescrição registrada)
            // O médico pode querer gerar o documento e preencher manualmente
            
            // Buscar configuração do PDF baseada no hospital da consulta
            $hospitalId = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? ($consulta->medico->hospital_id ?? null);
            $dadosComuns = $this->prepararDadosComuns($hospitalId);
            
            $data = array_merge($dadosComuns, [
                'consulta' => $consulta,
            ]);
            
            $pdf = Pdf::loadView('documentos.prescricao', $data);
            $nomeArquivo = 'prescricao-medica-' . $consulta->id . '-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao gerar prescrição médica',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * 2. ATESTADO MÉDICO
     */
    public function gerarAtestado($id, Request $request)
    {
        try {
            $consulta = Consulta::with(['paciente', 'medico', 'sala', 'hospital', 'hospitalDestino'])->findOrFail($id);
            
            // Validar que a consulta está confirmada ou realizada
            if (!in_array($consulta->status, ['confirmada', 'realizada'])) {
                return response()->json([
                    'message' => 'Apenas consultas confirmadas ou realizadas podem gerar atestado médico',
                    'error' => 'Consulta não confirmada'
                ], 422);
            }
            
            // Validar dados do atestado
            $validated = $request->validate([
                'tipo_atestado' => 'required|in:saude,doenca,comparecimento',
                'dias_afastamento' => 'nullable|string',
                'cid' => 'nullable|string|max:20',
                'observacoes' => 'nullable|string|max:500',
            ]);
            
            // Converter dias_afastamento para inteiro se fornecido e válido
            $diasAfastamento = null;
            if (!empty($validated['dias_afastamento']) && is_numeric($validated['dias_afastamento'])) {
                $diasAfastamento = (int) $validated['dias_afastamento'];
                if ($diasAfastamento < 0 || $diasAfastamento > 365) {
                    return response()->json([
                        'message' => 'Dias de afastamento deve ser entre 0 e 365',
                        'error' => 'Dias de afastamento inválido'
                    ], 422);
                }
            }
            
            // Validação adicional: dias de afastamento obrigatório para atestado de doença
            if ($validated['tipo_atestado'] === 'doenca' && ($diasAfastamento === null || $diasAfastamento <= 0)) {
                return response()->json([
                    'message' => 'Dias de afastamento são obrigatórios para atestado de doença',
                    'error' => 'Dias de afastamento obrigatório'
                ], 422);
            }
            
            // Buscar configuração do PDF baseada no hospital da consulta
            $hospitalId = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? ($consulta->medico->hospital_id ?? null);
            $dadosComuns = $this->prepararDadosComuns($hospitalId);
            
            $data = array_merge($dadosComuns, [
                'consulta' => $consulta,
                'tipo_atestado' => $validated['tipo_atestado'],
                'dias_afastamento' => $diasAfastamento,
                'cid' => !empty($validated['cid']) ? trim($validated['cid']) : null,
                'observacoes' => !empty($validated['observacoes']) ? trim($validated['observacoes']) : null,
            ]);
            
            $pdf = Pdf::loadView('documentos.atestado', $data);
            $nomeArquivo = 'atestado-medico-' . $consulta->id . '-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json([
                'message' => 'Erro de validação',
                'errors' => $e->errors()
            ], 422);
        } catch (\Exception $e) {
            \Log::error('Erro ao gerar atestado médico: ' . $e->getMessage(), [
                'consulta_id' => $id,
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'message' => 'Erro ao gerar atestado médico',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * 3. RELATÓRIO DE CONSULTA
     */
    public function gerarRelatorioConsulta($id)
    {
        try {
            // Carregar consulta com todos os relacionamentos necessários
            $consulta = Consulta::with([
                'paciente', 
                'medico', 
                'sala', 
                'hospital', 
                'hospitalDestino',
                // Carregar exames solicitados com seus resultados
                'solicitacoesExames.exame',
                'solicitacoesExames.medicoSolicitante'
            ])->findOrFail($id);
            
            // Validar que a consulta foi realizada
            if ($consulta->status !== 'realizada') {
                return response()->json([
                    'message' => 'Apenas consultas realizadas podem gerar relatório',
                    'error' => 'Consulta não realizada'
                ], 422);
            }
            
            // Buscar configuração do PDF baseada no hospital da consulta
            $hospitalId = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? ($consulta->medico->hospital_id ?? null);
            $dadosComuns = $this->prepararDadosComuns($hospitalId);
            
            $data = array_merge($dadosComuns, [
                'consulta' => $consulta,
            ]);
            
            $pdf = Pdf::loadView('documentos.relatorio-consulta', $data);
            $nomeArquivo = 'relatorio-consulta-' . $consulta->id . '-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao gerar relatório de consulta',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * 3.1. RESUMO DE CONSULTA (versão compacta)
     */
    public function gerarResumoConsulta($id)
    {
        try {
            $consulta = Consulta::with(['paciente', 'medico', 'sala', 'hospital', 'hospitalDestino'])->findOrFail($id);
            
            // Validar que a consulta foi realizada
            if ($consulta->status !== 'realizada') {
                return response()->json([
                    'message' => 'Apenas consultas realizadas podem gerar resumo',
                    'error' => 'Consulta não realizada'
                ], 422);
            }
            
            // Buscar configuração do PDF baseada no hospital da consulta
            $hospitalId = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? ($consulta->medico->hospital_id ?? null);
            $dadosComuns = $this->prepararDadosComuns($hospitalId);
            
            $data = array_merge($dadosComuns, [
                'consulta' => $consulta,
            ]);
            
            $pdf = Pdf::loadView('documentos.resumo-consulta', $data);
            $pdf->setPaper('A4', 'portrait');
            $nomeArquivo = 'resumo-consulta-' . $consulta->id . '-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao gerar resumo de consulta',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * 4. REQUISIÇÃO DE EXAME
     */
    public function gerarRequisicaoExame($id)
    {
        try {
            $solicitacao = SolicitacaoExameLaboratorio::with(['paciente', 'medicoSolicitante', 'exame', 'consulta', 'hospital'])->findOrFail($id);
            // Buscar configuração do PDF baseada no hospital da solicitação
            $hospitalId = $solicitacao->hospital_id ?? ($solicitacao->consulta->hospital_id ?? null);
            $dadosComuns = $this->prepararDadosComuns($hospitalId);
            
            $data = array_merge($dadosComuns, [
                'solicitacao' => $solicitacao,
            ]);
            
            $pdf = Pdf::loadView('documentos.requisicao-exame', $data);
            $nomeArquivo = 'requisicao-exame-' . $solicitacao->id . '-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao gerar requisição de exame',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Gerar requisição de exames de uma consulta
     */
    public function gerarRequisicaoExamePorConsulta($consultaId)
    {
        try {
            $consulta = Consulta::with(['hospital', 'hospitalDestino'])->findOrFail($consultaId);
            
            $solicitacoes = SolicitacaoExameLaboratorio::with(['paciente', 'medicoSolicitante', 'exame', 'consulta', 'hospital'])
                ->where('consulta_id', $consultaId)
                ->get();
            
            if ($solicitacoes->isEmpty()) {
                return response()->json([
                    'message' => 'Nenhuma solicitação de exame encontrada para esta consulta',
                    'error' => 'Solicitações não encontradas'
                ], 404);
            }
            
            $primeiraSolicitacao = $solicitacoes->first();
            // Buscar configuração do PDF baseada no hospital da consulta ou da solicitação
            $hospitalId = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? ($primeiraSolicitacao->hospital_id ?? null);
            $dadosComuns = $this->prepararDadosComuns($hospitalId);
            
            $data = array_merge($dadosComuns, [
                'solicitacoes' => $solicitacoes,
                'primeiraSolicitacao' => $primeiraSolicitacao,
            ]);
            
            $pdf = Pdf::loadView('documentos.requisicao-exame-massa', $data);
            $nomeArquivo = 'requisicao-exames-consulta-' . $consultaId . '-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            \Log::error('Erro ao gerar requisição de exames por consulta: ' . $e->getMessage(), [
                'consulta_id' => $consultaId,
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'message' => 'Erro ao gerar requisição de exames',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Gerar requisição em massa (múltiplos exames)
     */
    public function gerarRequisicaoExameMassa(Request $request)
    {
        try {
            // Log para debug
            \Log::info('gerarRequisicaoExameMassa - Request recebido', [
                'all' => $request->all(),
                'ids_input' => $request->input('ids'),
                'ids_json' => $request->json('ids'),
                'content_type' => $request->header('Content-Type'),
            ]);
            
            $ids = $request->input('ids', []);
            
            // Se não vier como array, tentar pegar do JSON
            if (empty($ids) || !is_array($ids)) {
                $ids = $request->json('ids', []);
            }
            
            // Se ainda não for array, tentar decodificar se for string
            if (!is_array($ids) && is_string($ids)) {
                $decoded = json_decode($ids, true);
                if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
                    $ids = $decoded;
                }
            }
            
            if (empty($ids) || !is_array($ids)) {
                \Log::warning('gerarRequisicaoExameMassa - IDs inválidos', [
                    'ids_recebido' => $ids,
                    'tipo' => gettype($ids),
                ]);
                return response()->json([
                    'message' => 'IDs dos exames são obrigatórios e devem ser um array',
                    'error' => 'IDs inválidos',
                    'received' => $ids,
                    'type' => gettype($ids)
                ], 422);
            }
            
            $solicitacoes = SolicitacaoExameLaboratorio::with(['paciente', 'medicoSolicitante', 'exame', 'consulta', 'hospital'])
                ->whereIn('id', $ids)
                ->get();
            
            if ($solicitacoes->isEmpty()) {
                return response()->json([
                    'message' => 'Nenhuma solicitação encontrada',
                    'error' => 'Solicitações não encontradas'
                ], 404);
            }
            
            // Verificar se todas as solicitações são do mesmo paciente e médico
            $primeiraSolicitacao = $solicitacoes->first();
            $pacienteId = $primeiraSolicitacao->paciente_id;
            $medicoId = $primeiraSolicitacao->medico_solicitante_id;
            
            foreach ($solicitacoes as $solicitacao) {
                if ($solicitacao->paciente_id !== $pacienteId || $solicitacao->medico_solicitante_id !== $medicoId) {
                    return response()->json([
                        'message' => 'Todas as solicitações devem ser do mesmo paciente e médico',
                        'error' => 'Solicitações incompatíveis'
                    ], 422);
                }
            }
            
            // Buscar configuração do PDF baseada no hospital da primeira solicitação
            $hospitalId = $primeiraSolicitacao->hospital_id ?? ($primeiraSolicitacao->consulta->hospital_id ?? null);
            $dadosComuns = $this->prepararDadosComuns($hospitalId);
            
            $data = array_merge($dadosComuns, [
                'solicitacoes' => $solicitacoes,
                'primeiraSolicitacao' => $primeiraSolicitacao,
            ]);
            
            $pdf = Pdf::loadView('documentos.requisicao-exame-massa', $data);
            $nomeArquivo = 'requisicao-exames-massa-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao gerar requisição de exames em massa',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * 5. RESULTADO DE EXAME
     */
    public function gerarResultadoExame($id)
    {
        try {
            $solicitacao = SolicitacaoExameLaboratorio::with(['paciente', 'medicoSolicitante', 'exame', 'consulta', 'hospital'])->findOrFail($id);
            
            // Validar que o exame foi concluído
            if ($solicitacao->status !== 'concluido') {
                return response()->json([
                    'message' => 'Apenas exames concluídos podem gerar resultado',
                    'error' => 'Exame não concluído'
                ], 422);
            }
            
            // Validar que existe resultado
            if (empty($solicitacao->resultado)) {
                return response()->json([
                    'message' => 'Este exame não possui resultado registrado',
                    'error' => 'Resultado não encontrado'
                ], 422);
            }
            
            // Buscar configuração do PDF baseada no hospital da solicitação
            $hospitalId = $solicitacao->hospital_id ?? ($solicitacao->consulta->hospital_id ?? null);
            $dadosComuns = $this->prepararDadosComuns($hospitalId);
            
            $data = array_merge($dadosComuns, [
                'solicitacao' => $solicitacao,
            ]);
            
            $pdf = Pdf::loadView('documentos.resultado-exame', $data);
            $nomeArquivo = 'resultado-exame-' . $solicitacao->id . '-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao gerar resultado de exame',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * 5.2. RESULTADO DE EXAME PÚBLICO (com validação de NIF)
     */
    public function gerarResultadoExamePublico(Request $request, $id)
    {
        try {
            $nif = $request->get('nif');
            
            if (!$nif || strlen($nif) !== 9 || !preg_match('/^[0-9]{9}$/', $nif)) {
                return response()->json([
                    'message' => 'NIF inválido',
                    'error' => 'NIF obrigatório'
                ], 422);
            }
            
            $solicitacao = SolicitacaoExameLaboratorio::with(['paciente', 'medicoSolicitante', 'exame', 'consulta', 'hospital'])->findOrFail($id);
            
            // Validar que o NIF corresponde ao paciente do exame
            if ($solicitacao->paciente->nif !== $nif) {
                return response()->json([
                    'message' => 'NIF não corresponde ao exame',
                    'error' => 'Acesso negado'
                ], 403);
            }
            
            // Validar que existe resultado (não precisa estar concluído, apenas ter resultado)
            if (empty($solicitacao->resultado) && empty($solicitacao->data_resultado)) {
                return response()->json([
                    'message' => 'Este exame não possui resultado disponível',
                    'error' => 'Resultado não encontrado'
                ], 422);
            }
            
            // Buscar configuração do PDF baseada no hospital da solicitação
            $hospitalId = $solicitacao->hospital_id ?? ($solicitacao->consulta->hospital_id ?? null);
            $dadosComuns = $this->prepararDadosComuns($hospitalId);
            
            $data = array_merge($dadosComuns, [
                'solicitacao' => $solicitacao,
            ]);
            
            $pdf = Pdf::loadView('documentos.resultado-exame', $data);
            $nomeArquivo = 'resultado-exame-' . $solicitacao->id . '-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao gerar resultado de exame',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * 5.2.1. RESULTADO DE EXAME EM GRUPO PÚBLICO (visualizar)
     * Gera um único PDF com todos os exames de um grupo
     */
    public function gerarResultadoExameGrupoPublico(Request $request)
    {
        try {
            $nif = $request->get('nif');
            $ids = $request->get('ids');
            
            // Validar NIF
            if (!$nif || strlen($nif) !== 9 || !preg_match('/^[0-9]{9}$/', $nif)) {
                return response()->json([
                    'message' => 'NIF inválido',
                    'error' => 'NIF obrigatório'
                ], 422);
            }
            
            // Validar IDs
            if (!$ids) {
                return response()->json([
                    'message' => 'IDs dos exames são obrigatórios',
                    'error' => 'IDs não fornecidos'
                ], 422);
            }
            
            // Converter IDs para array se for string
            if (is_string($ids)) {
                $ids = explode(',', $ids);
            }
            
            if (!is_array($ids) || empty($ids)) {
                return response()->json([
                    'message' => 'IDs dos exames devem ser um array',
                    'error' => 'IDs inválidos'
                ], 422);
            }
            
            // Buscar todas as solicitações do grupo
            $solicitacoes = SolicitacaoExameLaboratorio::with(['paciente', 'medicoSolicitante', 'exame', 'consulta', 'hospital'])
                ->whereIn('id', $ids)
                ->get();
            
            if ($solicitacoes->isEmpty()) {
                return response()->json([
                    'message' => 'Nenhum exame encontrado',
                    'error' => 'Exames não encontrados'
                ], 404);
            }
            
            // Validar que todos os exames são do mesmo paciente e NIF corresponde
            $primeiraSolicitacao = $solicitacoes->first();
            if ($primeiraSolicitacao->paciente->nif !== $nif) {
                return response()->json([
                    'message' => 'NIF não corresponde aos exames',
                    'error' => 'Acesso negado'
                ], 403);
            }
            
            // Validar que todos pertencem ao mesmo paciente
            foreach ($solicitacoes as $solicitacao) {
                if ($solicitacao->paciente_id !== $primeiraSolicitacao->paciente_id) {
                    return response()->json([
                        'message' => 'Exames não pertencem ao mesmo paciente',
                        'error' => 'Acesso negado'
                    ], 403);
                }
            }
            
            // Filtrar apenas exames com resultado
            $solicitacoesComResultado = $solicitacoes->filter(function($solicitacao) {
                return !empty($solicitacao->resultado) || !empty($solicitacao->data_resultado);
            });
            
            if ($solicitacoesComResultado->isEmpty()) {
                return response()->json([
                    'message' => 'Nenhum exame possui resultado disponível',
                    'error' => 'Resultados não encontrados'
                ], 422);
            }
            
            // Buscar configuração do PDF baseada no hospital
            $hospitalId = $primeiraSolicitacao->hospital_id ?? ($primeiraSolicitacao->consulta->hospital_id ?? null);
            $dadosComuns = $this->prepararDadosComuns($hospitalId);
            
            $data = array_merge($dadosComuns, [
                'solicitacoes' => $solicitacoesComResultado,
                'primeiraSolicitacao' => $primeiraSolicitacao,
            ]);
            
            $pdf = Pdf::loadView('documentos.resultado-exame-massa', $data);
            $nomeArquivo = 'resultado-exames-grupo-' . $primeiraSolicitacao->bulk_group_id . '-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            \Log::error('Erro ao gerar resultado de exame em grupo público: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'message' => 'Erro ao gerar resultado de exames',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * 5.3. RESULTADO DE EXAME PÚBLICO (download)
     */
    public function gerarResultadoExamePublicoDownload(Request $request, $id)
    {
        try {
            $nif = $request->get('nif');
            
            if (!$nif || strlen($nif) !== 9 || !preg_match('/^[0-9]{9}$/', $nif)) {
                return response()->json([
                    'message' => 'NIF inválido',
                    'error' => 'NIF obrigatório'
                ], 422);
            }
            
            $solicitacao = SolicitacaoExameLaboratorio::with(['paciente', 'medicoSolicitante', 'exame', 'consulta', 'hospital'])->findOrFail($id);
            
            // Validar que o NIF corresponde ao paciente do exame
            if ($solicitacao->paciente->nif !== $nif) {
                return response()->json([
                    'message' => 'NIF não corresponde ao exame',
                    'error' => 'Acesso negado'
                ], 403);
            }
            
            // Validar que existe resultado
            if (empty($solicitacao->resultado) && empty($solicitacao->data_resultado)) {
                return response()->json([
                    'message' => 'Este exame não possui resultado disponível',
                    'error' => 'Resultado não encontrado'
                ], 422);
            }
            
            // Buscar configuração do PDF baseada no hospital da solicitação
            $hospitalId = $solicitacao->hospital_id ?? ($solicitacao->consulta->hospital_id ?? null);
            $dadosComuns = $this->prepararDadosComuns($hospitalId);
            
            $data = array_merge($dadosComuns, [
                'solicitacao' => $solicitacao,
            ]);
            
            $pdf = Pdf::loadView('documentos.resultado-exame', $data);
            $nomeArquivo = 'resultado-exame-' . $solicitacao->id . '-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->download($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao gerar resultado de exame',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * 5.1. RESULTADO DE EXAME EM MASSA
     */
    public function gerarResultadoExameMassa(Request $request)
    {
        try {
            $ids = $request->input('ids', []);
            
            // Se não vier como array, tentar pegar do JSON
            if (empty($ids) || !is_array($ids)) {
                $ids = $request->json('ids', []);
            }
            
            // Se ainda não for array, tentar decodificar se for string
            if (!is_array($ids) && is_string($ids)) {
                $decoded = json_decode($ids, true);
                if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
                    $ids = $decoded;
                }
            }
            
            if (empty($ids) || !is_array($ids)) {
                return response()->json([
                    'message' => 'IDs dos exames são obrigatórios e devem ser um array',
                    'error' => 'IDs inválidos'
                ], 422);
            }
            
            $solicitacoes = SolicitacaoExameLaboratorio::with(['paciente', 'medicoSolicitante', 'exame', 'consulta', 'hospital'])
                ->whereIn('id', $ids)
                ->get();
            
            if ($solicitacoes->isEmpty()) {
                return response()->json([
                    'message' => 'Nenhuma solicitação encontrada',
                    'error' => 'Solicitações não encontradas'
                ], 404);
            }
            
            // Filtrar apenas exames concluídos com resultado
            $solicitacoesComResultado = $solicitacoes->filter(function($solicitacao) {
                return $solicitacao->status === 'concluido' && !empty($solicitacao->resultado);
            });
            
            if ($solicitacoesComResultado->isEmpty()) {
                return response()->json([
                    'message' => 'Nenhum exame concluído com resultado encontrado',
                    'error' => 'Resultados não encontrados'
                ], 422);
            }
            
            // Verificar se todas as solicitações são do mesmo paciente e médico
            $primeiraSolicitacao = $solicitacoesComResultado->first();
            $pacienteId = $primeiraSolicitacao->paciente_id;
            $medicoId = $primeiraSolicitacao->medico_solicitante_id;
            
            foreach ($solicitacoesComResultado as $solicitacao) {
                if ($solicitacao->paciente_id !== $pacienteId || $solicitacao->medico_solicitante_id !== $medicoId) {
                    return response()->json([
                        'message' => 'Todas as solicitações devem ser do mesmo paciente e médico',
                        'error' => 'Solicitações incompatíveis'
                    ], 422);
                }
            }
            
            // Buscar configuração do PDF baseada no hospital da primeira solicitação
            $hospitalId = $primeiraSolicitacao->hospital_id ?? ($primeiraSolicitacao->consulta->hospital_id ?? null);
            $dadosComuns = $this->prepararDadosComuns($hospitalId);
            
            $data = array_merge($dadosComuns, [
                'solicitacoes' => $solicitacoesComResultado,
                'primeiraSolicitacao' => $primeiraSolicitacao,
            ]);
            
            // Usar a mesma view de resultado-exame, mas com múltiplas solicitações
            $pdf = Pdf::loadView('documentos.resultado-exame-massa', $data);
            $nomeArquivo = 'resultado-exames-massa-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao gerar resultado de exames em massa',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * 6. COMPROVANTE DE ATENDIMENTO
     */
    public function gerarComprovanteAtendimento($id)
    {
        try {
            $consulta = Consulta::with(['paciente', 'medico', 'sala', 'hospital', 'hospitalDestino'])->findOrFail($id);
            // Buscar configuração do PDF baseada no hospital da consulta
            $hospitalId = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? ($consulta->medico->hospital_id ?? null);
            $dadosComuns = $this->prepararDadosComuns($hospitalId);
            
            $data = array_merge($dadosComuns, [
                'consulta' => $consulta,
            ]);
            
            $pdf = Pdf::loadView('documentos.comprovante-atendimento', $data);
            $nomeArquivo = 'comprovante-atendimento-' . $consulta->id . '-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Erro ao gerar comprovante de atendimento',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Gerar prescrição médica pública (validação por NIF)
     */
    public function gerarPrescricaoPublica(Request $request, $id)
    {
        try {
            $validator = \Illuminate\Support\Facades\Validator::make($request->all(), [
                'nif' => 'required|string',
            ]);

            if ($validator->fails()) {
                return response()->json(['errors' => $validator->errors()], 422);
            }

            $consulta = Consulta::with(['paciente', 'medico', 'sala', 'hospital', 'hospitalDestino'])->findOrFail($id);

            // Validar que o NIF corresponde ao paciente da consulta
            if ($consulta->paciente->nif !== $request->nif) {
                return response()->json([
                    'message' => 'NIF não corresponde a esta consulta',
                ], 403);
            }

            // Verificar se existe prescrição
            if (empty($consulta->prescricao)) {
                return response()->json([
                    'message' => 'Esta consulta não possui prescrição médica',
                ], 404);
            }

            // Buscar configuração do PDF baseada no hospital da consulta
            $hospitalId = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? ($consulta->medico->hospital_id ?? null);
            $dadosComuns = $this->prepararDadosComuns($hospitalId);
            
            $data = array_merge($dadosComuns, [
                'consulta' => $consulta,
            ]);
            
            $pdf = Pdf::loadView('documentos.prescricao', $data);
            $nomeArquivo = 'prescricao-medica-' . $consulta->id . '-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            \Log::error('Erro ao gerar prescrição pública: ' . $e->getMessage());
            return response()->json([
                'message' => 'Erro ao gerar prescrição médica',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Gerar requisição de exames pública (validação por NIF)
     */
    public function gerarRequisicaoExamePorConsultaPublica(Request $request, $consultaId)
    {
        try {
            $validator = \Illuminate\Support\Facades\Validator::make($request->all(), [
                'nif' => 'required|string',
            ]);

            if ($validator->fails()) {
                return response()->json(['errors' => $validator->errors()], 422);
            }

            $consulta = Consulta::with(['paciente', 'hospital', 'hospitalDestino'])->findOrFail($consultaId);

            // Validar que o NIF corresponde ao paciente da consulta
            if ($consulta->paciente->nif !== $request->nif) {
                return response()->json([
                    'message' => 'NIF não corresponde a esta consulta',
                ], 403);
            }

            $solicitacoes = SolicitacaoExameLaboratorio::with(['paciente', 'medicoSolicitante', 'exame', 'consulta', 'hospital'])
                ->where('consulta_id', $consultaId)
                ->get();
            
            if ($solicitacoes->isEmpty()) {
                return response()->json([
                    'message' => 'Nenhuma solicitação de exame encontrada para esta consulta',
                    'error' => 'Solicitações não encontradas'
                ], 404);
            }
            
            $primeiraSolicitacao = $solicitacoes->first();
            // Buscar configuração do PDF baseada no hospital da consulta ou da solicitação
            $hospitalId = $consulta->hospital_id ?? $consulta->hospital_destino_id ?? ($primeiraSolicitacao->hospital_id ?? null);
            $dadosComuns = $this->prepararDadosComuns($hospitalId);
            
            $data = array_merge($dadosComuns, [
                'solicitacoes' => $solicitacoes,
                'primeiraSolicitacao' => $primeiraSolicitacao,
            ]);
            
            $pdf = Pdf::loadView('documentos.requisicao-exame-massa', $data);
            $nomeArquivo = 'requisicao-exames-consulta-' . $consultaId . '-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            \Log::error('Erro ao gerar requisição de exames pública: ' . $e->getMessage(), [
                'consulta_id' => $consultaId,
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'message' => 'Erro ao gerar requisição de exames',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Gerar PDF de listagem de pacientes com consultas
     */
    public function gerarListagemPacientesConsultas(Request $request)
    {
        try {
            $user = auth()->user();
            
            if (!$user) {
                return response()->json(['message' => 'Usuário não autenticado'], 401);
            }

            // Validar permissões (admin, gestor, admin_master)
            if (!in_array($user->role, ['admin', 'gestor', 'admin_master'])) {
                return response()->json(['message' => 'Acesso negado'], 403);
            }

            // Filtros
            $dataInicio = $request->has('data_inicio') 
                ? Carbon::parse($request->data_inicio)->startOfDay()
                : null;
            
            $dataFim = $request->has('data_fim')
                ? Carbon::parse($request->data_fim)->endOfDay()
                : null;

            $status = $request->get('status'); // agendada, confirmada, realizada, cancelada
            $especialidade = $request->get('especialidade');
            $hospitalId = $request->get('hospital_id');

            // Query base
            $query = Consulta::with(['paciente', 'medico', 'sala', 'hospital'])
                ->where('tipo_consulta', '!=', 'urgencia'); // Excluir urgências

            // Filtrar por hospital (exceto admin_master)
            if ($user->hospital_id && !$user->isAdminMaster()) {
                $query->where('hospital_id', $user->hospital_id);
            } elseif ($hospitalId && $user->isAdminMaster()) {
                $query->where('hospital_id', $hospitalId);
            }

            // Filtros opcionais
            if ($dataInicio) {
                $query->where('data_consulta', '>=', $dataInicio);
            }
            
            if ($dataFim) {
                $query->where('data_consulta', '<=', $dataFim);
            }

            if ($status) {
                $query->where('status', $status);
            }

            if ($especialidade) {
                $query->whereHas('medico', function($q) use ($especialidade) {
                    $q->where('especialidade', $especialidade);
                });
            }

            // Ordenar por data e hora
            $consultas = $query->orderBy('data_consulta', 'asc')
                ->orderBy('hora_consulta', 'asc')
                ->get();

            // Buscar configuração do PDF baseada no hospital do usuário ou do filtro
            $hospitalIdParaPdf = $hospitalId ?? $user->hospital_id ?? null;
            $dadosComuns = $this->prepararDadosComuns($hospitalIdParaPdf);
            
            $data = array_merge($dadosComuns, [
                'consultas' => $consultas,
                'filtros' => [
                    'data_inicio' => $dataInicio ? $dataInicio->format('d/m/Y') : null,
                    'data_fim' => $dataFim ? $dataFim->format('d/m/Y') : null,
                    'status' => $status,
                    'especialidade' => $especialidade,
                ],
                'total_consultas' => $consultas->count(),
            ]);
            
            $pdf = Pdf::loadView('documentos.listagem-pacientes-consultas', $data)
                ->setPaper('a4', 'portrait')
                ->setOption('margin-top', 20)
                ->setOption('margin-right', 20)
                ->setOption('margin-bottom', 20)
                ->setOption('margin-left', 20);
            
            $nomeArquivo = 'listagem-pacientes-consultas-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            \Log::error('Erro ao gerar listagem de pacientes com consultas: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'message' => 'Erro ao gerar listagem',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Gerar PDF de listagem financeira de consultas
     */
    public function gerarListagemFinanceiro(Request $request)
    {
        try {
            $user = auth()->user();
            
            if (!$user) {
                return response()->json(['message' => 'Usuário não autenticado'], 401);
            }

            // Validar permissões (contabilista)
            if (!method_exists($user, 'isContabilista') || !$user->isContabilista()) {
                return response()->json(['message' => 'Acesso negado'], 403);
            }

            // Filtros
            $dataFiltro = $request->get('data');
            $paga = $request->get('paga'); // true, false, null
            $pedido = $request->get('pedido'); // true, false, null
            $search = $request->get('search');

            // Query base - consultas agendadas e confirmadas do hospital do contabilista
            $query = Consulta::with([
                'paciente:id,nome,nif',
                'medico:id,nome,especialidade',
            ])
            ->whereIn('status', ['agendada', 'confirmada']);

            // Filtrar por hospital do contabilista
            if ($user->hospital_id) {
                $query->where(function($q) use ($user) {
                    $q->where('hospital_id', $user->hospital_id)
                      ->orWhere('hospital_destino_id', $user->hospital_id)
                      ->orWhereHas('medico', function($q) use ($user) {
                          $q->where('hospital_id', $user->hospital_id);
                      });
                });
                
                // Aplicar filtro de 2 dias apenas se NÃO houver pesquisa
                if (!$search) {
                    $dataMinima = \Carbon\Carbon::now()->addDays(2)->startOfDay();
                    $query->where('data_consulta', '>=', $dataMinima);
                }
            }

            // Filtros opcionais
            if ($dataFiltro) {
                $query->whereDate('data_consulta', $dataFiltro);
            }

            if ($paga !== null && $paga !== '') {
                $query->where('paga', $paga === 'true');
            }

            if ($pedido !== null && $pedido !== '') {
                $query->where('pedido', $pedido === 'true');
            }

            if ($search) {
                $query->where(function($q) use ($search) {
                    $q->whereHas('paciente', function($q) use ($search) {
                        $q->where('nome', 'like', "%{$search}%")
                          ->orWhere('nif', 'like', "%{$search}%");
                    })
                    ->orWhereHas('medico', function($q) use ($search) {
                        $q->where('nome', 'like', "%{$search}%");
                    });
                });
            }

            // Ordenar por data
            $consultas = $query->orderBy('data_consulta', 'asc')
                ->orderBy('hora_consulta', 'asc')
                ->get();

            // Buscar configuração do PDF baseada no hospital do usuário
            $hospitalIdParaPdf = $user->hospital_id ?? null;
            $dadosComuns = $this->prepararDadosComuns($hospitalIdParaPdf);
            
            $dataPDF = array_merge($dadosComuns, [
                'consultas' => $consultas,
                'filtros' => [
                    'data' => $dataFiltro ? \Carbon\Carbon::parse($dataFiltro)->format('d/m/Y') : null,
                    'paga' => $paga !== null && $paga !== '' ? ($paga === 'true') : null,
                    'pedido' => $pedido !== null && $pedido !== '' ? ($pedido === 'true') : null,
                ],
                'total_consultas' => $consultas->count(),
                'total_pagas' => $consultas->where('paga', true)->count(),
                'total_nao_pagas' => $consultas->where('paga', false)->count(),
                'total_pedidos' => $consultas->where('pedido', true)->count(),
            ]);
            
            $pdf = Pdf::loadView('documentos.listagem-financeiro', $dataPDF)
                ->setPaper('a4', 'portrait')
                ->setOption('margin-top', 20)
                ->setOption('margin-right', 20)
                ->setOption('margin-bottom', 20)
                ->setOption('margin-left', 20);
            
            $nomeArquivo = 'listagem-financeiro-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            \Log::error('Erro ao gerar listagem financeira: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'message' => 'Erro ao gerar listagem',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Gerar PDF de listagem de exames em triagem
     */
    public function gerarListagemTriagem(Request $request)
    {
        try {
            $user = auth()->user();
            
            if (!$user) {
                return response()->json(['message' => 'Usuário não autenticado'], 401);
            }

            // Validar permissões (admin, gestor, admin_master, enfermeiro)
            if (!in_array($user->role, ['admin', 'gestor', 'admin_master', 'enfermeiro'])) {
                return response()->json(['message' => 'Acesso negado'], 403);
            }

            // Filtros
            $status = $request->get('status'); // solicitado_medico, aceite_laboratorio, etc.
            $urgente = $request->get('urgente'); // true, false
            $dataSolicitacao = $request->get('data_solicitacao');
            $search = $request->get('search');

            // Query base
            $query = SolicitacaoExameLaboratorio::with([
                'paciente:id,nome,nif',
                'exame:id,nome,codigo',
                'medicoSolicitante:id,nome',
                'hospital:id,nome'
            ]);

            // Filtrar por hospital do usuário
            if ($user->hospital_id && !$user->isAdminMaster()) {
                $query->where('hospital_id', $user->hospital_id);
            }

            // Filtros opcionais
            if ($status) {
                $query->where('status', $status);
            }

            if ($urgente !== null && $urgente !== '') {
                $query->where('urgente', $urgente === 'true');
            }

            if ($dataSolicitacao) {
                $query->whereDate('data_solicitacao', $dataSolicitacao);
            }

            if ($search) {
                $query->where(function($q) use ($search) {
                    $q->whereHas('paciente', function($q) use ($search) {
                        $q->where('nome', 'like', "%{$search}%")
                          ->orWhere('nif', 'like', "%{$search}%");
                    })
                    ->orWhereHas('exame', function($q) use ($search) {
                        $q->where('nome', 'like', "%{$search}%");
                    })
                    ->orWhereHas('medicoSolicitante', function($q) use ($search) {
                        $q->where('nome', 'like', "%{$search}%");
                    });
                });
            }

            // Ordenar por data de solicitação
            $solicitacoes = $query->orderBy('data_solicitacao', 'desc')
                ->orderBy('created_at', 'desc')
                ->get();

            // Buscar configuração do PDF baseada no hospital do usuário
            $hospitalIdParaPdf = $user->hospital_id ?? null;
            $dadosComuns = $this->prepararDadosComuns($hospitalIdParaPdf);
            
            $data = array_merge($dadosComuns, [
                'solicitacoes' => $solicitacoes,
                'filtros' => [
                    'status' => $status,
                    'urgente' => $urgente,
                    'data_solicitacao' => $dataSolicitacao,
                    'search' => $search,
                ],
                'total_solicitacoes' => $solicitacoes->count(),
            ]);
            
            $pdf = Pdf::loadView('documentos.listagem-triagem', $data)
                ->setPaper('a4', 'portrait')
                ->setOption('margin-top', 20)
                ->setOption('margin-right', 20)
                ->setOption('margin-bottom', 20)
                ->setOption('margin-left', 20);
            
            $nomeArquivo = 'listagem-triagem-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            \Log::error('Erro ao gerar listagem de triagem: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'message' => 'Erro ao gerar listagem',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Gerar PDF de listagem de atendimentos
     */
    public function gerarListagemAtendimentos(Request $request)
    {
        try {
            $user = auth()->user();
            
            if (!$user) {
                return response()->json(['message' => 'Usuário não autenticado'], 401);
            }

            // Validar permissões
            if (!in_array($user->role, ['admin', 'gestor', 'admin_master', 'atendente', 'medico', 'enfermeiro'])) {
                return response()->json(['message' => 'Acesso negado'], 403);
            }

            // Filtros
            $status = $request->get('status');
            $data = $request->get('data');
            $medicoId = $request->get('medico_id');
            $tipoAtendimento = $request->get('tipo_atendimento'); // ambulatorial, emergencia, urgencia, rotina

            // Query base
            $query = Atendimento::with([
                'paciente:id,nome,nif',
                'medico:id,nome',
                'enfermeiro:id,nome',
                'hospital:id,nome'
            ]);

            // Filtrar por hospital do usuário
            if ($user->hospital_id && !$user->isAdminMaster()) {
                $query->where('hospital_id', $user->hospital_id);
            }

            // Filtros opcionais
            if ($status) {
                $query->where('status', $status);
            }

            if ($data) {
                $query->whereDate('data_atendimento', $data);
            }

            if ($medicoId) {
                $query->where('medico_id', $medicoId);
            }

            if ($tipoAtendimento) {
                $query->where('tipo_atendimento', $tipoAtendimento);
            }

            // Ordenar por data
            $atendimentos = $query->orderBy('data_atendimento', 'desc')
                ->orderBy('hora_atendimento', 'desc')
                ->get();

            // Buscar configuração do PDF baseada no hospital do usuário
            $hospitalIdParaPdf = $user->hospital_id ?? null;
            $dadosComuns = $this->prepararDadosComuns($hospitalIdParaPdf);
            
            $data = array_merge($dadosComuns, [
                'atendimentos' => $atendimentos,
                'filtros' => [
                    'status' => $status,
                    'data' => $data,
                    'medico_id' => $medicoId,
                    'tipo_atendimento' => $tipoAtendimento,
                ],
                'total_atendimentos' => $atendimentos->count(),
            ]);
            
            $pdf = Pdf::loadView('documentos.listagem-atendimentos', $data)
                ->setPaper('a4', 'portrait')
                ->setOption('margin-top', 20)
                ->setOption('margin-right', 20)
                ->setOption('margin-bottom', 20)
                ->setOption('margin-left', 20);
            
            $nomeArquivo = 'listagem-atendimentos-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            \Log::error('Erro ao gerar listagem de atendimentos: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'message' => 'Erro ao gerar listagem',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    /**
     * Gerar PDF de listagem de triagens
     */
    public function gerarListagemTriagens(Request $request)
    {
        try {
            $user = auth()->user();
            
            if (!$user) {
                return response()->json(['message' => 'Usuário não autenticado'], 401);
            }

            // Validar permissões
            if (!in_array($user->role, ['admin', 'gestor', 'admin_master', 'medico', 'enfermeiro'])) {
                return response()->json(['message' => 'Acesso negado'], 403);
            }

            // Filtros
            $status = $request->get('status');
            $data = $request->get('data');
            $nivelPrioridade = $request->get('nivel_prioridade');
            $destino = $request->get('destino');

            // Query base
            $query = Triagem::with([
                'paciente:id,nome,nif',
                'usuario:id,name',
                'hospital:id,nome'
            ]);

            // Filtrar por hospital do usuário
            if ($user->hospital_id && !$user->isAdminMaster()) {
                $query->where('hospital_id', $user->hospital_id);
            }

            // Filtros opcionais
            if ($status) {
                $query->where('status', $status);
            }

            if ($data) {
                $query->whereDate('data_triagem', $data);
            }

            if ($nivelPrioridade) {
                $query->where('nivel_prioridade', $nivelPrioridade);
            }

            if ($destino) {
                $query->where('destino', $destino);
            }

            // Ordenar por data
            $triagens = $query->orderBy('data_triagem', 'desc')
                ->orderBy('hora_triagem', 'desc')
                ->get();

            // Buscar configuração do PDF baseada no hospital do usuário
            $hospitalIdParaPdf = $user->hospital_id ?? null;
            $dadosComuns = $this->prepararDadosComuns($hospitalIdParaPdf);
            
            $data = array_merge($dadosComuns, [
                'triagens' => $triagens,
                'filtros' => [
                    'status' => $status,
                    'data' => $data,
                    'nivel_prioridade' => $nivelPrioridade,
                    'destino' => $destino,
                ],
                'total_triagens' => $triagens->count(),
            ]);
            
            $pdf = Pdf::loadView('documentos.listagem-triagens', $data)
                ->setPaper('a4', 'portrait')
                ->setOption('margin-top', 20)
                ->setOption('margin-right', 20)
                ->setOption('margin-bottom', 20)
                ->setOption('margin-left', 20);
            
            $nomeArquivo = 'listagem-triagens-' . Carbon::now()->format('YmdHis') . '.pdf';
            
            $response = $pdf->stream($nomeArquivo);
            return $this->adicionarHeadersCors($response, $nomeArquivo);
        } catch (\Exception $e) {
            \Log::error('Erro ao gerar listagem de triagens: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'message' => 'Erro ao gerar listagem',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }
}

