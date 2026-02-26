# Como Apagar Todas as Consultas

## ⚠️ ATENÇÃO

Esta ação irá apagar **TODAS** as consultas do banco de dados e **NÃO pode ser desfeita**!

## Opção 1: Via Comando Artisan (Recomendado)

```bash
cd backend
php artisan consultas:apagar-todas
```

Para confirmar automaticamente (sem pedir confirmação):
```bash
php artisan consultas:apagar-todas --confirmar
```

## Opção 2: Via Script PHP

```bash
cd backend
php apagar-consultas.php
```

Você precisará digitar `SIM` para confirmar.

## Opção 3: Via Tinker (Laravel REPL)

```bash
cd backend
php artisan tinker
```

Depois execute:
```php
App\Models\Consulta::query()->delete();
```

## O Que Será Apagado

- ✅ Todas as consultas da tabela `consultas`
- ✅ Todas as triagens relacionadas
- ✅ Todos os vínculos com campanhas
- ⚠️ Solicitações de exames serão desvinculadas (consulta_id = null)

## O Que NÃO Será Apagado

- ✅ Pacientes (permanecem intactos)
- ✅ Médicos (permanecem intactos)
- ✅ Hospitais (permanecem intactos)
- ✅ Solicitações de exames (apenas desvinculadas)

## Verificar Antes de Apagar

Para ver quantas consultas existem:
```bash
php artisan tinker
```

```php
App\Models\Consulta::count();
```

## Logs

A operação será registrada nos logs do Laravel em `storage/logs/laravel.log`.
