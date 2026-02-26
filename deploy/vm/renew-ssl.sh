#!/usr/bin/env bash
# Renovação Let's Encrypt: para nginx, corre certbot renew (standalone), aplica o hook e sobe nginx.
# Uso: sudo /opt/radiologia/deploy/vm/renew-ssl.sh
# Cron sugerido: 0 3 * * 0 root /opt/radiologia/deploy/vm/renew-ssl.sh >> /var/log/radiologia-ssl-renew.log 2>&1

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd /opt/radiologia

echo "[$(date -Iseconds)] Parar nginx..."
/usr/bin/docker compose stop nginx || true

echo "[$(date -Iseconds)] Certbot renew (standalone)..."
/usr/bin/certbot renew --standalone --quiet

echo "[$(date -Iseconds)] Aplicar hook (copiar certs e subir nginx)..."
bash "${SCRIPT_DIR}/radiologia-docker-nginx-renew-hook.sh"

echo "[$(date -Iseconds)] OK."
