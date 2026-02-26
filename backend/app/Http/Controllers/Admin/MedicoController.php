<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Medico;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\DB;

class MedicoController extends Controller
{
    public function index(Request $request)
    {
        $user = auth()->user();
        $query = Medico::with(['user', 'hospital', 'hospitais']);
        
        // Filtrar médicos por hospital do usuário
        if ($user && $user->isAdminMaster()) {
            // Admin_master vê todos os médicos (sem filtro)
        } elseif ($user && $user->hospital_id) {
            $hospitalId = $user->hospital_id;
            
            if ($user->isGestor() || $user->isAdminOnly() || $user->role === 'atendente') {
                // Incluir médicos vinculados via tabela pivot médico_hospital
                // Médicos que estão vinculados ao hospital do usuário (via pivot) OU têm hospital_id igual
                $query->where(function($q) use ($hospitalId) {
                    // Médicos com hospital_id direto igual ao hospital do usuário
                    $q->where('hospital_id', $hospitalId)
                      // OU médicos vinculados via tabela pivot médico_hospital
                      ->orWhereHas('hospitais', function($subQuery) use ($hospitalId) {
                          $subQuery->where('hospitais.id', $hospitalId)
                                   ->where('medico_hospital.ativo', true);
                      });
                });
            }
        }
        
        $medicos = $query->orderBy('nome')->get();
        return response()->json(['data' => $medicos]);
    }

