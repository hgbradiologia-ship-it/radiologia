<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Hospital;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;

class UserController extends Controller
{
    public function index(Request $request)
    {
        $currentUser = auth()->user();
        if (!$currentUser) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        if (!$currentUser->isAdminMaster() && $currentUser->role !== 'admin') {
            return response()->json(['message' => 'Sem permissão.'], 403);
        }

        $query = User::query()->with('hospital');

        if ($request->has('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if ($request->has('role')) {
            $query->where('role', $request->role);
        }

        if (!$currentUser->isAdminMaster() && $currentUser->hospital_id) {
            $query->where('hospital_id', $currentUser->hospital_id);
        }

        $users = $query->orderBy('name')->get();

        $usersData = $users->map(function ($u) {
            return [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'role' => $u->role,
                'hospital_id' => $u->hospital_id,
                'hospital' => $u->hospital ? [
                    'id' => $u->hospital->id,
                    'nome' => $u->hospital->nome ?? '',
                ] : null,
                'created_at' => $u->created_at?->toDateTimeString(),
            ];
        });

        return response()->json(['data' => $usersData]);
    }

    public function store(Request $request)
    {
        $currentUser = auth()->user();
        if (!$currentUser || (!$currentUser->isAdminMaster() && $currentUser->role !== 'admin')) {
            return response()->json(['message' => 'Sem permissão.'], 403);
        }

        $rules = [
            'name' => 'required|string|max:255',
            'email' => 'required|email|unique:users,email',
            'password' => 'required|string|min:6',
            'role' => 'required|in:admin_master,admin',
            'hospital_id' => 'nullable|exists:hospitais,id',
        ];

        if ($request->role === 'admin_master') {
            if (!$currentUser->isAdminMaster()) {
                return response()->json(['message' => 'Apenas admin_master pode criar outros admin_master.'], 403);
            }
            $request->merge(['hospital_id' => null]);
        } else {
            if (!$request->hospital_id) {
                return response()->json(['errors' => ['hospital_id' => ['O hospital é obrigatório para administradores.']]], 422);
            }
            if (!$currentUser->isAdminMaster() && $request->hospital_id != $currentUser->hospital_id) {
                return response()->json(['message' => 'Só pode criar usuários do seu hospital.'], 403);
            }
        }

        $validator = Validator::make($request->all(), $rules);
        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
            'role' => $request->role,
            'hospital_id' => $request->hospital_id,
        ]);

        return response()->json([
            'data' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
                'hospital_id' => $user->hospital_id,
                'hospital' => $user->hospital ? ['id' => $user->hospital->id, 'nome' => $user->hospital->nome] : null,
            ],
        ], 201);
    }

    public function update(Request $request, $id)
    {
        $currentUser = auth()->user();
        if (!$currentUser || (!$currentUser->isAdminMaster() && $currentUser->role !== 'admin')) {
            return response()->json(['message' => 'Sem permissão.'], 403);
        }

        $userToUpdate = User::findOrFail($id);

        if ($userToUpdate->role === 'admin_master' && !$currentUser->isAdminMaster()) {
            return response()->json(['message' => 'Só admin_master pode editar admin_master.'], 403);
        }

        $rules = [
            'name' => 'required|string|max:255',
            'email' => 'required|email|unique:users,email,' . $id,
            'password' => 'nullable|string|min:6',
            'role' => 'required|in:admin_master,admin',
            'hospital_id' => 'nullable|exists:hospitais,id',
        ];

        if ($request->role === 'admin_master') {
            if (!$currentUser->isAdminMaster()) {
                return response()->json(['message' => 'Apenas admin_master pode alterar para admin_master.'], 403);
            }
            $request->merge(['hospital_id' => null]);
        } else {
            if (!$request->hospital_id) {
                return response()->json(['errors' => ['hospital_id' => ['O hospital é obrigatório para administradores.']]], 422);
            }
            if (!$currentUser->isAdminMaster() && $request->hospital_id != $currentUser->hospital_id) {
                return response()->json(['message' => 'Só pode editar usuários do seu hospital.'], 403);
            }
        }

        $validator = Validator::make($request->all(), $rules);
        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $data = [
            'name' => $request->name,
            'email' => $request->email,
            'role' => $request->role,
            'hospital_id' => $request->hospital_id,
        ];
        if ($request->filled('password')) {
            $data['password'] = Hash::make($request->password);
        }

        $userToUpdate->update($data);

        return response()->json([
            'data' => [
                'id' => $userToUpdate->id,
                'name' => $userToUpdate->name,
                'email' => $userToUpdate->email,
                'role' => $userToUpdate->role,
                'hospital_id' => $userToUpdate->hospital_id,
                'hospital' => $userToUpdate->hospital ? ['id' => $userToUpdate->hospital->id, 'nome' => $userToUpdate->hospital->nome] : null,
            ],
        ]);
    }

    public function destroy($id)
    {
        $currentUser = auth()->user();
        if (!$currentUser || (!$currentUser->isAdminMaster() && $currentUser->role !== 'admin')) {
            return response()->json(['message' => 'Sem permissão.'], 403);
        }

        $user = User::findOrFail($id);

        if ($currentUser->id === $user->id) {
            return response()->json(['message' => 'Não pode deletar seu próprio usuário.'], 403);
        }

        if ($user->role === 'admin_master' && !$currentUser->isAdminMaster()) {
            return response()->json(['message' => 'Só admin_master pode deletar admin_master.'], 403);
        }

        if (!$currentUser->isAdminMaster() && $user->hospital_id != $currentUser->hospital_id) {
            return response()->json(['message' => 'Só pode deletar usuários do seu hospital.'], 403);
        }

        $user->delete();
        return response()->json(['message' => 'Usuário removido com sucesso.']);
    }
}
