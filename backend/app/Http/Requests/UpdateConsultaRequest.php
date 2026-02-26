<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateConsultaRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $user = auth()->user();
        
        if (!$user) {
            return false;
        }

        // Permitir atualizar consulta se o usuário estiver autenticado
        // Verificações adicionais de autorização podem ser feitas no controller
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'paciente_id' => 'sometimes|required|integer|exists:pacientes,id',
            'medico_id' => 'nullable|integer|exists:medicos,id',
            'hospital_id' => 'nullable|integer|exists:hospitais,id',
            'hospital_destino_id' => 'nullable|integer|exists:hospitais,id',
            'sala_id' => 'nullable|integer|exists:salas_consultas,id',
            'data_consulta' => 'sometimes|required|date',
            'hora_consulta' => 'nullable|date_format:H:i',
            'tipo_consulta' => 'sometimes|required|string|max:255',
            'especialidade' => 'nullable|string|max:255',
            'status' => 'sometimes|required|in:agendada,confirmada,realizada,cancelada',
            'observacoes' => 'nullable|string|max:1000',
            'consulta_online' => 'nullable|boolean',
            'agendada_online' => 'nullable|boolean',
        ];
    }

    /**
     * Get custom messages for validator errors.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'paciente_id.exists' => 'O paciente selecionado não existe.',
            'medico_id.exists' => 'O médico selecionado não existe.',
            'hospital_id.exists' => 'O hospital selecionado não existe.',
            'hospital_destino_id.exists' => 'O hospital de destino selecionado não existe.',
            'sala_id.exists' => 'A sala selecionada não existe.',
            'data_consulta.date' => 'A data da consulta deve ser uma data válida.',
            'status.in' => 'O status deve ser: agendada, confirmada, realizada ou cancelada.',
        ];
    }
}
