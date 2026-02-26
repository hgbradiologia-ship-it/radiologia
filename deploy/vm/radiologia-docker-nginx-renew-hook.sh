#!/usr/bin/env bash
set -euo pipefail

DOMAIN="radiologia.ao"

# Copia os certificados renovados para o volume usado pelo Nginx do Docker
mkdir -p /opt/radiologia/nginx/ssl
cp -f "/etc/letsencrypt/live/${DOMAIN}/fullchain.pem" /opt/radiologia/nginx/ssl/server.crt
cp -f "/etc/letsencrypt/live/${DOMAIN}/privkey.pem" /opt/radiologia/nginx/ssl/server.key
chmod 600 /opt/radiologia/nginx/ssl/server.key

# Reinicia nginx para carregar o novo certificado
cd /opt/radiologia
/usr/bin/docker compose up -d --force-recreate nginx >/dev/null

