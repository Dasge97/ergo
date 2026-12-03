# Fase 0 - resultados

Fecha: 2-12-2026. PC con Windows 11, Node 24.21, Claude Code 2.1.332, Electron 45.6.
Claude Code identificado con la cuenta de claude.ai (suscripción). Sin clave de API en el entorno.

Conclusión: el diseño vale. Los tres riesgos del plan quedan resueltos.

## Riesgo 1. Arrancar Claude Code desde un programa con la suscripción

Prueba: `agente.mjs`. Un programa Node arranca `claude` una vez y le manda cinco mensajes por la
misma entrada.

```
claude -p --input-format stream-json --output-format stream-json --verbose
  --include-partial-messages --model haiku --tools "" --strict-mcp-config --mcp-config <json>
  --allowedTools mcp__organizador__... --setting-sources "" --system-prompt <reglas>
  --no-session-persistence
```

| Comprobación | Resultado |
|---|---|
| Arranca sin pedir nada | Sí. Usa la sesión de claude.ai del PC |
| El proceso sigue abierto entre mensajes | Sí. Cada mensaje devuelve un evento `result` y el proceso espera el siguiente |
| Recuerda lo anterior | Sí. Repite el número dicho en el mensaje anterior |
| Sin herramientas de ficheros ni de consola | Sí. `--tools ""` deja solo las dos herramientas del MCP. Al pedir la lista de ficheros, responde que no puede |
| Ignora la configuración del PC | Sí. `--setting-sources ""` y `--strict-mcp-config` evitan cargar hooks y otros MCP |

## Riesgo 2. Tiempos de respuesta

Tiempo total de cada mensaje, en milisegundos, del envío al evento `result`.

| Mensaje | haiku | haiku con proyectos en las reglas | sonnet | sonnet con proyectos en las reglas |
|---|---|---|---|---|
| Recordar un número | 2321 | 1905 | 3982 | 1897 |
| Preguntar el número | 1007 | 1038 | 1694 | 1702 |
| `pidefacil: revisar pagos, llamar a Juan el viernes` | 6090 | **2417** | 5032 | 4077 |
| Pedir la lista de ficheros | 1534 | 1121 | 2550 | 1532 |
| `idea: un modo oscuro para el organizador` | 2692 | 1959 | 3208 | 2291 |

- El primer trozo de texto llega en menos de 1 segundo a partir del segundo mensaje.
- Sin los proyectos en las reglas, el agente llama primero a `organizador_proyectos`. Esa llamada
  añade una vuelta y lleva el mensaje de dos tareas a 6 segundos.
- Con los proyectos en las reglas y la orden de llamar en paralelo, haiku no pasa de 2,5 segundos.
- Haiku entendió bien todos los mensajes: dos tareas en pidefacil, "viernes" como 4-12-2026 y la
  idea en el proyecto organizador.

## Riesgo 3. MCP por HTTP con token, registrado desde un programa

Prueba: `registro.mjs` con `mcp-minimo.mjs`. El MCP mínimo responde JSON-RPC por POST en `/mcp` y
rechaza las peticiones sin `Authorization: Bearer <token>`.

| Comprobación | Resultado |
|---|---|
| `claude mcp add --transport http -s user <nombre> <url> -H "Authorization: Bearer <token>"` desde Node | Funciona. Sale con 0 |
| `claude mcp get <nombre>` | `✔ Connected` |
| Una sesión normal de Claude usa la herramienta | Sí. El MCP recibe el apunte |
| `claude mcp remove -s user <nombre>` | Funciona. Lo quita |
| El programa recibe la propuesta | Sí. La llamada a `organizador_apuntar` llega al servidor con tipo, proyecto, texto y fecha |

## Mayús + F2 en Electron

Prueba: `electron/main.cjs`. `globalShortcut.register('Shift+F2')` devuelve `true`. Una pulsación
simulada desde otro proceso, con otra ventana delante, llega al programa.

## Cambios en el plan

1. **Modelo del chat: haiku.** Es el más rápido y acierta en los mensajes probados.
2. **Proyectos y tipos dentro de las reglas.** La aplicación mete en el `--system-prompt` las reglas,
   la fecha de hoy, la lista de proyectos con sus alias y los tipos de apunte. Si cambia algo de
   eso, el proceso se reinicia antes del siguiente mensaje. Arrancar cuesta menos de 1 segundo.
3. **Llamadas en paralelo.** Las reglas piden llamar a varias herramientas en una sola respuesta.
4. **La ventanita sale antes.** La propuesta llega al servidor en cuanto el agente llama a la
   herramienta. La ventanita puede abrirse sin esperar al texto final del agente.
5. **El token queda en `~/.claude.json`.** `claude mcp add` guarda la cabecera en claro en ese fichero
   del usuario. Es como Claude Code guarda cualquier MCP con cabeceras. Se acepta: el token solo da
   acceso al organizador y se puede anular desde Ajustes.
6. **Descripciones claras en las herramientas.** Una sesión externa no rellenó el proyecto al apuntar.
   Las descripciones del MCP tienen que pedir que se consulte `organizador_proyectos` antes.
7. **Llamadas sueltas a `claude` con la entrada cerrada.** Si no, Claude Code espera 3 segundos a
   recibir algo por la entrada.
