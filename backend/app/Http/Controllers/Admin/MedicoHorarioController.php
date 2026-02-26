<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\MedicoHorario;
use App\Models\Medico;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Carbon\Carbon;

class MedicoHorarioController extends Controller
{
    public function index(Request $request)
    {
        $user = auth()->user();
        $query = MedicoHorario::with(['medico', 'hospital']);

        if ($request->has('medico_id')) {
            $query->where('medico_id', $request->medico_id);
        }

        // SEGURANÇA: Filtrar por hospital - admin normal só vê horários do seu hospital
        $hospitalIdParaFiltrar = $request->hospital_id;
        $mostrarTodosHospitais = false;
        
        // Se solicitar mostrar todos os hospitais, permitir para visualização
        // Isso permite ver dias de trabalho em outros hospitais, mas só pode editar o próprio hospital
        if ($request->has('mostrar_todos_hospitais') && $request->mostrar_todos_hospitais == 'true') {
            $mostrarTodosHospitais = true;
        }
        
        // Se for admin normal e não solicitou mostrar todos, SEMPRE filtrar pelo hospital do admin
        if (!$mostrarTodosHospitais && $user && $user->isAdminOnly() && $user->hospital_id) {
            $hospitalIdParaFiltrar = $user->hospital_id;
        }
        
        if (!$mostrarTodosHospitais) {
            if ($hospitalIdParaFiltrar) {
                $query->where('hospital_id', $hospitalIdParaFiltrar);
            } elseif ($user && $user->hospital_id && !$user->isAdminMaster()) {
                // Se não forneceu hospital_id e não é admin_master, filtrar pelo hospital do usuário
                $query->where('hospital_id', $user->hospital_id);
            }
        }

        if ($request->has('mes')) {
            $mes = Carbon::parse($request->mes)->startOfMonth();
            $inicioMes = $mes->format('Y-m-d');
            $fimMes = $mes->copy()->endOfMonth()->format('Y-m-d');
            
            \Log::info('Buscando horários - filtro de mês:', [
                'mes_recebido' => $request->mes,
                'inicio_mes' => $inicioMes,
                'fim_mes' => $fimMes,
                'medico_id' => $request->medico_id,
                'hospital_id' => $hospitalIdParaFiltrar,
                'user_id' => $user->id ?? null,
                'user_role' => $user->role ?? null,
                'user_hospital_id' => $user->hospital_id ?? null
            ]);
            
            $query->whereBetween('data', [$inicioMes, $fimMes]);
        }

        $horarios = $query->orderBy('data')->get();
        
        \Log::info('Horários encontrados:', [
            'total' => $horarios->count(),
            'horarios' => $horarios->map(function($h) {
                return [
                    'id' => $h->id,
                    'medico_id' => $h->medico_id,
                    'hospital_id' => $h->hospital_id,
                    'data' => $h->data,
                    'disponivel' => $h->disponivel
                ];
            })->toArray()
        ]);

        // Formatar datas para garantir formato YYYY-MM-DD
        $horariosFormatados = $horarios->map(function($horario) {
            return [
                'id' => $horario->id,
                'medico_id' => $horario->medico_id,
                'hospital_id' => $horario->hospital_id,
                'data' => Carbon::parse($horario->data)->format('Y-m-d'),
                'disponivel' => $horario->disponivel,
                'observacoes' => $horario->observacoes,
                'medico' => $horario->medico,
                'hospital' => $horario->hospital ? [
                    'id' => $horario->hospital->id,
                    'nome' => $horario->hospital->nome,
                ] : null,
            ];
        });

        return response()->json(['data' => $horariosFormatados]);
    }

