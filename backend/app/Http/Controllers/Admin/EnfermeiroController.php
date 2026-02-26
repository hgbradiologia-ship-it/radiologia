<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Enfermeiro;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Hash;

class EnfermeiroController extends Controller
{
    public function index(Request $request)
    {
        $user = auth()->user();
        $query = Enfermeiro::with(['user', 'hospital']);
        
        // Filtrar por hospital_id se fornecido na query string
        if ($request->has('hospital_id')) {
            $query->where('hospital_id', $request->hospital_id);
        } else {
            // Filtrar enfermeiros por hospital do usuário
            if ($user && $user->isAdminMaster()) {
                // Admin_master vê todos os enfermeiros (sem filtro)
            } elseif ($user && $user->hospital_id) {
                if ($user->isGestor()) {
                    // Gestor vê apenas enfermeiros do seu hospital municipal
                    $query->where('hospital_id', $user->hospital_id);
                } elseif ($user->isAdminOnly()) {
                    // Admin vê apenas enfermeiros do seu hospital (municipal ou central)
                    $query->where('hospital_id', $user->hospital_id);
                } elseif ($user->role === 'atendente') {
                    // Atendente vê apenas enfermeiros do seu hospital
                    $query->where('hospital_id', $user->hospital_id);
                }
            }
        }
        
        $enfermeiros = $query->orderBy('nome')->get();
        return response()->json($enfermeiros);
    }

    public function store(Request $request)
    {
        // Apenas admins normais podem criar enfermeiros (não admin_master)
        $user = auth()->user();
        if (!$user || $user->isAdminMaster()) {
            return response()->json([
                'message' => 'Unauthorized. Only regular admins can create nurses.'
            ], 403);
        }
        
        $validator = Validator::make($request->all(), [
            'nome' => 'required|string|max:255',
            'registro' => 'required|string|unique:enfermeiros,registro',
            'especialidade' => 'nullable|string|max:255',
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

        // Se for admin normal, garantir que só pode criar enfermeiro no seu hospital
        if ($user && method_exists($user, 'isAdminOnly') && $user->isAdminOnly() && $user->hospital_id) {
            if ($request->hospital_id != $user->hospital_id) {
                return response()->json([
                    'errors' => ['hospital_id' => ['Você só pode criar enfermeiros no seu hospital']]
                ], 422);
            }
        }

        $enfermeiro = Enfermeiro::create($request->only(['nome', 'registro', 'especialidade', 'email', 'telefone', 'hospital_id']));

        // Criar usuário de login se solicitado
        if ($request->criar_login && $request->login_email && $request->login_password) {
            User::create([
                'name' => $enfermeiro->nome,
                'email' => $request->login_email,
                'password' => Hash::make($request->login_password),
                'role' => 'enfermeiro',
                'enfermeiro_id' => $enfermeiro->id,
                'hospital_id' => $enfermeiro->hospital_id, // Associar ao hospital do enfermeiro
            ]);
        }

        return response()->json(['data' => $enfermeiro->load('user')], 201);
    }

    public function show($id)
    {
        $enfermeiro = Enfermeiro::with(['user', 'hospital'])->findOrFail($id);
        return response()->json(['data' => $enfermeiro]);
    }

    public function update(Request $request, $id)
    {
        // Apenas admins normais podem editar enfermeiros (não admin_master)
        $user = auth()->user();
        if (!$user || $user->isAdminMaster()) {
            return response()->json([
                'message' => 'Unauthorized. Only regular admins can update nurses.'
            ], 403);
        }
        $enfermeiro = Enfermeiro::findOrFail($id);

        $validator = Validator::make($request->all(), [
            'nome' => 'sometimes|required|string|max:255',
            'registro' => 'sometimes|required|string|unique:enfermeiros,registro,' . $id,
            'especialidade' => 'nullable|string|max:255',
            'email' => 'nullable|email|max:255',
            'telefone' => 'nullable|string|max:255',
            'hospital_id' => 'required|exists:hospitais,id',
            'criar_login' => 'boolean',
            'login_email' => 'required_if:criar_login,true|email|unique:users,email,' . ($enfermeiro->user ? $enfermeiro->user->id : 'NULL') . ',id',
            'login_password' => 'nullable|string|min:6',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        // Se for admin normal, garantir que só pode editar enfermeiro do seu hospital
        if ($user && method_exists($user, 'isAdminOnly') && $user->isAdminOnly() && $user->hospital_id) {
            // Verificar se o enfermeiro atual pertence ao hospital do admin
            if ($enfermeiro->hospital_id != $user->hospital_id) {
                return response()->json([
                    'errors' => ['hospital_id' => ['Você só pode editar enfermeiros do seu hospital']]
                ], 422);
            }
            // Verificar se está tentando mudar para outro hospital
            if ($request->hospital_id != $user->hospital_id) {
                return response()->json([
                    'errors' => ['hospital_id' => ['Você só pode associar enfermeiros ao seu hospital']]
                ], 422);
            }
        }

        $enfermeiro->update($request->only(['nome', 'registro', 'especialidade', 'email', 'telefone', 'hospital_id']));

        // Gerenciar usuário de login
        if ($request->criar_login && $request->login_email) {
            $userData = [
                'name' => $enfermeiro->nome,
                'email' => $request->login_email,
                'role' => 'enfermeiro',
                'enfermeiro_id' => $enfermeiro->id,
                'hospital_id' => $enfermeiro->hospital_id, // Associar ao hospital do enfermeiro
            ];

            if ($request->login_password) {
                $userData['password'] = Hash::make($request->login_password);
            }

            if ($enfermeiro->user) {
                // Atualizar usuário existente
                $enfermeiro->user->update($userData);
            } else {
                // Criar novo usuário
                if ($request->login_password) {
                    User::create($userData);
                }
            }
        }

        return response()->json(['data' => $enfermeiro->load('user')]);
    }

    public function destroy($id)
    {
        // Apenas admins normais podem deletar enfermeiros (não admin_master)
        $user = auth()->user();
        if (!$user || $user->isAdminMaster()) {
            return response()->json([
                'message' => 'Unauthorized. Only regular admins can delete nurses.'
            ], 403);
        }
        
        $enfermeiro = Enfermeiro::findOrFail($id);
        $enfermeiro->delete();

        return response()->json(['message' => 'Enfermeiro removido com sucesso']);
    }
}
