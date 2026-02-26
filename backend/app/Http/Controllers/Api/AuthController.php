<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        $request->validate([
            'email' => 'required|email',
            'password' => 'required',
        ]);

        $user = User::with('hospital')->where('email', $request->email)->first();

        if (!$user || !Hash::check($request->password, $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['As credenciais fornecidas estão incorretas.'],
            ]);
        }

        $token = $user->createToken('auth-token')->plainTextToken;

        $userData = [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'hospital_id' => $user->hospital_id,
        ];

        if ($user->relationLoaded('hospital') && $user->hospital) {
            $userData['hospital'] = [
                'id' => $user->hospital->id,
                'nome' => $user->hospital->nome ?? '',
            ];
        }

        return response()->json([
            'success' => true,
            'token' => $token,
            'user' => $userData,
        ]);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();
        return response()->json(['success' => true, 'message' => 'Logout realizado com sucesso']);
    }

    public function me(Request $request)
    {
        $user = $request->user()->load('hospital');
        $userData = [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'hospital_id' => $user->hospital_id,
        ];
        if ($user->hospital) {
            $userData['hospital'] = [
                'id' => $user->hospital->id,
                'nome' => $user->hospital->nome ?? '',
            ];
        }
        return response()->json(['success' => true, 'user' => $userData]);
    }
}
