# Como Apagar Todos os Hospitais Exceto HOSPITAL GERAL DO MOXICO

## ⚠️ ATENÇÃO

Esta ação irá apagar **TODOS** os hospitais e dados relacionados, **EXCETO** o "HOSPITAL GERAL DO MOXICO" e **NÃO pode ser desfeita**!

## O Que Será Deletado

### Hospitais
- ✅ Todos os hospitais exceto "HOSPITAL GERAL DO MOXICO"

### Dados Relacionados que Serão DELETADOS (cascade):
- ✅ Campanhas
- ✅ Relacionamentos hospital-especialidade
- ✅ Relacionamentos médico-hospital
- ✅ Horários de médicos
- ✅ Atendimentos
- ✅ Triagens
- ✅ Solicitações de exames laboratoriais
- ✅ Enfermeiros
- ✅ Vagas extras
- ✅ Configurações do sistema
- ✅ Configurações PDF
- ✅ Intervalos de idade/pagamento
- ✅ Compartilhamentos de campanhas

### Dados Relacionados que Serão ATUALIZADOS (set null):
- ⚠️ Usuários: serão atualizados para o hospital preservado (exceto admin_master)
- ⚠️ Médicos: `hospital_id` será definido como `null`
- ⚠️ Consultas: `hospital_id` e `hospital_destino_id` serão definidos como `null`
- ⚠️ Logs de auditoria: `hospital_id` será definido como `null`
- ⚠️ Chamadas: `hospital_id` será definido como `null`

## Como Executar

### Opção 1: Via Comando Artisan (Recomendado)

```bash
cd backend
php artisan hospitais:apagar-exceto-moxico
```

O comando irá:
1. Buscar o hospital "HOSPITAL GERAL DO MOXICO" (ou variações do nome)
2. Mostrar quantos hospitais serão deletados
3. Mostrar quantos registros relacionados serão afetados
4. Pedir confirmação digitando "SIM"

Para confirmar automaticamente (sem pedir confirmação):
```bash
php artisan hospitais:apagar-exceto-moxico --confirmar
```

### Opção 2: Via Docker

Se estiver usando Docker:

```bash
docker-compose exec backend php artisan hospitais:apagar-exceto-moxico
```

Ou com confirmação automática:
```bash
docker-compose exec backend php artisan hospitais:apagar-exceto-moxico --confirmar
```

## Verificar Antes de Apagar

Para ver quantos hospitais existem:

```bash
cd backend
php artisan tinker
```

```php
// Ver todos os hospitais
App\Models\Hospital::all(['id', 'nome']);

// Contar hospitais
App\Models\Hospital::count();

// Verificar se o hospital MOXICO existe
App\Models\Hospital::where('nome', 'LIKE', '%MOXICO%')->get(['id', 'nome']);
```

## Logs

A operação será registrada nos logs do Laravel em `storage/logs/laravel.log`.

## Segurança

- ✅ O comando usa transações do banco de dados (rollback em caso de erro)
- ✅ Mostra resumo dos dados que serão afetados antes de executar
- ✅ Requer confirmação explícita (exceto com flag `--confirmar`)
- ✅ Preserva o hospital "HOSPITAL GERAL DO MOXICO" mesmo se o nome tiver variações

## Exemplo de Saída

```
🏥 Hospital a ser preservado: ID 1 - HOSPITAL GERAL DO MOXICO

⚠️  ATENÇÃO: Esta operação irá deletar 5 hospital(is) e TODOS os dados relacionados!
⚠️  Esta ação NÃO pode ser desfeita!

📊 Dados relacionados que serão afetados:
  - campanhas: 10 registro(s)
  - medicos: 25 registro(s)
  - consultas: 150 registro(s)
  ...

Digite "SIM" para confirmar (ou qualquer outra coisa para cancelar): SIM

🗑️  Iniciando exclusão...

  ✓ campanhas: 10 registro(s) deletado(s)
  ✓ medicos: 25 registro(s) atualizado(s)
  ...

Deletando 5 hospital(is)...
✅ 5 hospital(is) deletado(s) com sucesso!
✅ Hospital preservado: HOSPITAL GERAL DO MOXICO (ID: 1)
```
