# Ergo (organizador) - plan

Estado: construido el 2-12-2026 (fases 0 a 6). Falta probarlo con el usuario e instalarlo en el resto de PCs. Despliegue en [README_DEPLOY.md](README_DEPLOY.md).

## Para qué sirve

Aplicación personal para el día a día: apuntar rápido, ver las tareas por proyecto y ver un
calendario. El planner sigue siendo el sitio para pensar y documentar. El organizador es el sitio
para saber qué hay que hacer y cuándo.

## Decisiones ya tomadas

| Tema | Decisión |
|---|---|
| Nombre | organizador |
| Dónde viven los datos | Todo en un servidor propio. Los PCs no guardan datos |
| Acceso | Usuario y contraseña. Sesión de larga duración. Sin SSH |
| Agente del chat | Claude Code del PC, con la sesión de Claude de ese PC |
| Calendario | Propio. Sin sincronizar con otros, de momento |
| Avisos | Al móvil por ntfy |
| Apunte rápido | Atajo global Mayús + F2 |
| Sistemas | Solo Windows. Solo escritorio en la primera versión |
| Usuarios | Uno solo. Contraseña aleatoria generada al desplegar y guardada en un gestor de contraseñas |
| Código | Repositorio público en GitHub `Dasge97/ergo` |
| Zona horaria | Europe/Madrid |
| Trabajo por fases | Pausa tras la fase 0. De la 1 a la 6 seguidas, salvo que haga falta una decisión |

### Decisiones técnicas (2-12-2026)

- **Propuestas del chat.** El proceso del chat entra al MCP con un token de tipo `propuesta`. Con
  ese token, lo que se apunta se guarda como propuesta pendiente y no como dato. Las herramientas son
  las mismas. Los tokens de tipo `directo` (sesiones externas de Claude) guardan al momento.
- **Avisos.** El contenedor no tiene el token de ntfy. Un cron en el servidor pide cada minuto
  los avisos pendientes y los envía a ntfy. Después marca cada aviso como enviado.
- **Chat en el navegador.** El agente solo corre en la aplicación de escritorio. En el navegador, el
  lateral del chat dice que solo funciona en escritorio.
- **Bandeja con varios PCs abiertos.** Cada apunte lo clasifica el primer PC que lo coge.
- **Horas de los avisos.** Tareas del día y resumen diario a las 8:00. Se cambia en Ajustes.
- **Instalador sin firmar.** SmartScreen avisa la primera vez en cada PC. Aceptado.

### Ajustes tras la fase 0

- El chat usa haiku. Es el más rápido y entendió bien los mensajes de prueba.
- La aplicación mete en las reglas del proceso la fecha de hoy, los proyectos con sus alias y los
  tipos de apunte. Así el agente no tiene que consultarlos. Si cambian, el proceso se reinicia antes
  del siguiente mensaje.
- Las reglas piden llamar a varias herramientas a la vez, en una sola respuesta.
- La ventanita se abre en cuanto llega la propuesta al servidor, sin esperar al texto del agente.
- El token del dispositivo queda en `~/.claude.json`, como cualquier MCP con cabeceras. Se anula desde Ajustes.

### Lo que puede hacer el agente del chat (2-12-2026)

- **Herramientas:** las del MCP y las de lectura de Claude Code (`Read`, `Glob`, `Grep`). Puede leer
  los ficheros de los proyectos y responder sobre ellos. No puede ejecutar comandos ni cambiar
  ficheros. Ejecutar y editar con permiso queda para más adelante, si hace falta.
- **Carpetas de los proyectos:** cada proyecto puede tener una carpeta en cada PC. La aplicación pasa
  esas carpetas al proceso con `--add-dir`. Probado: lee ficheros fuera de su carpeta de trabajo.
- **Modelo:** haiku por defecto. Un selector en el chat cambia a sonnet u opus para lo que pide
  razonar. El cambio se hace con el proceso abierto (`set_model`) y la conversación se mantiene.
  Probado. Al reiniciarse la conversación, vuelve a haiku. Los modelos superiores gastan más del
  límite de la suscripción.
- **Clasificación de la bandeja:** siempre con haiku y solo con el MCP, porque corre sin que nadie
  la mire.
- Medido en la fase 0: dar herramientas de lectura no hace más lento el chat.

## Piezas

### 1. Servidor

- Base de datos, API, web y MCP en un solo contenedor.
- El MCP se sirve por HTTPS en la misma dirección. Cada PC entra con un token propio.
- Guarda las reglas del agente. Todos los PCs usan las mismas.
- Envía los avisos al móvil. Funciona con todos los PCs apagados.
- Sirve el instalador y las actualizaciones de la aplicación de escritorio.

### 2. Aplicación de escritorio (en cada PC)

