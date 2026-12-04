# Organizador - tareas

El diseño está en [PLAN.md](PLAN.md). Aquí está el trabajo, por fases y en orden.

Estados: `[ ]` pendiente, `[~]` en curso, `[x]` hecha. Una fase no empieza hasta cerrar la anterior
y tener el visto bueno.

## Fase 0 - Pruebas antes de construir

Objetivo: saber si el diseño vale. Todo en `pruebas/`, código de usar y tirar.

- [x] 0.1 Arrancar `claude` desde un programa Node con entrada y salida `stream-json` y dejarlo abierto.
- [x] 0.2 Enviar varios mensajes seguidos al mismo proceso y comprobar que recuerda los anteriores.
- [x] 0.3 Medir el tiempo de la primera respuesta y de las siguientes. Objetivo: menos de 5 segundos.
- [x] 0.4 Probar con el modelo más rápido disponible en la suscripción y comparar tiempos.
- [x] 0.5 Comprobar que el proceso arranca sin herramientas de ficheros ni de consola, solo con el MCP.
- [x] 0.6 Montar un MCP mínimo por HTTP con token y registrarlo con `claude mcp add` desde un programa.
- [x] 0.7 Comprobar que el agente llama a una herramienta de ese MCP y que el programa recibe la propuesta.
- [x] 0.8 Comprobar que una ventana Electron registra Mayús + F2 como atajo global.
- [x] 0.9 Escribir los resultados en `pruebas/RESULTADOS.md` y ajustar el plan si hace falta.

## Fase 1 - Servidor

Resultado: una sesión de Claude ya puede apuntar y leer.

- [x] 1.1 Esqueleto del servidor y base de datos con las tablas del plan.
- [x] 1.2 Acceso: usuario y contraseña, sesión de larga duración, límite de intentos fallidos.
- [x] 1.3 Dispositivos: crear un token por PC, listarlos y anularlos.
- [x] 1.4 API de proyectos, con alias.
- [x] 1.5 API de tareas, eventos y notas.
- [x] 1.6 API de la bandeja y de las propuestas pendientes de confirmar.
- [x] 1.7 API de tipos de apunte y de reglas del agente.
- [x] 1.8 Búsqueda en todo.
- [x] 1.9 Avisos en directo por WebSocket a las ventanas abiertas.
- [x] 1.10 MCP por HTTP en `/mcp` con las siete herramientas del plan.
- [x] 1.11 Copia diaria de la base de datos, 30 días.
- [x] 1.12 Pruebas automáticas de la API y del MCP.
- [x] 1.13 Docker, Traefik y subdominio propio.
- [x] 1.14 Credenciales en un gestor de contraseñas. `README_DEPLOY.md`.

## Fase 2 - Web

Resultado: se puede usar desde el navegador. El diseño sigue la skill `diseno-web`.

- [x] 2.1 Pantalla de entrada y estructura general: menú, zona principal, lateral del chat vacío.
- [x] 2.2 Pantalla Hoy: tareas de hoy y atrasadas, eventos, novedades de agentes, bandeja.
- [x] 2.3 Pantalla Proyectos: lista, crear, renombrar, alias, cerrar.
- [x] 2.4 Dentro de un proyecto: tareas por estado, notas, próximas fechas.
- [x] 2.5 Crear, editar, completar y borrar tareas a mano.
- [x] 2.6 Calendario: mes y semana, crear al pulsar un día, arrastrar para cambiar la fecha.
- [x] 2.7 Notas e ideas.
- [x] 2.8 Buscador.
- [x] 2.9 Ajustes: reglas del agente, tipos de apunte, dispositivos, tema claro y oscuro.
- [x] 2.10 Pruebas en Edge con Playwright.

## Fase 3 - Aplicación de escritorio

Resultado: instalada en un PC.

- [x] 3.1 Ventana Electron que carga la web y guarda la sesión en el almacén de credenciales de Windows.
- [x] 3.2 Icono junto al reloj, arranque con Windows, una sola copia abierta.
- [x] 3.3 Mayús + F2: caja pequeña que guarda en la bandeja al instante.
- [x] 3.4 Al iniciar sesión: pedir el token del dispositivo y registrar el MCP en Claude Code.
- [x] 3.5 Al cerrar sesión: anular el token y quitar el MCP de Claude Code.
- [x] 3.6 Aviso claro si Claude Code no está instalado o no tiene sesión.
- [x] 3.7 Elegir la carpeta de cada proyecto en este PC.
- [x] 3.8 Instalador con `electron-builder`.

