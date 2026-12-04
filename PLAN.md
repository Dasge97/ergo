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
- **Solo en la aplicación de escritorio** (3-12-2026). En un navegador normal, Ergo enseña una pantalla que pide
  usar la aplicación, con el botón de descarga. Antes se podía entrar en la web sin el chat.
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

## Lienzos dentro de Ergo (3-12-2026)

Una pestaña «Lienzos» con lienzos infinitos, adaptados del planner del usuario. Los proyectos de los
lienzos son los mismos registros que la tabla `proyectos`. El planner actual sigue funcionando aparte,
sin cambios. Solo tenía un lienzo de prueba, así que no se migra nada.

Riesgo que se quiere evitar: que el agente escriba en el proyecto, el lienzo o la caja equivocados. En
el planner viene de cinco cosas: el lienzo se busca por un trozo del nombre, hay un «lienzo activo»
que no se ve, las cajas se buscan por nombre en todo el lienzo, el proyecto es una caja con un nombre
escrito y no está ligado a nada, y el agente escribe sin confirmación.

| Tema | Decisión |
|---|---|
| Dónde viven los datos | Tablas `lienzos`, `elementos` y `conexiones` en la base de Ergo. El código del lienzo se adapta del planner; no se llama al planner |
| Elementos | Los del planner: título, texto, lista, imagen, punto, conjunto (caja que puede ir dentro de otra) y flechas. Más uno nuevo: la tarjeta de proyecto |
| Tarjeta de proyecto | Una caja ligada a `proyectos.id`. El nombre y el color se leen del proyecto, no se copian. Por dentro admite cajas, textos, listas y flechas como cualquier caja |
| Un proyecto, una tarjeta | Cada proyecto aparece una sola vez entre todos los lienzos (índice único). Pueden estar todos en el mismo lienzo. Así, a partir del proyecto el servidor sabe dónde está su tarjeta |
| Tareas en la tarjeta | La tarjeta enseña en directo las tareas abiertas y el próximo evento del proyecto, leídos de la base de datos. Solo para verlos: no se copian al lienzo |
| Cómo escribe el agente en un proyecto | Por proyecto (id, nombre exacto o alias), nunca por lienzo. Las cajas se buscan solo dentro de la tarjeta de ese proyecto. Para trabajar en un proyecto lee solo su tarjeta |
| Doble comprobación | Si la herramienta recibe el proyecto y una caja, el servidor comprueba que la caja está dentro de la tarjeta de ese proyecto. Si no, rechaza la escritura |
| Nombres | Solo coincidencia exacta (sin distinguir mayúsculas) con un nombre o un alias. Si hay varios, error con las opciones. Nunca por un trozo del nombre |
| Sin lienzo activo | No hay lienzo activo guardado. Fuera de las tarjetas de proyecto, cada llamada dice el lienzo y la caja |
| Chat de Ergo | Todo lo que escribe en un lienzo pasa por propuesta. La ventanita enseña la ruta completa (lienzo › proyecto › caja) y lo que se va a añadir |
| Sesiones de Claude fuera de Ergo | Escriben directamente (token `directo`), con las mismas comprobaciones. Lo que añaden queda marcado como novedad y se puede deshacer |
| Campo `proyectos.planner` | Se quita del diálogo del proyecto y de su ficha. La columna queda sin uso |

### Decisiones al construir la fase 9 (3-12-2026)

