<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;

class UserController extends Controller
{
    public function index(Request $request)
    {
        try {
            $user = auth()->user();
            
            // Verificar autenticação
            if (!$user) {
                return response()->json([
                    'message' => 'Unauthenticated.'
                ], 401);
            }
            
            $query = User::query();

        // Busca
        if ($request->has('search')) {
            $search = $request->search;
            $query->where(function($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%");
            });
        }

        // Filtro por role
        if ($request->has('role')) {
            $query->where('role', $request->role);
        }

            // Se não for admin_master, aplicar filtros
            if (!$user || !$user->isAdminMaster()) {
                // Não mostrar admin_master
                $query->where('role', '!=', 'admin_master');
                
                // Se for admin normal, só pode ver médicos, enfermeiros, atendentes e contabilistas do seu hospital
                if ($user && method_exists($user, 'isAdminOnly') && $user->isAdminOnly() && $user->hospital_id) {
                    // Apenas médicos, enfermeiros, atendentes e contabilistas
                    $query->whereIn('role', ['medico', 'enfermeiro', 'atendente', 'contabilista']);
                    // Do mesmo hospital
                    $query->where('hospital_id', $user->hospital_id);
                }
            }

            // Carregar relacionamentos de forma segura
            $users = $query->with([
                'medico' => function($q) {
                    $q->with('hospital');
                },
                'enfermeiro' => function($q) {
                    $q->with('hospital');
                },
                'hospital'
            ])->orderBy('name')->get();

            // Serializar manualmente para evitar problemas com relações null
            $usersData = $users->map(function ($userItem) {
                try {
                $data = [
                        'id' => $userItem->id,
                        'name' => $userItem->name ?? '',
                        'email' => $userItem->email ?? '',
                        'role' => $userItem->role ?? '',
                        'medico_id' => $userItem->medico_id ?? null,
                        'enfermeiro_id' => $userItem->enfermeiro_id ?? null,
                        'hospital_id' => $userItem->hospital_id ?? null,
                ];

                // Incluir médico se existir
                    if ($userItem->medico) {
                        try {
                    $medicoData = [
                                'id' => $userItem->medico->id ?? null,
                                'nome' => $userItem->medico->nome ?? '',
                                'especialidade' => $userItem->medico->especialidade ?? '',
                                'crm' => $userItem->medico->crm ?? null,
                    ];
                    
                    // Incluir hospital do médico se existir
                            if ($userItem->medico->hospital) {
                        $medicoData['hospital'] = [
                                    'id' => $userItem->medico->hospital->id ?? null,
                                    'nome' => $userItem->medico->hospital->nome ?? '',
                                    'tipo' => $userItem->medico->hospital->tipo ?? '',
                        ];
                    }
                    
                    $data['medico'] = $medicoData;
                        } catch (\Exception $e) {
                            Log::warning('Erro ao serializar médico: ' . $e->getMessage());
                            $data['medico'] = null;
                        }
                } else {
                    $data['medico'] = null;
                }

                // Incluir enfermeiro se existir
                if ($userItem->enfermeiro) {
                    try {
                        $enfermeiroData = [
                            'id' => $userItem->enfermeiro->id ?? null,
                            'nome' => $userItem->enfermeiro->nome ?? '',
                            'especialidade' => $userItem->enfermeiro->especialidade ?? '',
                            'registro' => $userItem->enfermeiro->registro ?? null,
                        ];
                        
                        // Incluir hospital do enfermeiro se existir
                        if ($userItem->enfermeiro->hospital) {
                            $enfermeiroData['hospital'] = [
                                'id' => $userItem->enfermeiro->hospital->id ?? null,
                                'nome' => $userItem->enfermeiro->hospital->nome ?? '',
                                'tipo' => $userItem->enfermeiro->hospital->tipo ?? '',
                            ];
                        }
                        
                        $data['enfermeiro'] = $enfermeiroData;
                    } catch (\Exception $e) {
                        Log::warning('Erro ao serializar enfermeiro: ' . $e->getMessage());
                        $data['enfermeiro'] = null;
                    }
                } else {
                    $data['enfermeiro'] = null;
                }

                // Incluir hospital se existir
                    if ($userItem->hospital) {
                        try {
                    $data['hospital'] = [
                                'id' => $userItem->hospital->id ?? null,
                                'nome' => $userItem->hospital->nome ?? '',
                                'tipo' => $userItem->hospital->tipo ?? '',
                                'endereco' => $userItem->hospital->endereco ?? null,
                                'telefone' => $userItem->hospital->telefone ?? null,
                                'email' => $userItem->hospital->email ?? null,
                    ];
                        } catch (\Exception $e) {
                            Log::warning('Erro ao serializar hospital: ' . $e->getMessage());
                            $data['hospital'] = null;
                        }
                } else {
                    $data['hospital'] = null;
                }

                    $data['created_at'] = $userItem->created_at ? $userItem->created_at->toDateTimeString() : null;
                    $data['updated_at'] = $userItem->updated_at ? $userItem->updated_at->toDateTimeString() : null;

                return $data;
                } catch (\Exception $e) {
                    Log::warning('Erro ao serializar usuário: ' . $e->getMessage(), [
                        'user_id' => $userItem->id ?? null
                    ]);
                    // Retornar dados mínimos em caso de erro
                    return [
                        'id' => $userItem->id ?? null,
                        'name' => $userItem->name ?? '',
                        'email' => $userItem->email ?? '',
                        'role' => $userItem->role ?? '',
                        'medico_id' => null,
                        'hospital_id' => null,
                        'medico' => null,
                        'hospital' => null,
                        'created_at' => null,
                        'updated_at' => null,
                    ];
                }
            });
            
            return response()->json(['data' => $usersData]);
        } catch (\Illuminate\Auth\AuthenticationException $e) {
            return response()->json([
                'message' => 'Unauthenticated.'
            ], 401);
        } catch (\Exception $e) {
            Log::error('Erro ao buscar usuários: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
                'request' => $request->all()
            ]);
            return response()->json([
                'message' => 'Erro ao buscar usuários',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    public function store(Request $request)
    {
        $user = auth()->user();
        
        // Apenas admin_master pode criar admins e gestores
        if (in_array($request->role, ['admin', 'gestor']) && (!$user || !$user->isAdminMaster())) {
            return response()->json([
                'errors' => ['role' => ['Apenas o Administrador Master pode criar administradores e gestores']]
            ], 403);
        }
        
        // Apenas admins normais podem criar médicos e atendentes (não admin_master)
        if (in_array($request->role, ['medico', 'enfermeiro', 'atendente']) && (!$user || $user->isAdminMaster())) {
            return response()->json([
                'errors' => ['role' => ['Apenas administradores normais podem criar médicos, enfermeiros e atendentes']]
            ], 403);
        }

        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255',
            'email' => 'required|email|unique:users,email',
            'password' => 'required|string|min:6',
            'role' => 'required|in:admin_master,admin,gestor,atendente,medico,enfermeiro,contabilista',
            'medico_id' => 'nullable|exists:medicos,id',
            'enfermeiro_id' => 'nullable|exists:enfermeiros,id',
            'hospital_id' => 'nullable|exists:hospitais,id',
        ]);

        // Admin_master não precisa de hospital_id
        if ($request->role === 'admin_master') {
            $request->merge(['hospital_id' => null]);
        } else {
            // Validar que todos os outros usuários devem ter hospital_id
            if (!$request->hospital_id) {
                return response()->json([
                    'errors' => ['hospital_id' => ['Todos os usuários devem estar associados a um hospital']]
                ], 422);
            }
        }

        // Validar que gestores devem ter hospital municipal
        if ($request->role === 'gestor' && $request->hospital_id) {
            $hospital = \App\Models\Hospital::find($request->hospital_id);
            if (!$hospital || $hospital->tipo !== 'municipal') {
            return response()->json([
                    'errors' => ['hospital_id' => ['Gestores devem estar associados a um hospital municipal']]
            ], 422);
        }
        }

        // Admins podem estar associados a hospitais municipais ou centrais
        // Removida a restrição que limitava apenas a hospitais centrais
        
        // Se for médico, validar que o hospital_id deve ser o mesmo do médico
        if ($request->role === 'medico' && $request->medico_id && $request->hospital_id) {
            $medico = \App\Models\Medico::find($request->medico_id);
            if ($medico && $medico->hospital_id && $medico->hospital_id != $request->hospital_id) {
                return response()->json([
                    'errors' => ['hospital_id' => ['O hospital do usuário deve ser o mesmo do médico vinculado']]
                ], 422);
            }
        }
        
        // Se for admin normal criando usuário médico, validar que o médico é do seu hospital
        if ($request->role === 'medico' && $request->medico_id && $user && method_exists($user, 'isAdminOnly') && $user->isAdminOnly() && $user->hospital_id) {
            $medico = \App\Models\Medico::find($request->medico_id);
            if (!$medico || $medico->hospital_id != $user->hospital_id) {
                return response()->json([
                    'errors' => ['medico_id' => ['Você só pode associar médicos do seu hospital']]
                ], 422);
            }
        }

        // Se for enfermeiro, validar que o hospital_id deve ser o mesmo do enfermeiro
        if ($request->role === 'enfermeiro' && $request->enfermeiro_id && $request->hospital_id) {
            $enfermeiro = \App\Models\Enfermeiro::find($request->enfermeiro_id);
            if ($enfermeiro && $enfermeiro->hospital_id && $enfermeiro->hospital_id != $request->hospital_id) {
                return response()->json([
                    'errors' => ['hospital_id' => ['O hospital do usuário deve ser o mesmo do enfermeiro vinculado']]
                ], 422);
            }
        }
        
        // Se for admin normal criando usuário enfermeiro, validar que o enfermeiro é do seu hospital
        if ($request->role === 'enfermeiro' && $request->enfermeiro_id && $user && method_exists($user, 'isAdminOnly') && $user->isAdminOnly() && $user->hospital_id) {
            $enfermeiro = \App\Models\Enfermeiro::find($request->enfermeiro_id);
            if (!$enfermeiro || $enfermeiro->hospital_id != $user->hospital_id) {
                return response()->json([
                    'errors' => ['enfermeiro_id' => ['Você só pode associar enfermeiros do seu hospital']]
                ], 422);
            }
        }

        // Admins podem estar associados a hospitais municipais ou centrais
        // Removida a restrição que limitava apenas a hospitais centrais
        
        // Validar que apenas admin_master pode criar admin_master
        if ($request->role === 'admin_master' && (!$user || !$user->isAdminMaster())) {
            return response()->json([
                'errors' => ['role' => ['Apenas o Administrador Master pode criar outros Administradores Master']]
            ], 403);
        }

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
            'role' => $request->role,
            'medico_id' => $request->medico_id,
            'enfermeiro_id' => $request->enfermeiro_id,
            'hospital_id' => $request->hospital_id,
        ]);