    public function store(Request $request)
    {
        // Apenas admins normais podem criar médicos (não admin_master)
        $user = auth()->user();
        if (!$user || $user->isAdminMaster()) {
            return response()->json([
                'message' => 'Unauthorized. Only regular admins can create doctors.'
            ], 403);
        }
        
        $validator = Validator::make($request->all(), [
            'nome' => 'required|string|max:255',
            'crm' => 'required|string|unique:medicos,crm',
            'especialidade' => 'required|string|max:255',
            'email' => 'nullable|email|max:255',
            'telefone' => 'nullable|string|max:255',
            'hospital_id' => 'required|exists:hospitais,id',
            'criar_login' => 'boolean',
            'login_email' => 'required_if:criar_login,true|email|unique:users,email',
            'login_password' => 'required_if:criar_login,true|string|min:6',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        // Se for admin normal, garantir que só pode criar médico no seu hospital
        if ($user && method_exists($user, 'isAdminOnly') && $user->isAdminOnly() && $user->hospital_id) {
            if ($request->hospital_id != $user->hospital_id) {
                return response()->json([
                    'errors' => ['hospital_id' => ['Você só pode criar médicos no seu hospital']]
                ], 422);
            }
        }

        $medico = Medico::create($request->only(['nome', 'crm', 'especialidade', 'email', 'telefone', 'hospital_id']));

        // Criar usuário de login se solicitado
        if ($request->criar_login && $request->login_email && $request->login_password) {
            User::create([
                'name' => $medico->nome,
                'email' => $request->login_email,
                'password' => Hash::make($request->login_password),
                'role' => 'medico',
                'medico_id' => $medico->id,
                'hospital_id' => $medico->hospital_id, // Associar ao hospital do médico
            ]);
        }

        return response()->json(['data' => $medico->load('user')], 201);
    }

    public function show($id)
    {
        $medico = Medico::with(['user', 'hospital', 'hospitais'])->findOrFail($id);
        return response()->json(['data' => $medico]);
    }

    /**
     * Listar hospitais associados ao médico
     */
    public function hospitais($id)
    {
        $user = auth()->user();
        
        // Apenas admin_master pode gerenciar hospitais dos médicos
        if (!$user || !$user->isAdminMaster()) {
            return response()->json([
                'message' => 'Unauthorized. Apenas Admin Master pode gerenciar hospitais dos médicos.'
            ], 403);
        }
        
        $medico = Medico::findOrFail($id);
        $hospitais = $medico->hospitais()->withPivot('ativo', 'principal')->get();
        
        return response()->json(['data' => $hospitais]);
    }

    /**
     * Adicionar hospital ao médico
     */
    public function adicionarHospital(Request $request, $id)
    {
        $user = auth()->user();
        
        // Apenas admin_master pode gerenciar hospitais dos médicos
        if (!$user || !$user->isAdminMaster()) {
            return response()->json([
                'message' => 'Unauthorized. Apenas Admin Master pode gerenciar hospitais dos médicos.'
            ], 403);
        }
        $validator = Validator::make($request->all(), [
            'hospital_id' => 'required|exists:hospitais,id',
            'principal' => 'boolean',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $medico = Medico::findOrFail($id);
        
        // Verificar se já está associado
        if ($medico->hospitais()->where('hospitais.id', $request->hospital_id)->exists()) {
            return response()->json([
                'message' => 'Médico já está associado a este hospital'
            ], 422);
        }

        // Se marcar como principal, remover principal de outros
        if ($request->principal) {
            $medico->hospitais()->each(function($hospital) use ($medico) {
                $medico->hospitais()->updateExistingPivot($hospital->id, ['principal' => false]);
            });
        }

        $medico->hospitais()->attach($request->hospital_id, [
            'ativo' => true,
            'principal' => $request->principal ?? false,
        ]);

        return response()->json([
            'message' => 'Hospital adicionado com sucesso',
            'data' => $medico->hospitais()->withPivot('ativo', 'principal')->get()
        ], 201);
    }

    /**
     * Remover hospital do médico
     */
    public function removerHospital(Request $request, $id)
    {
        $user = auth()->user();
        
        // Apenas admin_master pode gerenciar hospitais dos médicos
        if (!$user || !$user->isAdminMaster()) {
            return response()->json([
                'message' => 'Unauthorized. Apenas Admin Master pode gerenciar hospitais dos médicos.'
            ], 403);
        }
        
        $validator = Validator::make($request->all(), [
            'hospital_id' => 'required|exists:hospitais,id',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $medico = Medico::findOrFail($id);
        
        // Não permitir remover se for o único hospital
        if ($medico->hospitais()->count() <= 1) {
            return response()->json([
                'message' => 'Não é possível remover o único hospital associado ao médico'
            ], 422);
        }

        $medico->hospitais()->detach($request->hospital_id);

        return response()->json([
            'message' => 'Hospital removido com sucesso'
        ]);
    }

    /**
     * Atualizar status do hospital (ativo/principal)
     */
    public function atualizarHospital(Request $request, $id)
    {
        $user = auth()->user();
        
        // Apenas admin_master pode gerenciar hospitais dos médicos
        if (!$user || !$user->isAdminMaster()) {
            return response()->json([
                'message' => 'Unauthorized. Apenas Admin Master pode gerenciar hospitais dos médicos.'
            ], 403);
        }
        
        $validator = Validator::make($request->all(), [
            'hospital_id' => 'required|exists:hospitais,id',
            'ativo' => 'boolean',
            'principal' => 'boolean',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $medico = Medico::findOrFail($id);
        
        // Verificar se está associado
        if (!$medico->hospitais()->where('hospitais.id', $request->hospital_id)->exists()) {
            return response()->json([
                'message' => 'Médico não está associado a este hospital'
            ], 422);
        }

        try {
            // Se marcar como principal, remover principal de outros
            if ($request->has('principal') && $request->principal) {
                DB::table('medico_hospital')
                    ->where('medico_id', $medico->id)
                    ->where('hospital_id', '!=', $request->hospital_id)
                    ->update(['principal' => false]);
            }

            // Preparar dados para atualizar
            $pivotData = [];
            if ($request->has('ativo')) {
                $pivotData['ativo'] = $request->ativo;
            }
            if ($request->has('principal')) {
                $pivotData['principal'] = $request->principal;
            }

            // Atualizar pivot apenas se houver dados para atualizar
            if (!empty($pivotData)) {
                DB::table('medico_hospital')
                    ->where('medico_id', $medico->id)
                    ->where('hospital_id', $request->hospital_id)
                    ->update($pivotData);
            }
        } catch (\Exception $e) {
            \Log::error('Erro ao atualizar hospital do médico: ' . $e->getMessage(), [
                'medico_id' => $medico->id,
                'hospital_id' => $request->hospital_id,
                'request' => $request->all(),
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'message' => 'Erro ao atualizar hospital: ' . $e->getMessage()
            ], 500);
        }

        return response()->json([
            'message' => 'Hospital atualizado com sucesso',
            'data' => $medico->hospitais()->withPivot('ativo', 'principal')->get()
        ]);
    }

    public function update(Request $request, $id)
    {
        // Apenas admins normais podem editar médicos (não admin_master)
        $user = auth()->user();
        if (!$user || $user->isAdminMaster()) {
            return response()->json([
                'message' => 'Unauthorized. Only regular admins can update doctors.'
            ], 403);
        }
        $medico = Medico::findOrFail($id);

        $validator = Validator::make($request->all(), [
            'nome' => 'sometimes|required|string|max:255',
            'crm' => 'sometimes|required|string|unique:medicos,crm,' . $id,
            'especialidade' => 'sometimes|required|string|max:255',
            'email' => 'nullable|email|max:255',
            'telefone' => 'nullable|string|max:255',
            'hospital_id' => 'required|exists:hospitais,id',
            'criar_login' => 'boolean',
            'login_email' => 'required_if:criar_login,true|email|unique:users,email,' . ($medico->user ? $medico->user->id : 'NULL') . ',id',
            'login_password' => 'nullable|string|min:6',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        // Se for admin normal, garantir que só pode editar médico do seu hospital
        if ($user && method_exists($user, 'isAdminOnly') && $user->isAdminOnly() && $user->hospital_id) {
            // Verificar se o médico atual pertence ao hospital do admin
            if ($medico->hospital_id != $user->hospital_id) {
                return response()->json([
                    'errors' => ['hospital_id' => ['Você só pode editar médicos do seu hospital']]
                ], 422);
            }
            // Verificar se está tentando mudar para outro hospital
            if ($request->hospital_id != $user->hospital_id) {
                return response()->json([
                    'errors' => ['hospital_id' => ['Você só pode associar médicos ao seu hospital']]
                ], 422);
            }
        }

        $medico->update($request->only(['nome', 'crm', 'especialidade', 'email', 'telefone', 'hospital_id']));

        // Gerenciar usuário de login
        if ($request->criar_login && $request->login_email) {
            $userData = [
                'name' => $medico->nome,
                'email' => $request->login_email,
                'role' => 'medico',
                'medico_id' => $medico->id,
                'hospital_id' => $medico->hospital_id, // Associar ao hospital do médico
            ];

            if ($request->login_password) {
                $userData['password'] = Hash::make($request->login_password);
            }

            if ($medico->user) {
                // Atualizar usuário existente
                $medico->user->update($userData);
            } else {
                // Criar novo usuário
                if ($request->login_password) {
                    User::create($userData);
                }
            }
        }

        return response()->json(['data' => $medico->load('user')]);
    }

    public function destroy($id)
    {
        // Apenas admins normais podem deletar médicos (não admin_master)
        $user = auth()->user();
        if (!$user || $user->isAdminMaster()) {
            return response()->json([
                'message' => 'Unauthorized. Only regular admins can delete doctors.'
            ], 403);
        }
        
        $medico = Medico::findOrFail($id);
        $medico->delete();

        return response()->json(['message' => 'Médico removido com sucesso']);
    }
}

