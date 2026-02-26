#!/usr/bin/env bash
set -euo pipefail

DOMAIN="radiologia.ao"
EMAIL="admin@radiologia.ao"

cd /opt/radiologia

echo "[1/4] Parar nginx (Docker) para liberar a porta 80..."
sudo docker compose stop nginx

echo "[2/4] Emitir certificado Let's Encrypt (standalone)..."
sudo certbot certonly --standalone \
  -d "${DOMAIN}" -d "www.${DOMAIN}" \
  --non-interactive --agree-tos -m "${EMAIL}" \
  --keep-until-expiring

echo "[3/4] Copiar certificados para o Nginx do Docker..."
sudo mkdir -p /opt/radiologia/nginx/ssl
sudo cp -f "/etc/letsencrypt/live/${DOMAIN}/fullchain.pem" /opt/radiologia/nginx/ssl/server.crt
sudo cp -f "/etc/letsencrypt/live/${DOMAIN}/privkey.pem" /opt/radiologia/nginx/ssl/server.key
sudo chmod 600 /opt/radiologia/nginx/ssl/server.key

echo "[4/4] Subir nginx novamente..."
sudo docker compose up -d nginx

echo "OK: certificado instalado em /opt/radiologia/nginx/ssl (server.crt/server.key)"

