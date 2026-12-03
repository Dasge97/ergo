# README_DEPLOY - Ergo

Cómo montar tu propio Ergo: el servidor (web, API y MCP), los avisos al móvil y la aplicación
de escritorio. Es una aplicación personal: cada servidor tiene un solo usuario. Diseño en [PLAN.md](PLAN.md).

## Piezas

| Pieza | Dónde | Qué hace |
|---|---|---|
| `app/server` | contenedor Docker | API, MCP en `/mcp`, avisos en directo por WebSocket, descargas del instalador. Node 24 con SQLite (`node:sqlite`) |
| `app/web` | dentro de la misma imagen | La web (TypeScript sin framework, Vite) y la web de presentación (`app/web/public/inicio/`) |
| `deploy/avisos.py` | el servidor, con cron cada minuto | Pide al contenedor los avisos pendientes y los envía a ntfy |
| `escritorio/` | cada PC con Windows | Aplicación Electron: icono junto al reloj, Mayús + F2, chat con el agente, MCP registrado en Claude Code |

## Requisitos

- Un servidor con Docker y un proxy inverso con HTTPS (los ejemplos usan Traefik).
- Un dominio o subdominio para el organizador.
- Opcional: un servidor [ntfy](https://ntfy.sh) para los avisos al móvil.
- En cada PC: Windows 10 u 11 y [Claude Code](https://docs.anthropic.com/en/docs/claude-code) con la sesión iniciada.

## 1. El servidor

```bash
# en el servidor, con el repositorio copiado
cd app
docker compose -p organizador -f docker-compose.production.yml up -d --build
```

El contenedor escucha en el puerto 3000 y el compose lo publica solo en `127.0.0.1:4163`.
Los datos viven en el volumen `organizador_datos` (`/data` dentro del contenedor). Un redespliegue no los borra.

Desde el PC, `deploy/desplegar.sh` copia `app/` y `deploy/` por SSH y levanta el contenedor:

```bash
SERVIDOR=usuario@mi-servidor RUTA=/srv/organizador bash deploy/desplegar.sh
```

## 2. El proxy

`app/traefik-organizador.yml` es un ejemplo de configuración dinámica de Traefik. Cambia el dominio y
cópialo a la carpeta de configuración dinámica de tu Traefik. No pongas autenticación en el proxy:
la aplicación tiene su propia pantalla de entrar, y el MCP y las descargas no pueden llevarla.

## 3. Tu usuario

Hay un solo usuario. La contraseña se lee de la entrada estándar, así no queda en el historial:

```bash
printf '%s' 'una-contraseña-larga-y-aleatoria' | docker exec -i organizador-app node server/cli.js clave <usuario>
```

Guárdala en tu gestor de contraseñas. La sesión dura 90 días. Hay un máximo de 8 intentos fallidos
cada 10 minutos por IP (la IP es la última de `X-Forwarded-For`, la que añade el proxy).

## 4. Avisos al móvil (opcional)

El contenedor no guarda ningún token de ntfy: solo calcula qué toca avisar. Los envía
`deploy/avisos.py`, que se ejecuta en el servidor cada minuto:

```cron
* * * * * NTFY_URL=https://ntfy.example.com NTFY_TEMA=organizador NTFY_TOKEN_FICHERO=/ruta/al/token ORGANIZADOR_WEB=https://organizador.example.com /usr/bin/flock -n /tmp/organizador-avisos.lock /usr/bin/python3 /srv/organizador/deploy/avisos.py
```

Qué avisa (las horas se cambian en Ajustes → Avisos al móvil):

- Evento con hora: con su margen (por defecto 15 minutos antes).
- Tareas que vencen hoy y eventos de todo el día: a las 8:00.
- Resumen diario, si se activa: a su hora. Sustituye al aviso de las 8:00.

Para ver los avisos que tocan ahora sin enviarlos: `docker exec organizador-app node server/cli.js avisos`.

## 5. La aplicación de escritorio

1. Cambia la dirección del servidor, `https://organizador.code-hive.space`, por la tuya en
   `escritorio/src/sesion.cjs` (`SERVIDOR`), en `escritorio/package.json` (`build.publish.url`) y en
   `escritorio/src/sin-conexion.html` (la dirección a la que vuelve al reintentar).
2. Genera y publica el instalador:

   ```bash
   SERVIDOR=usuario@mi-servidor DOMINIO=organizador.example.com bash deploy/publicar-instalador.sh
   ```

   Genera el instalador con `electron-builder` y lo copia a `/data/descargas` del contenedor. Las
   aplicaciones instaladas lo ven en `latest.yml` (al arrancar y cada 6 horas) y se actualizan solas.
   Antes de cada versión nueva, sube `version` en `escritorio/package.json`.
3. En cada PC: descarga el instalador desde la web (Ajustes → Aplicación, o la web de presentación),
   instálalo e inicia sesión. La aplicación da de alta el PC y registra el MCP `organizador` en Claude Code.

El instalador no está firmado: Windows avisa la primera vez («Más información» → «Ejecutar de todas formas»).

Las descargas son públicas y tienen límites (`app/server/limites.js`): el instalador, 3 por hora y
10 al día por IP, 2 a la vez por IP y 100 por hora en total; `latest.yml` y `.blockmap`, 120 por hora y por IP.

## Datos

| Fichero en `/data` | Qué es |
|---|---|
| `organizador.db` | SQLite: proyectos, tareas, eventos, notas, lo escrito con Mayús + F2 (tabla `bandeja`), propuestas, tipos, dispositivos, carpetas y ajustes |
| `copias/` | Una copia al día, se guardan 30 |
| `clave.json` | Usuario y hash scrypt de la contraseña |
| `secreto` | Clave para firmar las sesiones. Si se borra, hay que volver a entrar |
| `descargas/` | Instaladores y `latest.yml` |

Copia de seguridad: `docker run --rm -v organizador_datos:/d -v $PWD:/b alpine tar czf /b/organizador-datos.tgz -C /d .`

## Pruebas

| Qué | Cómo |
|---|---|
| API y MCP | `node --test pruebas/servidor/*.test.mjs` |
| Web en Edge | `node --test pruebas/web/web.test.mjs` (necesita `npm i` en `pruebas/web` y `app/web/dist` compilado) |
| Aplicación de escritorio, de principio a fin | `node --test pruebas/escritorio/escritorio.test.mjs` (usa el Claude Code del PC) |
| Frases reales al agente | `node pruebas/agente/frases.mjs [haiku\|sonnet]` |
