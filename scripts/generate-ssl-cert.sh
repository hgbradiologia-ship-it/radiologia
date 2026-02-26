#!/bin/bash
# Gera certificado SSL auto-assinado para rede local
# Inclui: localhost, 127.0.0.1, 172.20.10.8

set -e
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SSL_DIR="$(dirname "$SCRIPT_DIR")/nginx/ssl"
mkdir -p "$SSL_DIR"
cd "$SSL_DIR"

openssl req -x509 -nodes -days 3650 -newkey rsa:2048 \
  -keyout server.key \
  -out server.crt \
  -config openssl.cnf

chmod 600 server.key
echo "✅ Certificados gerados em: $SSL_DIR"
echo "   - server.crt (certificado)"
echo "   - server.key (chave privada)"
echo ""
echo "Aceda via HTTPS: https://172.20.10.8"
echo "O browser mostrará aviso (certificado auto-assinado) - aceite para continuar."
