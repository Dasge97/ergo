#!/usr/bin/env bash
# Genera el instalador de Windows y lo publica en el contenedor del servidor.
# Uso: SERVIDOR=usuario@mi-servidor DOMINIO=organizador.example.com [CONTENEDOR=organizador-app] bash deploy/publicar-instalador.sh
# Antes, sube la versión en escritorio/package.json: las aplicaciones instaladas se actualizan solas
# cuando ven una versión mayor en latest.yml.
set -euo pipefail
cd "$(dirname "$0")/.."
# Ergo es una sola versión: la web (app/web/src/cambios.ts) y la aplicación (escritorio/package.json) llevan el mismo
# número. Si no coinciden, no se publica nada.
VW=$(node -e "console.log((require('fs').readFileSync('app/web/src/cambios.ts', 'utf8').match(/version: '([0-9.]+)'/) || [])[1] || '')")
VA=$(node -p "require('./escritorio/package.json').version")
if [ "$VW" != "$VA" ]; then
  echo "La versión de la web ($VW) y la de la aplicación ($VA) no coinciden. Súbelas a la misma antes de publicar." >&2
  exit 1
fi
cd escritorio
: "${SERVIDOR:?Indica el servidor: SERVIDOR=usuario@host}"
: "${DOMINIO:?Indica el dominio: DOMINIO=organizador.example.com}"
CONTENEDOR="${CONTENEDOR:-organizador-app}"

npm run dist
V=$(node -p "require('./package.json').version")
EXE="release/Ergo-Setup-$V.exe"
test -f "$EXE"

ssh "$SERVIDOR" 'rm -rf /tmp/organizador-descargas && mkdir -p /tmp/organizador-descargas'
scp "$EXE" "$EXE.blockmap" release/latest.yml "$SERVIDOR":/tmp/organizador-descargas/
# latest.yml va el último: así ninguna aplicación ve la versión nueva antes de que esté el instalador
ssh "$SERVIDOR" "
  set -e
  C='$CONTENEDOR'
  D=/tmp/organizador-descargas
  docker exec \$C mkdir -p /data/descargas
  for f in \$D/*.exe \$D/*.blockmap; do docker cp \"\$f\" \$C:/data/descargas/; done
  docker cp \$D/latest.yml \$C:/data/descargas/latest.yml
  # se guardan las dos últimas versiones
  docker exec -u 0 \$C sh -c 'chown -R node:node /data/descargas && cd /data/descargas && ls -t *-Setup-*.exe | tail -n +3 | while read f; do rm -f \"\$f\" \"\$f.blockmap\"; done'
  rm -rf \$D
"
echo "Publicada la versión $V:"
curl -fsS "https://$DOMINIO/api/descargas" && echo
