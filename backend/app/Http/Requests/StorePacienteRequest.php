<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StorePacienteRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $user = auth()->user();
        
        // Permitir criar paciente se o usuário estiver autenticado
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
            'nome' => 'required|string|max:255',
            'nif' => 'nullable|string|max:14|unique:pacientes,nif',
            'email' => 'nullable|email|max:255|unique:pacientes,email',
            'telefone' => 'nullable|string|max:20',
            'data_nascimento' => 'nullable|date|before:today',
            'estado' => 'nullable|string|max:2',
            'cidade' => 'nullable|string|max:255',
            'endereco' => 'nullable|string|max:255',
            'ativo' => 'nullable|boolean',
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