        return response()->json(['data' => $user->load(['medico', 'enfermeiro', 'hospital'])], 201);
    }

    public function show($id)
    {
        $user = User::with(['medico', 'hospital'])->findOrFail($id);
        return response()->json(['data' => $user]);
    }

    public function update(Request $request, $id)
    {
        try {
            $currentUser = auth()->user();
            $userToUpdate = User::findOrFail($id);
        
        // Apenas admin_master pode editar/adicionar admins e gestores
        if (in_array($request->role, ['admin', 'gestor']) && (!$currentUser || !$currentUser->isAdminMaster())) {
            return response()->json([
                'errors' => ['role' => ['Apenas o Administrador Master pode criar/editar administradores e gestores']]
            ], 403);
        }
        
        // Apenas admins normais podem editar médicos e atendentes (não admin_master)
        if (in_array($request->role, ['medico', 'atendente']) && (!$currentUser || $currentUser->isAdminMaster())) {
            return response()->json([
                'errors' => ['role' => ['Apenas administradores normais podem criar/editar médicos e atendentes']]
            ], 403);
        }
        
        // Não permitir que admin_master seja alterado por não-admin_master
        if ($userToUpdate->role === 'admin_master' && (!$currentUser || !$currentUser->isAdminMaster())) {
            return response()->json([
                'errors' => ['role' => ['Apenas o Administrador Master pode editar outros Administradores Master']]
            ], 403);
        }

        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255',
            'email' => 'required|email|unique:users,email,' . $id,
            'password' => 'nullable|string|min:6',
            'role' => 'required|in:admin_master,admin,gestor,atendente,medico,enfermeiro,contabilista',
            'medico_id' => 'nullable|exists:medicos,id',
            'enfermeiro_id' => 'nullable|exists:enfermeiros,id',
            'hospital_id' => 'nullable|exists:hospitais,id',
        ]);

        // Admin_master não precisa de hospital_id
        if ($request->role === 'admin_master') {
            $request->merge(['hospital_id' => null]);
        } else {
            // Validar que todos os outros usuários devem ter hospital_id
            if (!$request->hospital_id) {
            return response()->json([
                    'errors' => ['hospital_id' => ['Todos os usuários devem estar associados a um hospital']]
            ], 422);
        }
        }

        // Validar que gestores devem ter hospital municipal
        if ($request->role === 'gestor' && $request->hospital_id) {
            $hospital = \App\Models\Hospital::find($request->hospital_id);
            if (!$hospital || $hospital->tipo !== 'municipal') {
            return response()->json([
                    'errors' => ['hospital_id' => ['Gestores devem estar associados a um hospital municipal']]
            ], 422);
            }
        }

        // Admins podem estar associados a hospitais municipais ou centrais
        // Removida a restrição que limitava apenas a hospitais centrais
        
        // Se for médico, validar que o hospital_id deve ser o mesmo do médico
        if ($request->role === 'medico' && $request->medico_id && $request->hospital_id) {
            $medico = \App\Models\Medico::find($request->medico_id);
            if ($medico && $medico->hospital_id && $medico->hospital_id != $request->hospital_id) {
                return response()->json([
                    'errors' => ['hospital_id' => ['O hospital do usuário deve ser o mesmo do médico vinculado']]
                ], 422);
            }
        }
        
        // Se for admin normal editando usuário médico, validar que o médico é do seu hospital
        if ($request->role === 'medico' && $request->medico_id && $currentUser && method_exists($currentUser, 'isAdminOnly') && $currentUser->isAdminOnly() && $currentUser->hospital_id) {
            $medico = \App\Models\Medico::find($request->medico_id);
            if (!$medico || $medico->hospital_id != $currentUser->hospital_id) {
                return response()->json([
                    'errors' => ['medico_id' => ['Você só pode associar médicos do seu hospital']]
                ], 422);
            }
        }

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $data = [
            'name' => $request->name,
            'email' => $request->email,
            'role' => $request->role,
            'medico_id' => $request->medico_id,
            'enfermeiro_id' => $request->enfermeiro_id,
            'hospital_id' => $request->hospital_id,
        ];

        if ($request->filled('password')) {
            $data['password'] = Hash::make($request->password);
        }

            $userToUpdate->update($data);

            return response()->json(['data' => $userToUpdate->fresh()->load(['medico', 'enfermeiro', 'hospital'])]);
        } catch (\Exception $e) {
            Log::error('Erro ao atualizar usuário: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
                'user_id' => $id,
                'request' => $request->all()
            ]);
            return response()->json([
                'message' => 'Erro ao atualizar usuário',
                'error' => config('app.debug') ? $e->getMessage() : 'Erro interno do servidor'
            ], 500);
        }
    }

    public function destroy($id)
    {
        $currentUser = auth()->user();
        $user = User::findOrFail($id);
        
        // Não permitir deletar o próprio usuário
        if ($currentUser->id === $user->id) {
            return response()->json(['message' => 'Não é possível deletar seu próprio usuário'], 403);
        }
        
        // Apenas admin_master pode deletar admin_master
        if ($user->role === 'admin_master' && (!$currentUser || !$currentUser->isAdminMaster())) {
            return response()->json(['message' => 'Apenas o Administrador Master pode deletar outros Administradores Master'], 403);
        }
        
        // Apenas admin_master pode deletar admins e gestores
        if (in_array($user->role, ['admin', 'gestor']) && (!$currentUser || !$currentUser->isAdminMaster())) {
            return response()->json(['message' => 'Apenas o Administrador Master pode deletar administradores e gestores'], 403);
        }
        
        // Apenas admins normais podem deletar médicos e atendentes (não admin_master)
        if (in_array($user->role, ['medico', 'atendente']) && (!$currentUser || $currentUser->isAdminMaster())) {
            return response()->json(['message' => 'Apenas administradores normais podem deletar médicos e atendentes'], 403);
        }

        $user->delete();

        return response()->json(['message' => 'Usuário deletado com sucesso']);
    }
}


