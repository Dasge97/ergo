#!/usr/bin/env python3
"""Avisos al móvil del organizador. Se ejecuta en el servidor cada minuto (cron, con flock).

Pide al contenedor los avisos que toca enviar, los publica en ntfy y los marca como enviados.
El contenedor no tiene el token de ntfy: solo calcula qué avisar.

Variables de entorno:
  ORGANIZADOR_CONTENEDOR  nombre del contenedor (por defecto organizador-app)
  NTFY_URL                dirección del servidor ntfy, por ejemplo https://ntfy.sh
  NTFY_TEMA               tema al que estás suscrito en el móvil
  NTFY_TOKEN_FICHERO      fichero con el token de ntfy (opcional, para servidores cerrados)
  ORGANIZADOR_WEB         dirección de la web, para abrirla al pulsar el aviso (opcional)
"""
import json
import os
import subprocess
import sys
import time
import urllib.request

CONTENEDOR = os.environ.get('ORGANIZADOR_CONTENEDOR', 'organizador-app')
NTFY_URL = os.environ.get('NTFY_URL', '').rstrip('/')
NTFY_TEMA = os.environ.get('NTFY_TEMA', '')
TOKEN_FICHERO = os.environ.get('NTFY_TOKEN_FICHERO', '')
WEB = os.environ.get('ORGANIZADOR_WEB', '')


def cli(*args):
    return subprocess.run(['docker', 'exec', CONTENEDOR, 'node', 'server/cli.js', *args],
                          capture_output=True, text=True, timeout=60)


def publicar(aviso):
    cuerpo = {'topic': NTFY_TEMA, 'title': f"organizador: {aviso['titulo']}", 'message': aviso['texto'],
              'priority': aviso.get('prioridad', 3)}
    if WEB:
        cuerpo['click'] = WEB.rstrip('/') + '/hoy'
    cabeceras = {'Content-Type': 'application/json'}
    if TOKEN_FICHERO:
        with open(TOKEN_FICHERO, encoding='utf-8') as f:
            cabeceras['Authorization'] = 'Bearer ' + f.read().strip()
    peticion = urllib.request.Request(NTFY_URL, data=json.dumps(cuerpo).encode('utf-8'), headers=cabeceras, method='POST')
    with urllib.request.urlopen(peticion, timeout=30) as r:
        return 200 <= r.status < 300


def main():
    if not NTFY_URL or not NTFY_TEMA:
        print('Faltan NTFY_URL y NTFY_TEMA.', file=sys.stderr)
        return 2
    r = cli('avisos')
    if r.returncode != 0:
        print(f'No se han podido leer los avisos: {r.stderr.strip()}', file=sys.stderr)
        return 1
    for i, aviso in enumerate(json.loads(r.stdout or '[]')):
        if i:
            time.sleep(2)
        try:
            if publicar(aviso):
                cli('enviado', aviso['clave'])
        except Exception as e:  # se vuelve a intentar en la siguiente pasada
            print(f"No se ha enviado {aviso['clave']}: {e}", file=sys.stderr)
    return 0


if __name__ == '__main__':
    sys.exit(main())
