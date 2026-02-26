<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreConsultaRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $user = auth()->user();
        
        // Permitir criar consulta se o usuário estiver autenticado
        return $user !== null;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'paciente_id' => 'required|integer|exists:pacientes,id',
            'medico_id' => 'nullable|integer|exists:medicos,id',
            'hospital_id' => 'nullable|integer|exists:hospitais,id',
            'hospital_destino_id' => 'nullable|integer|exists:hospitais,id',
            'sala_id' => 'nullable|integer|exists:salas_consultas,id',
            'data_consulta' => 'required|date|after_or_equal:today',
            'hora_consulta' => 'nullable|date_format:H:i',
            'tipo_consulta' => 'required|string|max:255',
            'especialidade' => 'nullable|string|max:255',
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
            'paciente_id.required' => 'O campo paciente é obrigatório.',
            'paciente_id.exists' => 'O paciente selecionado não existe.',
            'medico_id.exists' => 'O médico selecionado não existe.',
            'hospital_id.exists' => 'O hospital selecionado não existe.',
            'hospital_destino_id.exists' => 'O hospital de destino selecionado não existe.',
            'sala_id.exists' => 'A sala selecionada não existe.',
            'data_consulta.required' => 'A data da consulta é obrigatória.',
            'data_consulta.date' => 'A data da consulta deve ser uma data válida.',
            'data_consulta.after_or_equal' => 'A data da consulta não pode ser anterior à data atual.',
            'tipo_consulta.required' => 'O tipo de consulta é obrigatório.',
        ];
    }
}