| Tema | Decisión |
|---|---|
| Tablas | `lienzos`, `lienzo_elementos` (con `proyecto_id` y un índice único sobre él), `lienzo_conexiones` y `lienzo_novedades`. Código en `app/server/lienzos.js` |
| Nombres de los lienzos | Únicos, sin distinguir mayúsculas, para que el nombre exacto señale uno solo |
| Tarjeta | Cabecera de 172 px: nombre, color y tareas abiertas del proyecto; debajo, hasta cuatro tareas y el próximo evento. No puede ir dentro de otra tarjeta. Su nombre no se cambia en el lienzo: doble clic abre el diálogo del proyecto. Si se borra el proyecto, queda como una caja normal con su último nombre |
| Pantalla | Pestaña «Lienzos» (`/lienzos/<id>`, Ctrl+4). Los lienzos, en la barra lateral, encima de los proyectos. Herramientas en la fila de las pestañas: tarjeta de un proyecto, título, texto, lista, caja, imagen, punto, flecha, unir, elegir varios, borrar, deshacer, rehacer, cambios del agente, índice y más opciones (nombre, fondo, versiones, borrar). Zoom y mapa abajo a la derecha del lienzo |
| Ficha del proyecto | Botón «Ver su tarjeta en el lienzo». Si no tiene, deja elegir en qué lienzo ponerla |
| Herramientas del MCP | `organizador_lienzos`, `organizador_lienzo_leer`, `_anadir`, `_conectar`, `_editar`, `_mover`, `_borrar`, `_tarjeta` y `_crear`. `organizador_buscar` también busca en los lienzos |
| Propuestas del chat | Se ensayan sin guardar al proponer, después de repetir lo ya propuesto en el mismo mensaje. Si no se puede hacer, el agente recibe el error en ese momento. Los ids de lo que se creará se fijan al proponer: otra propuesta del mismo mensaje puede unirlo con flechas |
| Novedades | Cada cambio de una sesión de fuera guarda cómo estaban los elementos y flechas que toca. En el panel derecho del lienzo: «Ver», «Vale» y «Deshacer» |
| Reglas del agente | Sección «Lienzos». Las reglas de la primera versión que el usuario no había tocado se cambian solas por las nuevas |
| Aplicación de escritorio | El chat permite todas las herramientas del MCP `organizador` (`mcp__organizador`) y recibe los lienzos con sus tarjetas en el system prompt. Versión 1.3.0 |
| Imágenes | En la carpeta de datos (`imagenes/`). Se sirven con sesión o con el token directo de un PC |
| Versiones de un lienzo | Salen de las copias diarias de la base de datos. Antes de recuperar se hace otra copia |
| Pruebas | Servidor (13 de lienzos), web (5 de lienzos) y agente con 5 frases de lienzos: 15 de 15 con haiku |

## Actualizaciones (3-12-2026)

| Tema | Decisión |
|---|---|
| Una sola versión | Ergo es una sola cosa: la web (`app/web/src/cambios.ts`) y la aplicación de escritorio (`escritorio/package.json`) llevan siempre el mismo número. Cada versión publica las dos. `deploy/desplegar.sh` y `deploy/publicar-instalador.sh` no publican si no coinciden. Primero el instalador y después el servidor |
| Registro de cambios | `app/web/src/cambios.ts`: una entrada arriba por versión. `vite build` escribe `version.json` |
| Aviso | La ventana compara la versión del servidor con la suya y con la de la aplicación. Si hay una nueva: franja naranja «Hay una actualización de Ergo» con «Actualizar», y «Actualizar» en la barra de estado. No se quitan hasta actualizar. Sin números en el aviso |
| Actualizar | Si la aplicación es más vieja, la descarga (enseña el %), se cierra, se instala y se abre a la vista. Si solo la ventana es más vieja, recarga. Con la ventana escondida se hace solo: la aplicación se instala y vuelve a abrirse escondida |
| Seguridad | Solo se instala sola si el usuario escondió la ventana (no al arrancar). Tras dos intentos fallidos con la misma versión deja de insistir |
| Tras actualizarse | Ventana pequeña en medio con lo nuevo de esa versión. Sale cada vez que se abre Ergo hasta que se cierra |
| Barra de estado | Un solo número, «Ergo 1.5.0». Al pulsarlo, la lista de cambios de cada versión |
| Antes de la 1.5.0 | La 1.3.0 instala al salir desde el icono. La 1.4.x solo instala lo ya descargado: si no lo está, «Buscar actualizaciones» en el icono junto al reloj |
| Pasos a la vista (1.6.0) | La aplicación cuenta en qué paso está: buscando, descargando (con %), lista, instalando, al día o error. Se ve junto a la versión en la barra de estado y en Ajustes → Aplicación, con su botón. «Se ha actualizado» no sale mientras falta instalar la aplicación |

## Ajustes y pantalla de carga (3-12-2026, versión 1.6.0)

| Tema | Decisión |
|---|---|
| Ajustes | Como la Configuración de Windows: secciones a la izquierda (Aplicación, Aspecto, Avisos al móvil, Agente, Tipos de apunte, Dispositivos) y, en cada una, recuadros con filas «nombre y explicación | control». Se guarda al momento, salvo las reglas del agente. Se abre en Aplicación |
| Aplicación | Logo y versión, fila de actualizaciones en vivo, estado de este PC (conexión, Claude Code, MCP), abrir al iniciar Windows y enlace del instalador para otro PC |
| Pantalla de carga | Ventana pequeña sin bordes en el centro con el logo y una barra. Se cierra cuando la web avisa de que está pintada (o 4 s después de cargar; como mucho 15 s). No sale si Ergo arranca escondido |

## Plantillas de proyecto en el lienzo (4-12-2026, versión 1.7.0)

Para que el agente no dibuje cada proyecto a su manera. Definidas en `app/server/plantillas.js`.

