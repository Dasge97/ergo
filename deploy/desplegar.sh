#!/usr/bin/env bash
# Despliega el organizador en tu servidor desde el PC.
# Uso: SERVIDOR=usuario@mi-servidor [RUTA=/srv/organizador] bash deploy/desplegar.sh
# Copia app/ y deploy/ por SSH y reconstruye el contenedor. La ruta del proxy y el cron de avisos
# se configuran una vez a mano (ver README_DEPLOY.md).
set -euo pipefail
cd "$(dirname "$0")/.."
: "${SERVIDOR:?Indica el servidor: SERVIDOR=usuario@host}"
RUTA="${RUTA:-/srv/organizador}"

tar --exclude=node_modules --exclude=web/dist --exclude=datos -czf - app deploy | ssh "$SERVIDOR" "
  set -e
  mkdir -p '$RUTA'
  rm -rf '$RUTA/app' '$RUTA/deploy'
  tar -xzf - -C '$RUTA'
  chmod +x '$RUTA/deploy/avisos.py'
  cd '$RUTA/app' && docker compose -p organizador -f docker-compose.production.yml up -d --build
"
echo "Desplegado en $SERVIDOR:$RUTA."
