#!/usr/bin/env bash
# Deploy do servidor SSH para local: faz pull (rsync) do código do servidor para a pasta do projeto local.
# Uso: ./deploy/pull-from-ssh.sh
# Requer: definir SSH_HOST e opcionalmente REMOTE_PATH em deploy/ssh-host.env

set -e
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PROJECT_ROOT"

if [[ -f "$SCRIPT_DIR/ssh-host.env" ]]; then
  set -a
  source "$SCRIPT_DIR/ssh-host.env"
  set +a
fi

if [[ -z "${SSH_HOST:-}" ]]; then
  echo "Erro: defina SSH_HOST em deploy/ssh-host.env (copie de deploy/ssh-host.env.example)."
  exit 1
fi

REMOTE_PATH="${REMOTE_PATH:-/var/www/radiologia}"
# Expandir ~ na chave SSH
[[ -n "${SSH_KEY:-}" && "${SSH_KEY}" == ~* ]] && SSH_KEY="${SSH_KEY/#\~/$HOME}"
# Opção -e para rsync: porta e chave SSH
RSYNC_SSH=()
SSH_OPTS=()
[[ -n "${SSH_PORT:-}" ]] && SSH_OPTS+=(-p "${SSH_PORT}")
[[ -n "${SSH_KEY:-}" ]] && SSH_OPTS+=(-i "${SSH_KEY}")
if [[ ${#SSH_OPTS[@]} -gt 0 ]]; then
  RSYNC_SSH=(-e "ssh ${SSH_OPTS[*]}")
fi
echo "A sincronizar de ${SSH_HOST}:${REMOTE_PATH}/ para $(pwd)/"
echo ""

# Excluir pastas pesadas e desnecessárias no pull
RSYNC_EXCLUDE=(
  --exclude='backend/vendor'
  --exclude='backend/node_modules'
  --exclude='backend/storage/logs/*'
  --exclude='backend/storage/framework/cache/*'
  --exclude='backend/storage/framework/sessions/*'
  --exclude='backend/storage/framework/views/*'
  --exclude='backend/.env'
  --exclude='frontend/node_modules'
  --exclude='frontend/.next'
  --exclude='frontend/out'
  --exclude='.git'
)

# Pull backend
echo ">>> backend/"
rsync -avz "${RSYNC_SSH[@]}" --delete "${RSYNC_EXCLUDE[@]}" "${SSH_HOST}:${REMOTE_PATH}/backend/" "./backend/"

# Pull frontend
echo ">>> frontend/"
rsync -avz "${RSYNC_SSH[@]}" --delete "${RSYNC_EXCLUDE[@]}" "${SSH_HOST}:${REMOTE_PATH}/frontend/" "./frontend/"

# Pull nginx, deploy, docker-compose (não sobrescrever ssh-host.env local)
echo ">>> nginx/, deploy/, docker-compose.yml"
rsync -avz "${RSYNC_SSH[@]}" "${SSH_HOST}:${REMOTE_PATH}/nginx/" "./nginx/" 2>/dev/null || true
rsync -avz "${RSYNC_SSH[@]}" --exclude='ssh-host.env' "${SSH_HOST}:${REMOTE_PATH}/deploy/" "./deploy/" 2>/dev/null || true
rsync -avz "${RSYNC_SSH[@]}" "${SSH_HOST}:${REMOTE_PATH}/docker-compose.yml" "./docker-compose.yml" 2>/dev/null || true

echo ""
echo "Deploy SSH -> local concluído. Instale dependências localmente se necessário:"
echo "  backend:  docker compose exec backend composer install"
echo "  frontend: cd frontend && npm install"