- Un instalador. Se descarga de la web, se instala y se inicia sesión.
- Icono junto al reloj. Arranca con Windows. Se actualiza sola.
- Mayús + F2 abre una caja pequeña para escribir desde cualquier programa.
- Al iniciar sesión, pide un token al servidor y registra el MCP en Claude Code de ese PC.
- La sesión se guarda en el almacén de credenciales de Windows.
- Arranca Claude Code por dentro para el chat.

### 3. MCP `organizador`

Para cualquier sesión de Claude, en cualquier PC con la aplicación instalada.

| Herramienta | Qué hace |
|---|---|
| `organizador_proyectos` | Lista los proyectos con sus alias |
| `organizador_apuntar` | Crea tareas, eventos, notas o ideas |
| `organizador_ver` | Lee tareas y eventos por proyecto, por fechas o por estado |
| `organizador_buscar` | Busca texto en todo |
| `organizador_cambiar` | Cambia una tarea o un evento: texto, fecha, estado, proyecto |
| `organizador_borrar` | Borra un apunte |
| `organizador_crear_proyecto` | Crea un proyecto |

Lo que apunta una sesión externa de Claude se guarda directamente, sin ventanita. Queda marcado
como "apuntado por un agente" y sale en una lista de novedades al abrir la aplicación.

## Tecnología

| Pieza | Con qué se hace | Por qué |
|---|---|---|
| Servidor | Node 24, SQLite (`node:sqlite`), `ws`. Docker detrás de un proxy inverso (Traefik) | Sencillo y sin dependencias nativas |
| Web | TypeScript y Vite, sin framework | Ligera y rápida |
| Escritorio | Electron, con `electron-builder` (instalador NSIS) y `electron-updater` | Igual que Hangar. La ventana carga la web del servidor |
| Agente | Proceso `claude` abierto, con entrada y salida `stream-json`. Haiku por defecto, con selector de modelo | Usa la sesión de Claude del PC. Probado en la fase 0: menos de 2,5 s por mensaje |
| MCP | HTTP en `/mcp` del servidor, con token por dispositivo | Sin SSH y sin instalar nada más en el PC |

La ventana de escritorio carga la web desde el servidor. Una mejora en las pantallas llega a todos los
PCs sin reinstalar. El instalador solo cambia cuando cambia la parte de Windows: icono junto al
reloj, atajo, arranque del agente.

## Carpetas

```
organizador/
  PLAN.md            este documento
  TAREAS.md          lista de tareas por fase, con su estado
  CLAUDE.md          contexto para las sesiones de Claude en esta carpeta
  README_DEPLOY.md   cómo se despliega (fase 1)
  app/
    server/          API, MCP, acceso, avisos, copias
    web/             pantallas
    Dockerfile
    docker-compose.production.yml
  escritorio/        aplicación Electron
  pruebas/           pruebas de la fase 0 y pruebas automáticas
```

## Datos

| Tabla | Qué guarda |
|---|---|
| proyectos | nombre, alias, color, estado (activo, parado, cerrado), enlace opcional a un lienzo del planner |
| carpetas | la carpeta de un proyecto en un PC: proyecto, dispositivo, ruta |
| tareas | texto, proyecto, estado (pendiente, en curso, hecha), fecha límite opcional, tipo, quién la apuntó |
| tipos | los tipos de apunte que entiende el agente: nombre, cómo se escribe y qué hace |
| eventos | título, inicio, fin o todo el día, proyecto opcional, aviso antes (minutos) |
| notas | texto, proyecto opcional. Las ideas son notas con la marca "idea" |
| bandeja | lo escrito con Mayús + F2 que aún no está clasificado |
| dispositivos | un registro por PC, con su token. Se puede anular desde la aplicación |
| propuestas | lo que prepara el agente (chat o bandeja) y espera confirmación: acción, datos, lote |
| ajustes | clave y valor: las reglas del agente y las horas de los avisos |
| avisos_enviados | los avisos al móvil ya enviados, para no repetirlos |

Copia diaria de la base de datos, 30 días.

## Pantallas

1. **Hoy.** Tareas de hoy y atrasadas, eventos de hoy, novedades apuntadas por agentes, bandeja sin clasificar.
2. **Proyectos.** Lista de proyectos. Dentro de cada uno: sus tareas por estado, sus notas y sus próximas fechas.
3. **Calendario.** Mes y semana. Pulsar un día crea un evento o una tarea con fecha. Arrastrar cambia la fecha.
4. **Chat.** Siempre a la vista en un lateral. Con selector de modelo: haiku, sonnet, opus.
5. **Ajustes.** Reglas del agente, dispositivos, avisos, tema claro u oscuro.

## El chat con el agente

