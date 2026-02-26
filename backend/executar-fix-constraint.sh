#!/bin/bash

# Script para executar a migration que corrige a constraint única
# Execute: bash executar-fix-constraint.sh

echo "Executando migration para corrigir constraint única..."
cd "$(dirname "$0")"
php artisan migrate

echo ""
echo "Verificando se a constraint foi criada corretamente..."
php artisan tinker --execute="
\$indexes = DB::select(\"
    SELECT INDEX_NAME, GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) as columns
    FROM information_schema.STATISTICS 
    WHERE TABLE_SCHEMA = DATABASE() 
    AND TABLE_NAME = 'medico_horarios' 
    AND NON_UNIQUE = 0
    AND INDEX_NAME != 'PRIMARY'
    GROUP BY INDEX_NAME
\");
foreach(\$indexes as \$idx) {
    echo 'Índice: ' . \$idx->INDEX_NAME . ' - Colunas: ' . \$idx->columns . PHP_EOL;
}
"

echo ""
echo "Migration executada! Teste agora configurando a agenda em diferentes hospitais."