## Fase 4 - Chat con el agente

Resultado: el uso principal funciona.

- [x] 4.1 Arrancar `claude` al abrir la aplicación y mantenerlo abierto. Reinicio tras un rato sin uso.
- [x] 4.2 Escribir las reglas del agente y los tipos fijos: tarea, reunión, idea, proyecto nuevo, nota, pregunta.
- [x] 4.3 Lateral del chat: escribir, ver la respuesta mientras llega, historial de la conversación.
- [x] 4.4 Ventanita de confirmación: tipo, proyecto, texto, fecha. Corregir, confirmar o descartar.
- [x] 4.5 Varias propuestas en un mensaje (`hacer a, b y c`): confirmar todas o una a una.
- [x] 4.6 Orden que no encaja: propuesta de tipo nuevo y guardado del tipo al confirmar.
- [x] 4.7 Preguntas sobre los datos: "¿qué tengo esta semana?".
- [x] 4.8 Clasificación de la bandeja: propuestas esperando en la pantalla Hoy.
- [x] 4.9 Herramientas de lectura (`Read`, `Glob`, `Grep`) y carpetas de los proyectos con `--add-dir`.
- [x] 4.10 Selector de modelo en el chat (haiku, sonnet, opus) con `set_model`, sin perder la conversación.
- [x] 4.11 Pruebas con una lista de frases reales y el resultado esperado de cada una.

## Fase 5 - Avisos al móvil

- [x] 5.1 Aviso antes de cada evento, con su margen.
- [x] 5.2 Aviso por la mañana de las tareas que vencen ese día.
- [x] 5.3 Resumen diario opcional a una hora fija.
- [x] 5.4 Envío a ntfy desde un script del servidor. Sin token de ntfy en el contenedor.

## Fase 6 - Resto de PCs

- [x] 6.1 Descarga del instalador desde la web.
- [x] 6.2 Actualización automática con `electron-updater`.
- [ ] 6.3 Instalar en un segundo PC desde cero y anotar cualquier paso manual que sobre. (La hace el usuario)
- [x] 6.4 README en inglés y en español, con capturas, si el proyecto se sube a git.

## Fase 7 - Rediseño como aplicación de escritorio

Diseño de VSD en `docs/vsd/`. Decisiones en PLAN.md, «Rediseño: estación de trabajo».

- [x] 7.1 Diseño en VSD: tres direcciones, elegida «Estación de trabajo» con la paleta clara de Windows 11.
- [x] 7.2 Variables de color, letra y medidas del diseño. Selección algo más clara que el acento.
- [x] 7.3 Marco de la ventana: barra de título con menús, árbol de proyectos, pestañas, panel derecho y barra de estado.
- [x] 7.4 Lista con columnas, grupos plegables, selección con teclado, clic derecho y arrastrar a otro proyecto.
- [x] 7.5 Panel de detalle editable en el sitio, con notas en las tareas.
- [x] 7.6 Hoy, Calendario (mes, semana y agenda), ficha de proyecto, Notas e ideas, Bandeja, Buscar y Ajustes.
- [x] 7.7 Ventanita de confirmación y cuadros de diálogo con aspecto de ventana de Windows.
- [x] 7.8 Aplicación de escritorio con barra de título propia y botones nativos. Versión 1.1.0.
- [x] 7.9 Pruebas de la web (19) y de la aplicación de escritorio (6) actualizadas. Capturas y README.

## Fase 8 - Nombre de los apuntes rápidos y web de presentación

- [x] 8.1 «Bandeja» y «Notas e ideas» se unen en una sola pantalla «Notas» (`/notas`).
- [x] 8.2 Web de presentación en `/` con el botón de descarga del último instalador.
- [x] 8.3 Pruebas de la web de presentación y de la descarga.
- [x] 8.4 Atajos solo al pasar el ratón por los botones.
- [x] 8.5 Icono nuevo en la web, la aplicación y el instalador. Aplicación de escritorio 1.1.2.

