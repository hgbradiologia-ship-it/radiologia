#!/usr/bin/env bash
# Sincronização Orthanc -> raio_x_imagens a cada 20 segundos (3 execuções por minuto).
# Cron: * * * * * flock -n /tmp/sync-orthanc-20s.lock /opt/radiologia/deploy/vm/sync-orthanc-every-20s.sh >> /var/log/radiologia-sync-orthanc.log 2>&1

set -euo pipefail

CONTAINER="${ORTHANC_SYNC_CONTAINER:-radiologia_backend}"
cd /opt/radiologia

for _ in 1 2 3; do
  /usr/bin/docker exec "$CONTAINER" php artisan orthanc:sync-raio-x --limit=500 --fonte=auto --no-interaction 2>/dev/null || true
  sleep 20
done