    public function store(Request $request)
    {
        $user = auth()->user();
        
        $validator = Validator::make($request->all(), [
            'medico_id' => 'required|exists:medicos,id',
            'hospital_id' => 'nullable|exists:hospitais,id',
            'data' => 'required|date',
            'disponivel' => 'boolean',
            'observacoes' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        // SEGURANÇA: Se for admin normal (não admin_master), SEMPRE usar hospital do admin
        // Admin normal não pode configurar agenda de outro hospital
        $hospitalId = $request->hospital_id;
        
        if ($user && $user->isAdminOnly() && $user->hospital_id) {
            // Admin normal: IGNORAR hospital_id fornecido e usar sempre o hospital do admin
            $hospitalId = $user->hospital_id;
        } elseif ($user && $user->isAdminMaster() && $request->hospital_id) {
            // Admin master pode escolher hospital, mas validar se tem permissão
            $hospitalId = $request->hospital_id;
        } elseif ($user && $user->isAdminMaster() && !$request->hospital_id && $user->hospital_id) {
            // Admin master sem hospital_id fornecido: usar hospital do admin
            $hospitalId = $user->hospital_id;
        } elseif ($user && $user->isMedico() && $user->hospital_id) {
            // Médico: usar hospital do médico
            $hospitalId = $user->hospital_id;
        } elseif (!$hospitalId) {
            // Se ainda não tiver hospital_id, buscar do médico (hospital principal)
            $medico = Medico::find($request->medico_id);
            if ($medico) {
                $hospitalPrincipal = $medico->hospitalPrincipal();
                if ($hospitalPrincipal) {
                    $hospitalId = $hospitalPrincipal->id;
                } elseif ($medico->hospital_id) {
                    $hospitalId = $medico->hospital_id;
                }
            }
        }
        
        // Validação de segurança: Admin normal não pode usar hospital diferente do seu
        if ($user && $user->isAdminOnly() && $hospitalId != $user->hospital_id) {
            return response()->json([
                'message' => 'Você só pode configurar a agenda para o seu próprio hospital',
                'errors' => ['hospital_id' => ['Admin normal só pode configurar agenda do seu próprio hospital.']]
            ], 403);
        }

        $horario = MedicoHorario::updateOrCreate(
            [
                'medico_id' => $request->medico_id,
                'hospital_id' => $hospitalId,
                'data' => $request->data,
            ],
            $request->only(['disponivel', 'observacoes'])
        );

        return response()->json(['data' => $horario->load('medico')], 201);
    }

    public function update(Request $request, $id)
    {
        $user = auth()->user();
        $horario = MedicoHorario::findOrFail($id);

        // SEGURANÇA: Admin normal só pode atualizar horários do seu próprio hospital
        if ($user && $user->isAdminOnly() && $user->hospital_id && $horario->hospital_id != $user->hospital_id) {
            return response()->json([
                'message' => 'Você só pode atualizar horários do seu próprio hospital',
                'errors' => ['hospital_id' => ['Admin normal só pode atualizar agenda do seu próprio hospital.']]
            ], 403);
        }

        $validator = Validator::make($request->all(), [
            'disponivel' => 'boolean',
            'observacoes' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $horario->update($request->only(['disponivel', 'observacoes']));

        return response()->json(['data' => $horario->load('medico')]);
    }

    public function destroy($id)
    {
        $user = auth()->user();
        $horario = MedicoHorario::findOrFail($id);

        // SEGURANÇA: Admin normal só pode deletar horários do seu próprio hospital
        if ($user && $user->isAdminOnly() && $user->hospital_id && $horario->hospital_id != $user->hospital_id) {
            return response()->json([
                'message' => 'Você só pode remover horários do seu próprio hospital',
                'errors' => ['hospital_id' => ['Admin normal só pode remover agenda do seu próprio hospital.']]
            ], 403);
        }

        $horario->delete();

        return response()->json(['message' => 'Horário removido com sucesso']);
    }

    public function bulkUpdate(Request $request)
    {
        try {
        $validator = Validator::make($request->all(), [
            'medico_id' => 'required|exists:medicos,id',
            'hospital_id' => 'nullable|exists:hospitais,id',
            'datas' => 'required|array|min:1',
            'datas.*' => 'date',
            'disponivel' => 'boolean',
        ]);

        if ($validator->fails()) {
                \Log::error('Erro de validação ao atualizar horários em massa:', [
                    'errors' => $validator->errors()->toArray(),
                    'request' => $request->all()
                ]);
                return response()->json([
                    'errors' => $validator->errors(), 
                    'message' => 'Erro de validação: ' . $validator->errors()->first()
                ], 422);
        }

        $user = auth()->user();
        $medicoId = $request->medico_id;
        $datas = $request->datas;
        $disponivel = $request->input('disponivel', true);

        // SEGURANÇA: Determinar hospital_id - agenda é sempre por hospital específico
        // Cada admin configura a agenda do médico APENAS no seu próprio hospital
        $hospitalId = $request->hospital_id;
        
        \Log::info('Salvando horários em massa - antes da lógica de hospital:', [
            'hospital_id_request' => $request->hospital_id,
            'user_id' => $user->id ?? null,
            'user_role' => $user->role ?? null,
            'user_hospital_id' => $user->hospital_id ?? null,
            'medico_id' => $medicoId,
            'total_datas' => count($datas),
            'disponivel' => $disponivel
        ]);
        
        // SEGURANÇA: Se for admin normal (não admin_master), SEMPRE usar hospital do admin
        // Admin normal não pode configurar agenda de outro hospital
        if ($user && $user->isAdminOnly() && $user->hospital_id) {
            // Admin normal: IGNORAR hospital_id fornecido e usar sempre o hospital do admin
            $hospitalId = $user->hospital_id;
            \Log::info('Admin normal - usando hospital do admin:', ['hospital_id' => $hospitalId]);
        } elseif ($user && $user->isAdminMaster() && $request->hospital_id) {
            // Admin master pode escolher hospital
            $hospitalId = $request->hospital_id;
            \Log::info('Admin master - usando hospital fornecido:', ['hospital_id' => $hospitalId]);
        } elseif ($user && $user->isAdminMaster() && !$request->hospital_id && $user->hospital_id) {
            // Admin master sem hospital_id fornecido: usar hospital do admin
            $hospitalId = $user->hospital_id;
            \Log::info('Admin master - usando hospital do admin:', ['hospital_id' => $hospitalId]);
        } elseif ($user && $user->hospital_id && !$hospitalId) {
            // Outros usuários: usar hospital do usuário se não fornecido
            $hospitalId = $user->hospital_id;
        } elseif (!$hospitalId) {
            // Se ainda não tiver, buscar hospital principal do médico
            $medico = Medico::find($medicoId);
            if ($medico) {
                $hospitalPrincipal = $medico->hospitalPrincipal();
                if ($hospitalPrincipal) {
                    $hospitalId = $hospitalPrincipal->id;
                } elseif ($medico->hospital_id) {
                    $hospitalId = $medico->hospital_id;
                }
            }
        }
        
        // Validação de segurança CRÍTICA: Admin normal não pode usar hospital diferente do seu
        if ($user && $user->isAdminOnly() && $hospitalId != $user->hospital_id) {
            return response()->json([
                'message' => 'Você só pode configurar a agenda para o seu próprio hospital',
                'errors' => ['hospital_id' => ['Admin normal só pode configurar agenda do seu próprio hospital.']]
            ], 403);
        }

        if (!$hospitalId) {
            return response()->json([
                'message' => 'Hospital é obrigatório para definir agenda',
                'errors' => ['hospital_id' => ['O hospital é obrigatório para definir a agenda do médico.']]
            ], 422);
        }

        // Verificar se o médico está associado a este hospital
        $medico = Medico::find($medicoId);
        if (!$medico) {
            return response()->json(['message' => 'Médico não encontrado'], 404);
        }

        // Verificar se o médico está associado ao hospital
        // Se não estiver, permitir apenas se o usuário for admin do mesmo hospital
        // Isso permite que admins configurem a agenda antes de vincular o médico ao hospital
        $medicoHospital = $medico->hospitais()->where('hospitais.id', $hospitalId)->first();
        $medicoHospitalDireto = $medico->hospital_id === $hospitalId;
        
        if (!$medicoHospital && !$medicoHospitalDireto) {
            // Se o médico não está vinculado ao hospital, verificar se o usuário é admin desse hospital
            if ($user && $user->hospital_id == $hospitalId && ($user->isAdmin() || $user->isAdminMaster())) {
                // Admin pode configurar agenda mesmo se médico não estiver vinculado ainda
                // Isso permite que o admin configure a agenda e depois vincule o médico
            } else {
                return response()->json([
                    'message' => 'Médico não está associado a este hospital',
                    'errors' => ['hospital_id' => ['O médico precisa estar associado ao hospital antes de definir a agenda, ou você precisa ser admin deste hospital.']]
                ], 422);
            }
        }

        $horarios = [];
        $erros = [];

        // Aplicar agenda apenas para o hospital específico
        foreach ($datas as $data) {
            try {
                // Validar formato de data
                $dataCarbon = Carbon::parse($data);
                
                \Log::info("Tentando salvar horário:", [
                    'medico_id' => $medicoId,
                    'hospital_id' => $hospitalId,
                    'data' => $dataCarbon->format('Y-m-d'),
                    'disponivel' => $disponivel
                ]);
                
                $horario = MedicoHorario::updateOrCreate(
                    [
                        'medico_id' => $medicoId,
                        'hospital_id' => $hospitalId,
                        'data' => $dataCarbon->format('Y-m-d'),
                    ],
                    [
                        'disponivel' => $disponivel,
                    ]
                );
                
                \Log::info("Horário salvo com sucesso:", [
                    'id' => $horario->id,
                    'medico_id' => $horario->medico_id,
                    'hospital_id' => $horario->hospital_id,
                    'data' => $horario->data->format('Y-m-d')
                ]);
                
                $horarios[] = $horario;
            } catch (\Exception $e) {
                \Log::error("Erro ao processar data {$data}:", [
                    'error' => $e->getMessage(),
                    'trace' => $e->getTraceAsString(),
                    'medico_id' => $medicoId,
                    'hospital_id' => $hospitalId
                ]);
                $erros[] = "Erro ao processar data {$data}: " . $e->getMessage();
            }
        }

        if (count($erros) > 0) {
            return response()->json([
                'data' => $horarios,
                'errors' => $erros,
                'message' => 'Alguns horários foram atualizados, mas ocorreram erros'
            ], 207); // 207 Multi-Status
        }

        return response()->json([
            'data' => $horarios,
            'message' => count($horarios) . ' horário(s) atualizado(s) com sucesso'
        ]);
        } catch (\Exception $e) {
            \Log::error('Erro ao atualizar horários em massa:', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
                'request' => $request->all()
            ]);
            return response()->json([
                'message' => 'Erro ao atualizar horários: ' . $e->getMessage(),
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }
}