1. Escribes en lenguaje libre. Ejemplo: "pidefacil: revisar pagos, llamar a Juan el viernes".
2. El agente lee las reglas y la lista de proyectos.
3. El agente prepara una propuesta. No guarda nada.
4. La aplicación enseña la propuesta en una ventanita: tipo, proyecto, texto, fecha.
5. Puedes corregir un campo a mano, confirmar o descartar.
6. Al confirmar se guarda.

Si el agente no sabe a qué proyecto va, pregunta. No inventa.

### Sesión del agente

La aplicación arranca Claude Code una vez y lo deja abierto. Cada mensaje del chat va a ese mismo
proceso. No se arranca Claude Code en cada mensaje. El agente recuerda lo hablado en la conversación
en curso.

La conversación se reinicia sola tras un rato sin uso o cuando se hace muy larga. No se pierde nada,
porque los datos están en la base de datos y no en la memoria de la conversación.

### Tipos de mensaje que tiene que entender

Lista abierta. Se amplía cambiando las reglas, sin tocar el programa.

| Escribes | Hace |
|---|---|
| `proyecto x: hacer a, b y c` | Tres tareas en el proyecto x |
| `reunión: jueves a las 10 con Marta` | Evento en el calendario |
| `idea: ...` | Nota marcada como idea, con proyecto si lo reconoce |
| `idea: proyecto nuevo ...` | Crea el proyecto en la base de datos, vacío y listo para apuntar. No toca el planner |
| `nota: ...` | Nota suelta |
| Preguntas: "¿qué tengo esta semana?" | Responde leyendo los datos |

### Cuando el agente no entiende una orden

El uso normal es con los tipos fijos de la tabla. Si llega una orden que no encaja en ninguno, el
agente no la descarta ni la fuerza en un tipo existente. Propone en la ventanita un tipo nuevo, con
su nombre y lo que haría. Si confirmas, el tipo se guarda en la tabla `tipos` y el apunte queda
hecho. Desde ese momento el agente reconoce ese tipo en todos los PCs.

### Urgencia y prioridades

No se tratan. No hay campo de prioridad ni reglas de urgencia. El objetivo es tenerlo todo en un
sitio y apuntar rápido.

### Mayús + F2

Guarda el texto al instante en la bandeja, sin esperar al agente. Después el agente lo clasifica y
la propuesta espera en la pantalla Hoy hasta que confirmes.

## Avisos al móvil

- Evento: aviso antes de la hora, con el margen que tenga el evento.
- Tarea con fecha límite: aviso por la mañana de ese día.
- Resumen diario opcional a una hora fija.

Salen por ntfy desde un script del servidor.

## Decisiones al construir (2-12-2026)

| Tema | Decisión |
|---|---|
| Puerto | El contenedor escucha en el 3000; el compose lo publica solo en 127.0.0.1:4163. Volumen `organizador_datos` |
| Usuario | Uno, creado con `node server/cli.js clave <usuario>` |
| Colores | Principal verde azulado (OKLCH tono 190), acento frambuesa (tono 340). Variables en `app/web/src/estilos.css` |
| Reglas del agente | En la tabla `ajustes` (clave `reglas`), no en una tabla propia |
| `organizador_apuntar` | Recibe una lista de apuntes: un mensaje con varias cosas va en una sola llamada |
| Tipos nuevos | Herramienta `organizador_crear_tipo`, solo con el token de propuesta (el chat). Un tipo nuevo guarda una tarea, un evento o una nota |
| Ids | Con prefijo por clase (`t_` tarea, `e_` evento, `n_` nota): cambiar y borrar saben qué es solo por el id |
| Lote de propuestas | Cada mensaje del chat pide un turno al servidor. Las propuestas que llegan por el MCP con el token de propuesta van a ese turno |
| Clasificar la bandeja | Una llamada suelta a `claude -p` con haiku, sin herramientas ni MCP y con respuesta en JSON (`--json-schema`). No un proceso abierto |
| Avisos | El cron ejecuta `node server/cli.js avisos` dentro del contenedor con `docker exec`. Sin token de avisos. Con el resumen diario activo, el aviso de la mañana va dentro del resumen |
| Sesión en el PC | Los tokens del PC van cifrados con DPAPI (`safeStorage` de Electron). La cookie de la web, en el almacén de Electron |
| Instalador | NSIS por usuario, sin firmar. Se publica en `/descargas` del servidor y `electron-updater` lo busca al arrancar y cada 6 horas |
| Nombre del MCP | `organizador`, en el ámbito de usuario de Claude Code |

## Rediseño: estación de trabajo (3-12-2026)

El primer diseño parecía un panel web. Se rehízo con VSD como aplicación de escritorio. El paquete del
diseño está en [docs/vsd/](docs/vsd/) (guía en `docs/vsd/BUILD.md`, capturas en `docs/vsd/paquete/screens/`).

