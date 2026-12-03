<div align="center">

<img src="docs/img/icono.png" width="88" alt="Icono de Ergo: una e escrita a mano que termina en una marca de hecho, sobre un cuadrado verde azulado" />

# Ergo

**La forma ergonómica de organizar tu día.**

Tareas, notas, ideas y calendario por proyectos, en todos tus PCs.<br>
Escribe como en un papel, un agente con tu Claude Code lo ordena y tú lo confirmas.

[English](README.md) · **Español**

[![Versión](https://img.shields.io/badge/versi%C3%B3n-1.2.0-2ea44f)](https://github.com/Dasge97/ergo/commits/main)
[![Windows 10 | 11](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4)](#instalación)
[![Node.js 24](https://img.shields.io/badge/Node.js-24-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Electron](https://img.shields.io/badge/Electron-45-47848F?logo=electron&logoColor=white)](https://www.electronjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-Vite-3178C6?logo=typescript&logoColor=white)](https://vite.dev)
[![SQLite](https://img.shields.io/badge/SQLite-node%3Asqlite-003B57?logo=sqlite&logoColor=white)](https://nodejs.org/api/sqlite.html)
[![Claude Code](https://img.shields.io/badge/Claude%20Code-agente%20%2B%20MCP-D97757?logo=claude&logoColor=white)](https://docs.anthropic.com/en/docs/claude-code)
[![Licencia](https://img.shields.io/badge/licencia-MIT-blue)](LICENSE)
[![Último cambio](https://img.shields.io/github/last-commit/Dasge97/ergo?label=%C3%BAltimo%20cambio)](https://github.com/Dasge97/ergo/commits/main)

<img src="docs/img/portada.png" alt="Ventana de Ergo. Arriba, la barra de título con los menús Archivo, Edición, Ver y Agente, el buscador y el botón Apuntar. A la izquierda, la navegación y el árbol de proyectos. En el centro, la lista de Hoy agrupada en Para revisar, Atrasadas, Hoy y Hechas hoy, con una tarea seleccionada. A la derecha, el detalle de esa tarea y el chat con el agente. Abajo, la barra de estado." width="100%">

[![Instalar](https://img.shields.io/badge/Instalar-2ea44f?style=for-the-badge)](#instalación)
&nbsp;
[![Cómo funciona](https://img.shields.io/badge/C%C3%B3mo%20funciona-555?style=for-the-badge)](#cómo-funciona)
&nbsp;
[![Desplegar](https://img.shields.io/badge/Desplegar-0f6670?style=for-the-badge)](README_DEPLOY.md)

</div>

## Para qué sirve

Las cosas que hay que hacer llegan a cualquier hora y en cualquier programa: una llamada, una idea, una
reunión que alguien te cuenta. Si apuntarlas cuesta, se pierden.

Ergo es el sitio donde apuntar rápido y saber qué toca hoy. Escribes en lenguaje libre
("pidefacil: revisar pagos, llamar a Juan el viernes") y un agente lo convierte en tareas, eventos o
notas del proyecto que toca. Tú lo ves en una ventanita y lo confirmas. Todo vive en un servidor, así que
cualquier PC ve lo mismo y los avisos te llegan al móvil aunque los PCs estén apagados.

## Qué hace

- **Una ventana de trabajo de verdad:** barra de título con menús, árbol de proyectos, pestañas, lista con
  columnas, panel de detalle que se edita en el sitio, clic derecho, arrastrar y soltar y barra de estado.
- **Hoy:** las tareas que vencen hoy y las atrasadas, la agenda del día, lo que han apuntado otras
  sesiones de Claude y lo escrito con Mayús + F2 que falta por revisar.
- **Proyectos:** cada uno con sus alias, sus tareas por estado, sus notas y sus próximas fechas.
- **Calendario:** mes y semana. Pulsas un día para apuntar en él y arrastras para cambiar la fecha.
- **Notas:** arriba lo escrito con Mayús + F2 por revisar y debajo tus notas e ideas. Y un buscador que encuentra cualquier cosa.
- **Lienzos:** pizarras infinitas para pensar y ordenar, con títulos, textos, listas, imágenes, cajas y flechas.
  Cada proyecto tiene su tarjeta, que enseña en directo sus tareas abiertas y su próximo evento. Puedes tener
  todos tus proyectos en el mismo lienzo.
- **Chat con el agente**, siempre a la vista. Usa el Claude Code de tu PC con tu suscripción. Propone y
  no guarda nada sin que lo confirmes. Haiku por defecto, Sonnet u Opus cuando haga falta pensar más.
- **Mayús + F2 desde cualquier programa:** una caja pequeña que guarda al instante. Después el agente lo
  clasifica y la propuesta te espera en Hoy.
- **MCP `organizador`** para cualquier sesión de Claude Code de tus PCs: puede apuntar y leer, y lo que
  apunta sale en Hoy como novedad.
- **Lee tus proyectos:** el agente puede leer los ficheros de la carpeta de cada proyecto para responder
  sobre ellos. No puede cambiar ficheros ni ejecutar comandos.
- **Tipos de apunte ampliables:** si escribes algo que no encaja, el agente propone un tipo nuevo. Al
  confirmarlo, lo entiende en todos tus PCs.
- **Avisos al móvil** por ntfy: antes de cada evento, las tareas del día por la mañana y un resumen diario opcional.
- Todo con teclado: cada botón enseña su atajo al pasar el ratón.
- Modo claro y oscuro. Icono junto al reloj y arranca con Windows.
- **Se actualiza solo:** si estás usándolo, una franja avisa de la versión nueva con un botón para recargar o
  reiniciar; con la ventana escondida se actualiza sin preguntar. La versión está en la barra de abajo y, al
  pulsarla, se ven los cambios de cada versión.

<p align="center"><img src="docs/img/lienzo.png" alt="Pantalla Lienzos: un lienzo con las tarjetas de los proyectos pidefacil, organizador y casa, cada una con sus tareas abiertas y su próximo evento; dentro de pidefacil, una caja Marketing con una lista; a la derecha, una caja suelta de ideas. En el panel derecho, un cambio hecho por una sesión de Claude de fuera, con los botones Ver, Vale y Deshacer." width="100%"></p>

<div align="center">
<table>
<tr>
<td align="center"><img src="docs/img/propuestas.png" alt="Ventanita de confirmación con dos tareas de pidefacil propuestas por el agente. Cada una tiene tipo, texto, proyecto y fecha que se pueden corregir, y una casilla para incluirla." width="440"><br><sub>Lo que propone el agente, para corregir y confirmar</sub></td>
<td align="center"><img src="docs/img/calendario.png" alt="Calendario de diciembre con eventos y tareas en sus días, coloreados por proyecto" width="440"><br><sub>Calendario: arrastra para cambiar la fecha</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/img/menu.png" alt="Menú de clic derecho sobre una tarea: marcar como hecha, poner en curso, cambiar fecha, cambiar de proyecto, editar, copiar título y borrar, cada uno con su atajo" width="440"><br><sub>Clic derecho sobre una tarea</sub></td>
<td align="center"><img src="docs/img/oscuro.png" alt="Ficha del proyecto pidefacil en modo oscuro, con sus tareas agrupadas y las notas e ideas a la derecha" width="440"><br><sub>Modo oscuro</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/img/apuntar-rapido.png" alt="Caja de Mayús + F2 con el texto casa: comprar pilas mañana" width="440"><br><sub>Mayús + F2 desde cualquier programa</sub></td>
<td align="center"><img src="docs/img/tipos.png" alt="Ajustes, tipos de apunte: tarea, evento, idea, nota, proyecto y pregunta, con su ejemplo y lo que hace cada uno" width="440"><br><sub>Tipos de apunte que entiende el agente</sub></td>
</tr>
</table>
</div>

## Instalación

Es una aplicación personal: cada uno monta su propio servidor, con un solo usuario.

1. **El servidor.** Levanta el contenedor con Docker detrás de un proxy con HTTPS y crea tu usuario.
   Los pasos, los avisos al móvil y la copia de seguridad están en [README_DEPLOY.md](README_DEPLOY.md).
2. **La aplicación de escritorio.** Pon la dirección de tu servidor en `escritorio/src/sesion.cjs` y en
   `escritorio/package.json`, genera el instalador y publícalo en tu servidor (también en README_DEPLOY.md).
3. **En cada PC.** Instala [Claude Code](https://docs.anthropic.com/en/docs/claude-code) y abre `claude` una vez
   para iniciar sesión. Descarga el instalador desde tu web, ejecútalo (Windows avisa de que no está firmado:
   **Más información → Ejecutar de todas formas**) e inicia sesión. La aplicación da de alta el PC y
   registra el MCP `organizador` en Claude Code.

En **Ajustes → Aplicación** ves si todo está listo: versión, PC conectado, sesión de Claude Code y MCP.

## Uso

| Escribes en el chat o con Mayús + F2 | Qué propone |
|---|---|
| `pidefacil: revisar pagos, llamar a Juan el viernes` | Dos tareas en pidefacil, la segunda con fecha del viernes |
| `reunión: jueves a las 10 con Marta` | Un evento el jueves a las 10:00 |
| `idea: modo oscuro para el organizador` | Una idea en el proyecto organizador |
| `idea: proyecto nuevo app de recetas` | Un proyecto nuevo, vacío y listo para apuntar |
| `nota: la clave del wifi está debajo del router` | Una nota suelta |
| `marca como hecha la tarea de revisar pagos` | El cambio de estado de esa tarea |
| `¿qué tengo esta semana?` | Nada: responde leyendo tus datos |
| `compra: leche, huevos y pan` | Un tipo nuevo "compra" y sus apuntes |
| `pidefacil: en el lienzo, añade a Marketing un cupón 2x1` | Un texto en la caja Marketing de la tarjeta de pidefacil |
| `en el lienzo, mete en Marketing: vídeo para TikTok` | Nada todavía: si hay una caja Marketing en dos proyectos, pregunta de cuál |

| Atajo | Qué hace |
|---|---|
| Mayús+F2 | Apuntar desde cualquier programa |
| Ctrl+K | Buscar en todo |
| Ctrl+N · Ctrl+Mayús+N | Tarea nueva en la lista · nota nueva |
| Ctrl+L | Escribir al agente |
| ↑ ↓ · Intro · F2 | Moverse por la lista · editar la fila elegida |
| Ctrl+Intro · Supr · Ctrl+C | Marcar hecha · borrar · copiar el título |
| Ctrl+1 a Ctrl+4 | Hoy, Calendario, Notas, Lienzos |
| Ctrl+T (calendario) | Ir a hoy |
| Ctrl+W · Ctrl+J | Cerrar la pestaña · mostrar u ocultar el panel derecho |

Desde otra sesión de Claude Code puedes decir, por ejemplo, "apunta en Ergo que mañana tengo
que revisar este error". Se guarda al momento y sale en Hoy como apuntado por un agente.

## Configuración

Todo se cambia en **Ajustes**, y vale para todos los PCs:

| Pestaña | Qué cambias |
|---|---|
| Agente | Las reglas con las que el agente entiende tus mensajes, en lenguaje normal |
| Tipos de apunte | Los tipos que entiende: nombre, qué guarda, cómo se escribe y qué hace |
| Dispositivos | Los PCs con acceso. Desde aquí se anula uno |
| Avisos al móvil | Hora del aviso de la mañana, margen por defecto de los eventos y resumen diario |
| Aspecto | Claro, oscuro o como el sistema |

La carpeta de cada proyecto se elige en la ficha del proyecto, en cada PC.

## Cómo funciona

```
PC                                                   servidor
┌──────────────────────────────┐                    ┌───────────────────────────────┐
│ Aplicación (Electron)        │  HTTPS + WebSocket  │ Contenedor de Ergo            │
│  ventana = web del servidor  │ ──────────────────▶ │  API, web, MCP en /mcp        │
│  Mayús + F2 → notas          │                    │  SQLite + copia diaria        │
│  chat → claude (stream-json) │ ── MCP (propuesta)▶ │                               │
│  clasificador de notas       │                    │ cron: avisos.py → ntfy        │
│                              │                    │        → móvil                │
│ Claude Code de cualquier     │ ── MCP (directo) ─▶ │                               │
│ sesión: MCP "organizador"    │                    └───────────────────────────────┘
└──────────────────────────────┘
```

- La ventana de escritorio carga la web del servidor. Una mejora en las pantallas llega a todos los PCs
  sin reinstalar.
- El chat abre Claude Code una vez y lo deja abierto. Le pasa las reglas, la fecha, los proyectos, los
  tipos y las carpetas del PC. Entra al MCP con un token de **propuesta**: lo que apunta queda pendiente
  y la web abre la ventanita en cuanto llega.
- Las demás sesiones de Claude entran con un token **directo**: lo que apuntan se guarda al momento.
- En los lienzos, el agente escribe en lo de un proyecto diciendo el proyecto, nunca el lienzo: Ergo sabe
  dónde está su tarjeta y busca las cajas solo dentro de ella. Los nombres tienen que ser exactos y, si hay
  dos posibles, pregunta. Lo que hace una sesión de fuera queda marcado en el lienzo y se puede deshacer.
- Lo escrito con Mayús + F2 lo clasifica el primer PC con la aplicación abierta, con una llamada a Claude Code sin
  herramientas y con respuesta en JSON.
- Los avisos los calcula el servidor. Un cron del servidor los envía a ntfy; el contenedor no tiene el token.

El diseño completo y las decisiones están en [PLAN.md](PLAN.md). Las pruebas medidas antes de construir
están en [pruebas/RESULTADOS.md](pruebas/RESULTADOS.md).

## Licencia

MIT. Consulta el fichero [LICENSE](LICENSE).
