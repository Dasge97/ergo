# Ergo

Aplicación personal para el día a día: tareas, notas, ideas y calendario por proyectos, con un chat
con agente (Claude Code del PC) y un MCP para cualquier sesión de Claude.

- Diseño y decisiones: [PLAN.md](PLAN.md). Léelo antes de proponer o cambiar nada.
- Trabajo por fases y su estado: [TAREAS.md](TAREAS.md). Marca cada tarea al terminarla.
- Despliegue: [README_DEPLOY.md](README_DEPLOY.md).

## Reglas de este proyecto

- Antes de construir algo que no esté en el plan, se explica la idea y se espera el sí.
- Los datos viven en el servidor. En el PC solo están la aplicación, la sesión iniciada y Claude Code.
- Acceso con usuario y contraseña, y MCP por HTTPS con token por dispositivo.
- El contenedor no guarda tokens de terceros: los avisos al móvil los envía un script del servidor.
- Un cambio de decisión se escribe en PLAN.md en el mismo momento.
- Ergo es una sola versión: cada publicación sube a la vez `app/web/src/cambios.ts` (entrada nueva arriba) y
  `escritorio/package.json`, con el mismo número, y publica las dos: primero `deploy/publicar-instalador.sh` y
  después `deploy/desplegar.sh`. Nunca una versión solo de la web.
- Ninguna credencial en el repositorio.