## Fase 9 - Lienzos dentro de Ergo

Decisiones en PLAN.md, «Lienzos dentro de Ergo».

- [x] 9.1 Tablas `lienzos`, `elementos` y `conexiones`; tarjeta de proyecto (un proyecto, una tarjeta); API y cambios en directo. Pruebas del servidor.
- [x] 9.2 Pestaña «Lienzos»: lista de lienzos en el árbol, lienzo infinito adaptado del planner al diseño de Ergo, tarjeta con las tareas abiertas y el próximo evento.
- [x] 9.3 Herramientas del MCP por proyecto, con nombres exactos y la doble comprobación. Propuestas del chat con la ruta completa en la ventanita. Novedades de las sesiones de fuera. Pruebas del agente con frases difíciles.
- [x] 9.4 «Ver en el lienzo» desde la ficha del proyecto y abrir el proyecto desde su tarjeta. Retirar el campo `proyectos.planner`.
- [x] 9.5 Desplegar el servidor, publicar la aplicación de escritorio 1.3.0 y pasar los cambios a la copia pública.

## Fase 10 - Actualizaciones automáticas y solo escritorio

- [x] 10.1 Registro de cambios (`cambios.ts`) y `version.json` en cada compilación.
- [x] 10.2 Franja de versión nueva con «Recargar ahora» o «Reiniciar ahora»; se aplica sola con la ventana escondida.
- [x] 10.3 Aviso tras actualizarse hasta pulsar «Vale». Versión en la barra de estado con la ventana de cambios.
- [x] 10.4 En un navegador normal, pantalla que pide usar la aplicación. «Entrar» fuera de la web de presentación.
- [x] 10.5 Desplegar, publicar la aplicación 1.4.0 y pasar los cambios a la copia pública.

## Fase 11 - Una sola versión, Ajustes nuevos y pantalla de carga

- [x] 11.1 Una sola versión para la web y la aplicación; los scripts de publicar lo comprueban.
- [x] 11.2 «Actualizar» descarga e instala; cada paso de la actualización se ve en la barra de estado y en Ajustes.
- [x] 11.3 Ajustes con formato de la Configuración de Windows.
- [x] 11.4 Pantalla de carga al abrir Ergo.
- [x] 11.5 Publicar la 1.6.0 (instalador, servidor y copia pública).

## Fase 12 - Plantillas de proyecto en el lienzo

- [x] 12.1 Tres plantillas (Software, Negocio, Investigación o personal) con secciones, límites y «Notas sueltas».
- [x] 12.2 `organizador_lienzo_representar`: dibuja o actualiza por clave, sin duplicar ni tocar lo puesto a mano.
- [x] 12.3 Reglas del agente y pruebas del servidor.
- [x] 12.4 Publicar la 1.7.0 y dibujar los proyectos principales del usuario para verlo.

## Fase 13 - Diagramas de proyecto en el lienzo

- [x] 13.1 Lector de Mermaid con vocabulario fijo y colocación por capas (`diagramas.js`).
- [x] 13.2 `organizador_lienzo_representar` con arquitectura, flujo y datos; `organizador_lienzo_diagramas` en lugar de las plantillas.
- [x] 13.3 Panel derecho: «Cambios del agente» como lista compacta con iconos y una línea que lo separa del chat.
- [x] 13.4 Publicar la 1.8.0 y volver a dibujar los proyectos principales del usuario con diagramas.

## Fase 14 - Lienzo más amplio y adjuntos en el chat

- [x] 14.1 Tarjetas de proyecto grandes, con sitio libre, y 1500 px de separación entre proyectos.
- [x] 14.2 Nombre del proyecto grande encima de su tarjeta con el lienzo alejado.
- [x] 14.3 Esconder la barra lateral y el panel del agente («Ver solo el lienzo», Ctrl+Mayús+F; Ctrl+B).
- [x] 14.4 Archivos adjuntos en el chat (fotos, PDF, texto), leídos por el agente.
- [x] 14.5 Publicar la 1.8.1 y volver a dibujar los proyectos con las tarjetas nuevas.

## Más adelante, fuera de la primera versión

- Móvil.
- Sincronizar con otros calendarios.
- Ver las herramientas que corren solas en el servidor y sus avisos.
