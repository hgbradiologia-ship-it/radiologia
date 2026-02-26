<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Hospital;
use Illuminate\Http\Request;

class HospitalController extends Controller
{
    public function index(Request $request)
    {
        $user = auth()->user();
        if (!$user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $query = Hospital::where('ativo', true)->orderBy('nome');

        if (!$user->isAdminMaster() && $user->hospital_id) {
            $query->where('id', $user->hospital_id);
        }

        $hospitais = $query->get(['id', 'nome', 'tipo']);
        return response()->json(['data' => $hospitais]);
    }
}
