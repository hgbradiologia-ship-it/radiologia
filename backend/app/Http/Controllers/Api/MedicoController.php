<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Medico;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class MedicoController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        try {
            // Usar eager loading para evitar N+1 queries
            $query = Medico::with([
                'hospital:id,nome,tipo',
                'hospitais:id,nome,tipo' // Médicos podem estar vinculados a múltiplos hospitais
            ]);

            // Busca geral
            if ($request->has('search')) {
                $search = $request->search;
                $query->where(function($q) use ($search) {
                    $q->where('nome', 'like', "%{$search}%")
                      ->orWhere('especialidade', 'like', "%{$search}%")
                      ->orWhere('crm', 'like', "%{$search}%");
                });
            }

            // Filtrar por especialidade E hospital (para seleção manual)
            // Se ambos estão presentes, aplicar ambos os filtros
            if ($request->has('especialidade') && $request->has('hospital_id')) {
                $hospitalId = $request->hospital_id;
                $query->where('especialidade', $request->especialidade)
                      ->where(function($q) use ($hospitalId) {
                          // Médico com hospital_id direto igual, OU vinculado via pivot
                          $q->where('hospital_id', $hospitalId)
                            ->orWhereHas('hospitais', function($subQuery) use ($hospitalId) {
                                $subQuery->where('hospitais.id', $hospitalId)
                                         ->where('medico_hospital.ativo', true);
                            });
                      });
            } else {
                // Aplicar filtros individuais se não estiverem juntos
                if ($request->has('especialidade')) {
                    $query->where('especialidade', $request->especialidade);
                }

                if ($request->has('hospital_id')) {
                    $hospitalId = $request->hospital_id;
                    $query->where(function($q) use ($hospitalId) {
                        // Médico com hospital_id direto igual, OU vinculado via pivot
                        $q->where('hospital_id', $hospitalId)
                          ->orWhereHas('hospitais', function($subQuery) use ($hospitalId) {
                              $subQuery->where('hospitais.id', $hospitalId)
                                       ->where('medico_hospital.ativo', true);
                          });
                    });
                }
            }

            $medicos = $query->orderBy('nome')->get();
            
            Log::info('Médicos buscados', [
                'especialidade' => $request->get('especialidade'),
                'hospital_id' => $request->get('hospital_id'),
                'total' => $medicos->count()
            ]);
            
            return $this->successResponse($medicos, 'Médicos recuperados com sucesso');
        } catch (\Exception $e) {
            Log::error('Erro ao buscar médicos', [
                'error' => $e->getMessage(),
                'request' => $request->all(),
            ]);
            return $this->serverErrorResponse('Erro ao buscar médicos', $e);
        }
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        //
    }

    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        //
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        //
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(string $id)
    {
        //
    }
}
