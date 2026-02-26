<?php

namespace App\Traits;

use App\Models\AuditLog;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Request;

trait Auditable
{
    /**
     * Registra uma ação de auditoria
     *
     * @param string $event Tipo de evento (created, updated, deleted, viewed, etc.)
     * @param string $action Descrição da ação (ex: 'Consulta criada', 'Paciente atualizado')
     * @param mixed $auditable Entidade sendo auditada (opcional)
     * @param array|null $oldValues Valores antes da alteração (opcional)
     * @param array|null $newValues Valores após a alteração (opcional)
     * @param string $status Status da ação (success, error, warning)
     * @param string|null $description Descrição adicional
     * @param string|null $errorMessage Mensagem de erro se houver
     * @return AuditLog
     */
    public static function audit(
        string $event,
        string $action,
        $auditable = null,
        ?array $oldValues = null,
        ?array $newValues = null,
        string $status = 'success',
        ?string $description = null,
        ?string $errorMessage = null
    ): AuditLog {
        $user = Auth::user();
        $request = Request::instance();
        
        // Determinar hospital_id
        $hospitalId = null;
        if ($user && $user->hospital_id) {
            $hospitalId = $user->hospital_id;
        } elseif ($auditable && isset($auditable->hospital_id)) {
            $hospitalId = $auditable->hospital_id;
        } elseif ($auditable && method_exists($auditable, 'hospital')) {
            $hospitalId = $auditable->hospital?->id;
        }
        
        // Calcular mudanças
        $changes = null;
        if ($oldValues && $newValues) {
            $changes = [];
            foreach ($newValues as $key => $newValue) {
                $oldValue = $oldValues[$key] ?? null;
                if ($oldValue !== $newValue) {
                    $changes[$key] = [
                        'old' => $oldValue,
                        'new' => $newValue,
                    ];
                }
            }
        }
        
        // Sanitizar dados da requisição (remover senhas e tokens)
        $requestData = null;
        if ($request) {
            $requestData = $request->except(['password', 'password_confirmation', 'token', '_token']);
            // Limitar tamanho para evitar logs muito grandes
            $requestData = array_slice($requestData, 0, 50);
        }
        
        return AuditLog::create([
            'usuario_id' => $user?->id,
            'ip_address' => $request?->ip(),
            'user_agent' => $request?->userAgent(),
            'auditable_type' => $auditable ? get_class($auditable) : null,
            'auditable_id' => $auditable?->id,
            'event' => $event,
            'model' => $auditable ? class_basename($auditable) : class_basename(static::class),
            'action' => $action,
            'old_values' => $oldValues,
            'new_values' => $newValues,
            'changes' => $changes,
            'url' => $request?->fullUrl(),
            'method' => $request?->method(),
            'request_data' => $requestData,
            'hospital_id' => $hospitalId,
            'status' => $status,
            'description' => $description,
            'error_message' => $errorMessage,
        ]);
    }

    /**
     * Registra criação de uma entidade
     */
    public static function auditCreated($auditable, ?string $description = null): AuditLog
    {
        return static::audit(
            'created',
            static::getActionName('criado', $auditable),
            $auditable,
            null,
            $auditable->toArray(),
            'success',
            $description
        );
    }

    /**
     * Registra atualização de uma entidade
     */
    public static function auditUpdated($auditable, array $oldValues, array $newValues, ?string $description = null): AuditLog
    {
        return static::audit(
            'updated',
            static::getActionName('atualizado', $auditable),
            $auditable,
            $oldValues,
            $newValues,
            'success',
            $description
        );
    }

    /**
     * Registra exclusão de uma entidade
     */
    public static function auditDeleted($auditable, ?string $description = null): AuditLog
    {
        return static::audit(
            'deleted',
            static::getActionName('excluído', $auditable),
            $auditable,
            $auditable->toArray(),
            null,
            'success',
            $description
        );
    }

    /**
     * Registra visualização de uma entidade
     */
    public static function auditViewed($auditable, ?string $description = null): AuditLog
    {
        return static::audit(
            'viewed',
            static::getActionName('visualizado', $auditable),
            $auditable,
            null,
            null,
            'success',
            $description
        );
    }

    /**
     * Registra um erro
     */
    public static function auditError(string $action, string $errorMessage, $auditable = null, ?string $description = null): AuditLog
    {
        return static::audit(
            'error',
            $action,
            $auditable,
            null,
            null,
            'error',
            $description,
            $errorMessage
        );
    }

    /**
     * Obtém o nome da ação formatado
     */
    private static function getActionName(string $action, $auditable): string
    {
        $modelName = $auditable ? class_basename($auditable) : class_basename(static::class);
        
        // Traduzir nomes de modelos para português
        $translations = [
            'Consulta' => 'Consulta',
            'Paciente' => 'Paciente',
            'Medico' => 'Médico',
            'Atendimento' => 'Atendimento',
            'User' => 'Usuário',
            'Hospital' => 'Hospital',
            'Exame' => 'Exame',
            'SolicitacaoExameLaboratorio' => 'Solicitação de Exame',
            'MedicoHorario' => 'Horário do Médico',
        ];
        
        $modelNamePt = $translations[$modelName] ?? $modelName;
        
        return "$modelNamePt $action";
    }
}

