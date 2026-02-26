<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePacienteRequest extends FormRequest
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

        // Apenas admin_master pode atualizar dados básicos de pacientes
        // Mas qualquer usuário autenticado pode atualizar campos históricos médicos
        // A verificação de permissão será feita no controller
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $pacienteId = $this->route('id') ?? $this->route('paciente');
        
        return [
            'nome' => 'sometimes|required|string|max:255',
            'nif' => [
                'sometimes',
                'nullable',
                'string',
                'max:14',
                Rule::unique('pacientes', 'nif')->ignore($pacienteId),
            ],
            'email' => [
                'nullable',
                'email',
                'max:255',
                Rule::unique('pacientes', 'email')->ignore($pacienteId),
            ],
            'telefone' => 'nullable|string|max:20',
            'data_nascimento' => 'nullable|date|before:today',
            'estado' => 'nullable|string|max:2',
            'cidade' => 'nullable|string|max:255',
            'endereco' => 'nullable|string|max:255',
            'ativo' => 'nullable|boolean',
            // Campos históricos médicos (validação opcional, texto livre)
            'historia_patologica_pregressa' => 'nullable|string',
            'historia_familiar' => 'nullable|string',
            'historia_social' => 'nullable|string',
            'alergias' => 'nullable|string',
            'medicacoes_uso_continuo' => 'nullable|string',
            'cirurgias_anteriores' => 'nullable|string',
            'doencas_cronicas' => 'nullable|string',
            'menarca' => 'nullable|string|max:50',
            'gestacoes' => 'nullable|string|max:50',
            'partos' => 'nullable|string|max:50',
            'abortos' => 'nullable|string|max:50',
            'historia_gestacional' => 'nullable|string',
            'fatores_risco_cardiovascular' => 'nullable|string',
            'exposicao_solar' => 'nullable|string',
            'historia_psiquiatrica' => 'nullable|string',
            'uso_substancias' => 'nullable|string',
            'historia_tabagismo' => 'nullable|string',
            'exposicao_ocupacional' => 'nullable|string',
            'historia_alimentar' => 'nullable|string',
            'historia_renal' => 'nullable|string',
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
            'nome.required' => 'O nome do paciente é obrigatório.',
            'nome.max' => 'O nome do paciente não pode ter mais de 255 caracteres.',
            'nif.max' => 'O NIF não pode ter mais de 14 caracteres.',
            'nif.unique' => 'Este NIF já está cadastrado no sistema.',
            'email.email' => 'O e-mail deve ser um endereço válido.',
            'email.unique' => 'Este e-mail já está cadastrado no sistema.',
            'data_nascimento.date' => 'A data de nascimento deve ser uma data válida.',
            'data_nascimento.before' => 'A data de nascimento não pode ser no futuro.',
        ];
    }
}
