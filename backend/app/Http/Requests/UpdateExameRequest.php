<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateExameRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $user = auth()->user();
        
        // Permitir atualizar exame se o usuário estiver autenticado e for admin
        return $user !== null && ($user->isAdminMaster() || $user->isAdminOnly());
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $exameId = $this->route('id') ?? $this->route('exame');
        
        return [
            'codigo' => [
                'sometimes',
                'required',
                'string',
                'max:255',
                Rule::unique('exames', 'codigo')->ignore($exameId),
            ],
            'nome' => 'sometimes|required|string|max:255',
            'descricao' => 'nullable|string',
            'tipo' => 'sometimes|required|in:laboratorio,imagem,clinico,outro',
            'valor' => 'nullable|numeric|min:0',
            'prazo_resultado' => 'nullable|integer|min:0',
            'preparo' => 'nullable|string',
            'requer_jejum' => 'nullable|boolean',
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
            'codigo.required' => 'O código do exame é obrigatório.',
            'codigo.unique' => 'Este código de exame já está em uso.',
            'codigo.max' => 'O código não pode ter mais de 255 caracteres.',
            'nome.required' => 'O nome do exame é obrigatório.',
            'nome.max' => 'O nome do exame não pode ter mais de 255 caracteres.',
            'tipo.required' => 'O tipo do exame é obrigatório.',
            'tipo.in' => 'O tipo deve ser: laboratorio, imagem, clinico ou outro.',
            'valor.numeric' => 'O valor deve ser um número.',
            'valor.min' => 'O valor não pode ser negativo.',
            'prazo_resultado.integer' => 'O prazo do resultado deve ser um número inteiro.',
            'prazo_resultado.min' => 'O prazo do resultado não pode ser negativo.',
        ];
    }
}