| Tema | Decisión |
|---|---|
| Plantillas | Software (Resumen, Objetivos, Partes, Relaciones, Tecnología, Decisiones, Enlaces), Negocio (Resumen, Clientes, Qué les ofrece, Canales, Ingresos y costes, Métricas, Decisiones) e Investigación o personal (Objetivo, Hallazgos, Fuentes, Dudas abiertas, Decisiones). Todas terminan con «Notas sueltas», el único sitio libre |
| Una por proyecto | Columna `proyectos.plantilla`. El agente la elige la primera vez (o pregunta); cambiarla pide `cambiar_plantilla` y se pregunta antes |
| Herramientas | `organizador_lienzo_plantillas` (lista) y `organizador_lienzo_representar` (dibuja o actualiza). En el chat, como propuesta |
| Límites | Textos cortos y un máximo de elementos por sección. Si se pasa, el servidor lo rechaza y dice qué resumir. Claves que no son de la plantilla, rechazadas |
| Dibujo | Lo coloca el servidor: textos y partes a todo el ancho, el resto en dos columnas. Partes con borde por estado (verde hecho, azul en marcha, amarillo pendiente, gris parado). Relaciones como flechas entre partes |
| Actualizar | Cada pieza guarda su clave (`plantilla:…`). Al repetir, se cambia en su sitio, lo que sobra se borra y lo puesto a mano no se toca (si quedaría debajo, baja por debajo de la plantilla) |
| Sin tareas | Tareas y eventos no se copian: la tarjeta ya los enseña |

## Diagramas de proyecto en el lienzo (4-12-2026, versión 1.8.0)

Sustituye a las plantillas de la 1.7.0: al usuario le parecieron demasiado simples. Quería ver cómo se relacionan
las piezas de un proyecto, más parecido a un diagrama de Mermaid. Código en `app/server/diagramas.js`.

| Tema | Decisión |
|---|---|
| Formato | El agente escribe cada diagrama en Mermaid, solo diagramas de flujo con un vocabulario fijo: `[ ]` componente, `[( )]` datos, `([ ])` persona, `{{ }}` servicio externo, `[/ /]` cola o proceso, `subgraph` de un nivel y las flechas `-->`, `---`, `-.->` y `==>` con texto. Colores, clases y estilos se rechazan |
| Diagramas | `arquitectura` (obligatorio), `flujo` y `datos` (opcionales). Además `resumen`, `decisiones` y `notas` |
| Dibujo | Ergo convierte el Mermaid en cajas y flechas del lienzo, editables. Coloca las piezas por capas siguiendo las flechas; cada grupo es una caja. Color fijo por tipo de pieza y una leyenda arriba |
| Límites | 30 piezas, 45 flechas y 8 grupos por diagrama. Si algo no vale, el error dice la línea y qué arreglar |
| Actualizar | Igual que las plantillas: cada pieza guarda su clave, se cambia en su sitio y lo puesto a mano no se toca. Lo último que se mandó se guarda en `proyectos.diagramas` y `organizador_lienzo_leer` lo enseña para poder cambiarlo |
| Herramientas | `organizador_lienzo_diagramas` (cómo se escriben) y `organizador_lienzo_representar`. `plantillas.js` y `organizador_lienzo_plantillas` desaparecen; la columna `proyectos.plantilla` queda sin uso |

## Lienzo más amplio y adjuntos en el chat (4-12-2026, versión 1.8.1)

| Tema | Decisión |
|---|---|
| Tarjeta de proyecto | Un proyecto es una caja grande y abierta: nace de 2400 × 1600 y, al dibujarlo, deja 800 px libres a la derecha y abajo. Nunca encoge sola (`TARJETA` en `lienzos.js`) |
| Separación | 1500 px entre tarjetas. Al crecer una tarjeta, lo que tiene a su derecha se corre junto |
| Nombre de lejos | Con el lienzo por debajo del 60 %, cada tarjeta enseña su nombre encima, a 26 px en pantalla con cualquier zoom |
| Paneles | «Ver solo el lienzo» (botón en la barra del lienzo y Ctrl+Mayús+F) esconde la barra lateral y el panel derecho. Ctrl+B, solo la barra lateral. Se recuerda |
| Adjuntos del chat | Clip, arrastrar o pegar. Hasta 8 archivos de 30 MB. La aplicación los guarda en la carpeta del agente (`adjuntos/`, se borran al día) y le pasa las rutas; el agente los lee con Read, que entiende fotos, PDF y texto. No se suben al servidor |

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
| 9 | Lienzos dentro de Ergo, con los proyectos de la base de datos | Lienzos en una pestaña y el agente escribe en el proyecto correcto |

Fuera de la primera versión: móvil, sincronizar con otros calendarios, compartir con otras personas.
