# Sistema Raio-X (Radiologia)

Sistema de gestão de imagens DICOM (raio-X) integrado com Orthanc.

## Requisitos

- Docker e Docker Compose
- (Opcional) Composer e PHP 8.2+ para desenvolvimento local

## Iniciar com Docker

```bash
# Na raiz do projeto (Radiologia/)

# Copiar .env se não existir
cp backend/.env.example backend/.env 2>/dev/null || true

# Subir todos os serviços
docker compose up -d --build

# Aguardar o MySQL estar pronto (~30s) e executar as migrações
docker compose exec backend php artisan migrate

# Criar usuário inicial (admin@raio-x.local / password)
docker compose exec backend php artisan db:seed --class=RaioXSeeder
```

> **Nota:** Na primeira execução, o backend instala as dependências do Composer automaticamente. O frontend faz o build durante `docker compose build`.

## Acesso

- **Sistema:** http://localhost
- **Orthanc Explorer:** http://localhost/orthanc ou http://localhost:8042 (user: orthanc / orthanc)
- **DICOM C-STORE:** localhost:4242 (para equipamentos enviarem imagens)

## Credenciais iniciais

| Utilizador | Email | Senha |
|------------|-------|------|
| Admin Master | admin@raio-x.local | password |
| Admin Hospital | admin.hospital@raio-x.local | password |

## Estrutura

```
Radiologia/
├── backend/      # Laravel API (Raio-X, Auth, Usuários)
├── frontend/     # Next.js (login, gestão raio-X, usuários)
├── nginx/        # Proxy reverso
└── docker-compose.yml
```

## Serviços Docker

| Serviço | Porta | Descrição |
|---------|-------|-----------|
| nginx | 80 | Frontend + API |
| mysql | 3307 | Base de dados |
| orthanc | 8042, 4242 | Servidor DICOM |
| backend | 8000 (interno) | Laravel API |
| frontend | 80 (interno) | Next.js estático |

---

## Variáveis de ambiente

Crie `backend/.env` a partir de `backend/.env.example` e ajuste conforme necessário.

Para acesso por IP na rede local (ex.: 192.168.1.50):

```bash
# .env ou docker-compose
APP_URL=http://192.168.1.50
NEXT_PUBLIC_API_URL=http://192.168.1.50/api
SANCTUM_STATEFUL_DOMAINS=localhost,127.0.0.1,192.168.1.50
```

## Fluxo Raio-X

1. Equipamento DICOM envia imagens para Orthanc (porta 4242)
2. Orthanc armazena e pode chamar webhook em `POST /api/raio-x/webhook`
3. O sistema lista imagens em Gestão → Raio-X
4. Utilizadores podem visualizar, processar e associar a pacientes

## MWL (Modality Worklist)

O equipamento DICOM (raio-X) pode consultar a worklist para pré-preencher dados do paciente antes de capturar imagens.

1. Adicione entradas em **Gestão → Worklist (MWL)**
2. Configure o equipamento para consultar o servidor MWL: **IP:porta 104** (AE Title: `MWL_SCP`)
3. Apenas entradas com status **Agendado** são devolvidas ao equipamento

**Variáveis:** `MWL_TOKEN` no `.env` (deve coincidir entre backend e serviço mwl-scp)
# radiologia
# radiologia