| Tema | Decisión |
|---|---|
| Dirección | «Estación de trabajo»: barra de título propia con menús Archivo, Edición, Ver y Agente; árbol de proyectos; pestañas; lista con columnas; panel derecho con el detalle editable y el chat; barra de estado |
| Colores | Paleta clara de Windows 11 con acento gris oscuro `#2b2b2b`. La selección usa un gris algo más claro, `#474c53`, por decisión del usuario. Modo oscuro derivado |
| Letra | Segoe UI Variable (Inter de reserva) y IBM Plex Mono para fechas, horas y atajos |
| Ventana | Electron con `titleBarStyle: 'hidden'` y `titleBarOverlay`: la web dibuja la barra de título y Windows pone sus botones de minimizar, maximizar y cerrar |
| Notas en las tareas | Cada tarea tiene un campo de notas, que se edita en el panel de detalle. Columna `tareas.notas` |
| Vista Agenda | El calendario tiene Mes, Semana y Agenda (los próximos 30 días por días) |
| Pestañas | Cada pantalla abierta queda como pestaña. Se cierran con la X o con Ctrl+W y se recuerdan entre sesiones |
| Teclado | Ctrl+K busca, Ctrl+N tarea nueva en la propia lista, Ctrl+L escribe al agente, Ctrl+Intro marca hecha, Supr borra, F2 edita, Ctrl+1 a Ctrl+4 cambian de pantalla |
| Arrastrar | Una tarea, un evento o una nota arrastrada sobre un proyecto de la barra lateral cambia de proyecto. En el calendario, arrastrar cambia el día |
| Notas | Una sola pantalla «Notas» (`/notas`): arriba, en «Por revisar», lo escrito con Mayús + F2; debajo, las notas e ideas guardadas. Antes eran «Bandeja» (luego «Apuntes rápidos») y «Notas e ideas»; se unieron el 3-12-2026 para no confundirlo con el correo, que llegará más adelante. Por dentro (tabla y API) lo de Mayús + F2 sigue siendo `bandeja` |
| Barra de cada pantalla | En la misma fila que las pestañas, a la derecha, con botones cuadrados de icono (el nombre sale al pasar el ratón). Los desplegables (agrupar, estado del proyecto, filtro de proyecto) son también botones de icono que abren su menú. En el calendario, el mes que se ve va en el título de la pestaña |
| Atajos | Los botones no enseñan el atajo dentro: sale al pasar el ratón. Los menús desplegables y el de clic derecho sí lo enseñan, como en Windows |
| Nombre e icono | La aplicación se llama **Ergo**: la forma ergonómica de organizar tu día (3-12-2026). Icono: una «e» escrita a mano que acaba en una marca de hecho, sobre un cuadrado `#0B5D66`; nombre en IBM Plex Mono. Recortado del kit de recursos (`docs/img/icono.png`). Por dentro siguen siendo «organizador»: el dominio, el MCP y sus herramientas `organizador_*`, el contenedor, la base de datos y la carpeta de datos del escritorio (`%APPDATA%\Organizador`), para no romper lo que ya está instalado. Repositorio público limpio: `Dasge97/ergo` |
| Web de presentación | En `/` para quien no ha entrado: qué es la aplicación, cómo funciona y botón de descarga (`/descargas/ultima`). Con sesión, `/` lleva a `/hoy`. Ficheros en `app/web/public/inicio/` |

## Puntos abiertos

1. **Mayús + F2** deja de funcionar en otros programas mientras la aplicación esté abierta. En
   Excel ese atajo edita la nota de una celda.
   Aceptado.

## Riesgos que hay que probar antes de construir

1. Que la aplicación de escritorio pueda arrancar Claude Code con la suscripción y sin pedir nada.
2. Cuánto tarda cada respuesta del chat. Objetivo: menos de 5 segundos.
3. Que Claude Code acepte un MCP por HTTPS con token y que se pueda registrar solo.

## Fases

| Fase | Qué se hace | Resultado |
|---|---|---|
| 0 | Pruebas de los tres riesgos | Se sabe si el diseño vale, con tiempos medidos |
| 1 | Servidor: datos, acceso, API, MCP | Una sesión de Claude ya puede apuntar y leer |
| 2 | Web: Hoy, Proyectos, Calendario | Se puede usar desde el navegador |
| 3 | Aplicación de escritorio: instalador, icono, Mayús + F2, registro del MCP | Instalada en un PC |
| 4 | Chat con el agente y ventanita de confirmación | El uso principal funciona |
| 5 | Avisos al móvil | Llegan los recordatorios |
| 6 | Actualización automática e instalación en el resto de PCs | Todos los PCs iguales |

Fuera de la primera versión: móvil, sincronizar con otros calendarios, compartir con otras personas.
