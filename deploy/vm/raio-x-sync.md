# Sync Raio-X: Local → Central

Documentação do envio de exames Raio-X do ambiente **local** (hospital / on-premise) para o **servidor central** (internet).

---

## Visão geral

- **Central (internet):** recebe DICOM e metadados via `POST /api/raio-x/receber-sync`, armazena no Orthanc e regista em `raio_x_imagens`.
- **Local:** o comando `php artisan raio-x:sync-to-central` envia, a cada execução, os exames ainda não sincronizados (ficheiro DICOM + metadados).

O agendamento no Laravel está configurado para correr o sync **a cada 1 minuto** (no ambiente local).

---

## Configuração no servidor central

No `.env` do backend (ex.: `/opt/radiologia/backend/.env`):

```env
RAIOX_SYNC_TOKEN=um-token-secreto-forte
```

- Este token é validado no endpoint `POST /api/raio-x/receber-sync` (header `X-Sync-Token` ou `Authorization: Bearer <token>`).
- Gere um token seguro, por exemplo: `openssl rand -base64 32`

---

## Configuração no ambiente local

No `.env` do backend do servidor local:

```env
CENTRAL_RAIOX_URL=https://radiologia.ao/api
CENTRAL_SYNC_TOKEN=o-mesmo-valor-do-RAIOX_SYNC_TOKEN-do-central
```

- `CENTRAL_RAIOX_URL` deve ser a URL base da API do central (sem barra final).
- `CENTRAL_SYNC_TOKEN` tem de ser **igual** ao `RAIOX_SYNC_TOKEN` definido no central.

---

## Execução no local

**Manual:**

```bash
php artisan raio-x:sync-to-central
```

**Com opções:**

```bash
# Limitar a 50 exames por execução
php artisan raio-x:sync-to-central --limit=50

# Apenas listar o que seria enviado (não envia)
php artisan raio-x:sync-to-central --dry-run
```

**Automático (Laravel Schedule):** o comando está agendado para correr **a cada 1 minuto**. No local é necessário ter o scheduler a correr, por exemplo:

- `php artisan schedule:work` (processo contínuo), ou  
- Cron: `* * * * * cd /caminho/do/projeto && php artisan schedule:run >> /dev/null 2>&1`

---

## Ficheiros de referência

- **Token e variáveis:** as configurações podem estar num ficheiro local `deploy/vm/raio-x-sync.env` (este ficheiro está em `.gitignore` e **não** deve ser commitado).
- **Exemplo de variáveis:** ver `backend/.env.example` (secção “Sync local → central”).

---

## Fluxo técnico

1. Local: para cada exame com `synced_to_central_at` nulo, obtém o ficheiro DICOM do Orthanc local.
2. Local: envia `POST` para `{CENTRAL_RAIOX_URL}/raio-x/receber-sync` com:
   - Header `X-Sync-Token`: token
   - Multipart: ficheiro `dicom`, campo `source_instance_id` (ID da instância no Orthanc local), e opcionalmente `hospital_id`, `paciente_id`, `processado`.
3. Central: valida o token, evita duplicados por `source_instance_id`, envia o DICOM para o Orthanc central, cria o registo em `raio_x_imagens` com `metadata->sync_source_instance_id` para idempotência.
4. Local: em caso de sucesso (201 ou 200), preenche `synced_to_central_at` no exame.

---

## Migração

A coluna `synced_to_central_at` (nullable timestamp) em `raio_x_imagens` foi adicionada pela migration:

`2026_02_12_100000_add_synced_to_central_at_to_raio_x_imagens_table.php`

Correr no central e no local: `php artisan migrate --force`.
