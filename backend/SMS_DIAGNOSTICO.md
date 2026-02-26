# Guia de Diagnóstico de SMS

## Problema: Não está recebendo SMS

### 1. Verificar Configuração no .env

Verifique se as seguintes variáveis estão configuradas no arquivo `.env`:

```env
SMS_ENABLED=true
SMS_PROVIDER=telcosms
SMS_API_KEY=sua_chave_api_aqui
```

**Importante:** Após alterar o `.env`, execute:
```bash
php artisan config:clear
php artisan cache:clear
```

### 2. Verificar Logs

Os logs de SMS são salvos em:
- **Banco de dados:** Tabela `sms_logs`
- **Arquivo:** `storage/logs/laravel.log`

Para ver os últimos logs de SMS:
```bash
tail -f storage/logs/laravel.log | grep -i sms
```

### 3. Comandos de Diagnóstico

#### Diagnóstico Completo
```bash
php artisan sms:diagnose
```

Este comando verifica:
- ✅ Se SMS está habilitado
- ✅ Se API Key está configurada
- ✅ Logs recentes de SMS
- ✅ Estatísticas dos últimos 7 dias
- ✅ Conectividade com a API

#### Teste de Envio
```bash
php artisan sms:test 923456789 "Mensagem de teste"
```

Substitua `923456789` pelo número de telefone (formato angolano, sem +244).

### 4. Problemas Comuns

#### SMS está desabilitado
**Sintoma:** Nenhum SMS é enviado
**Solução:** Configure `SMS_ENABLED=true` no `.env`

#### API Key não configurada
**Sintoma:** Erro "API Key não configurada"
**Solução:** Configure `SMS_API_KEY` no `.env` com sua chave do TelcoSMS

#### Erro de conexão
**Sintoma:** "Erro de conexão com TelcoSMS"
**Solução:** 
- Verifique sua conexão com a internet
- Verifique se a URL da API está correta: `https://www.telcosms.co.ao`
- Verifique se há firewall bloqueando a conexão

#### Número de telefone inválido
**Sintoma:** "Número de telefone inválido"
**Solução:** 
- Formato esperado: `923456789` (sem +244, sem espaços)
- O sistema automaticamente adiciona o código do país (+244)

#### SMS enviado mas não recebido
**Possíveis causas:**
1. Número de telefone incorreto no cadastro do paciente
2. Problema com a operadora de telefone
3. SMS bloqueado pelo provedor
4. Créditos insuficientes na conta TelcoSMS

### 5. Verificar no Banco de Dados

Para ver os últimos SMS enviados:
```sql
SELECT * FROM sms_logs 
ORDER BY created_at DESC 
LIMIT 20;
```

Para ver estatísticas:
```sql
SELECT 
    DATE(created_at) as data,
    COUNT(*) as total,
    SUM(CASE WHEN success = 1 THEN 1 ELSE 0 END) as sucesso,
    SUM(CASE WHEN success = 0 THEN 1 ELSE 0 END) as falhas
FROM sms_logs
WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
GROUP BY DATE(created_at)
ORDER BY data DESC;
```

### 6. Verificar Telefone do Paciente

Certifique-se de que o paciente tem telefone cadastrado:
```sql
SELECT id, nome, nif, telefone 
FROM pacientes 
WHERE telefone IS NULL OR telefone = '';
```

### 7. Contatar Suporte TelcoSMS

Se todos os passos acima estiverem corretos e ainda não receber SMS:
1. Verifique sua conta no portal TelcoSMS
2. Verifique se há créditos disponíveis
3. Verifique se a API Key está ativa
4. Contate o suporte do TelcoSMS

### 8. Logs Detalhados

Para ativar logs mais detalhados, adicione no `.env`:
```env
LOG_LEVEL=debug
```

Isso mostrará mais informações sobre o processo de envio de SMS.

