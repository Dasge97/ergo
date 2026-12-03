<div align="center">

<img src="docs/img/icono.png" width="88" alt="Ergo icon: a handwritten e ending in a check mark, on a teal square" />

# Ergo

**The ergonomic way to organise your day.**

Tasks, notes, ideas and a calendar, sorted by project, on all your PCs.<br>
Write it down like on paper, an agent running on your Claude Code sorts it out, and you confirm.

**English** · [Español](README.es.md)

[![Version](https://img.shields.io/badge/version-1.2.0-2ea44f)](https://github.com/Dasge97/ergo/commits/main)
[![Windows 10 | 11](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4)](#installation)
[![Node.js 24](https://img.shields.io/badge/Node.js-24-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Electron](https://img.shields.io/badge/Electron-45-47848F?logo=electron&logoColor=white)](https://www.electronjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-Vite-3178C6?logo=typescript&logoColor=white)](https://vite.dev)
[![SQLite](https://img.shields.io/badge/SQLite-node%3Asqlite-003B57?logo=sqlite&logoColor=white)](https://nodejs.org/api/sqlite.html)
[![Claude Code](https://img.shields.io/badge/Claude%20Code-agent%20%2B%20MCP-D97757?logo=claude&logoColor=white)](https://docs.anthropic.com/en/docs/claude-code)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Last commit](https://img.shields.io/github/last-commit/Dasge97/ergo?label=last%20commit)](https://github.com/Dasge97/ergo/commits/main)

<img src="docs/img/portada.png" alt="The Ergo window. At the top, the title bar with the File, Edit, View and Agent menus, the search box and the Add button. On the left, navigation and the project tree. In the middle, the Today list grouped into To review, Overdue, Today and Done today, with one task selected. On the right, that task's details and the chat with the agent. At the bottom, the status bar." width="100%">

[![Install](https://img.shields.io/badge/Install-2ea44f?style=for-the-badge)](#installation)
&nbsp;
[![How it works](https://img.shields.io/badge/How%20it%20works-555?style=for-the-badge)](#how-it-works)
&nbsp;
[![Deploy](https://img.shields.io/badge/Deploy-0f6670?style=for-the-badge)](README_DEPLOY.md)

</div>

> The app itself is in Spanish. Screenshots and examples below show Spanish text.

## What it is for

Things to do turn up at any time and in any program: a call, an idea, a meeting someone mentions. If
writing them down takes effort, they get lost.

Ergo is the place to jot things down fast and know what is on today. You write in plain
language ("pidefacil: revisar pagos, llamar a Juan el viernes") and an agent turns it into tasks, events
or notes in the right project. You see them in a small window and confirm. Everything lives on a server,
so every PC sees the same data and reminders reach your phone even with all PCs off.

## What it does

- **A real work window:** title bar with menus, project tree, tabs, a list with columns, a details panel
  you edit in place, right-click menus, drag and drop, and a status bar.
- **Today:** tasks due today and overdue, today's agenda, what other Claude sessions have added, and the
  Shift + F2 notes still to review.
- **Projects:** each with its aliases, its tasks by status, its notes and its upcoming dates.
- **Calendar:** month and week. Click a day to add something to it, drag to change a date.
- **Notes:** Shift + F2 notes to review at the top, your notes and ideas below. And a search that finds anything.
- **Canvases:** infinite boards to think and organise, with titles, texts, lists, images, boxes and arrows.
  Each project has its card, which shows its open tasks and next event live. All your projects can live on
  the same canvas.
- **Chat with the agent**, always in view. It uses your PC's Claude Code with your subscription. It
  proposes and saves nothing until you confirm. Haiku by default, Sonnet or Opus when it needs to think more.
- **Shift + F2 from any program:** a small box that saves instantly. The agent then sorts it and the
  proposal waits for you on Today.
- **`organizador` MCP** for any Claude Code session on your PCs: it can add and read, and what it adds
  shows up on Today as new.
- **Reads your projects:** the agent can read the files in each project's folder to answer questions
  about it. It cannot change files or run commands.
- **Extensible entry types:** if you write something that fits no type, the agent proposes a new one.
  Once confirmed, every PC understands it.
- **Phone reminders** through ntfy: before each event, today's tasks in the morning, and an optional daily summary.
- Keyboard first: every button shows its shortcut on hover.
- Light and dark mode. Tray icon and starts with Windows.
- **Updates itself:** while you use it, a strip announces the new version with a button to reload or restart;
  with the window hidden it updates without asking. The version is in the status bar, and clicking it shows
  the changes in each version.

<p align="center"><img src="docs/img/lienzo.png" alt="Canvases screen: a canvas with the cards of the pidefacil, organizador and casa projects, each with its open tasks and next event; inside pidefacil, a Marketing box with a list; on the right, a loose box of ideas. In the right panel, a change made by a Claude session outside Ergo, with the View, OK and Undo buttons." width="100%"></p>

<div align="center">
<table>
<tr>
<td align="center"><img src="docs/img/propuestas.png" alt="Confirmation window with two pidefacil tasks proposed by the agent. Each has a type, text, project and date you can correct, and a box to include it." width="440"><br><sub>What the agent proposes, to correct and confirm</sub></td>
<td align="center"><img src="docs/img/calendario.png" alt="December calendar with events and tasks on their days, coloured by project" width="440"><br><sub>Calendar: drag to change a date</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/img/menu.png" alt="Right-click menu on a task: mark as done, start, change date, change project, edit, copy title and delete, each with its shortcut" width="440"><br><sub>Right-click on a task</sub></td>
<td align="center"><img src="docs/img/oscuro.png" alt="The pidefacil project in dark mode, with its grouped tasks and its notes and ideas on the right" width="440"><br><sub>Dark mode</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/img/apuntar-rapido.png" alt="Shift + F2 box with the text casa: comprar pilas mañana" width="440"><br><sub>Shift + F2 from any program</sub></td>
<td align="center"><img src="docs/img/tipos.png" alt="Settings, entry types: task, event, idea, note, project and question, with an example and what each one does" width="440"><br><sub>Entry types the agent understands</sub></td>
</tr>
</table>
</div>

## Installation

It is a personal app: everyone runs their own server, with a single user.

1. **The server.** Run the container with Docker behind an HTTPS proxy and create your user.
   Steps, phone reminders and backups are in [README_DEPLOY.md](README_DEPLOY.md) (in Spanish).
2. **The desktop app.** Put your server's address in `escritorio/src/sesion.cjs` and in
   `escritorio/package.json`, build the installer and publish it to your server (also in README_DEPLOY.md).
3. **On each PC.** Install [Claude Code](https://docs.anthropic.com/en/docs/claude-code) and run `claude` once
   to sign in. Download the installer from your site, run it (Windows warns that it is not signed:
   **More info → Run anyway**) and sign in. The app registers the PC and adds the `organizador` MCP to Claude Code.

**Ajustes → Aplicación** (Settings → App) shows whether everything is ready: version, connected PC, Claude Code session and MCP.

## Usage

| You type in the chat or with Shift + F2 | What it proposes |
|---|---|
| `pidefacil: revisar pagos, llamar a Juan el viernes` | Two tasks in pidefacil, the second due on Friday |
| `reunión: jueves a las 10 con Marta` | An event on Thursday at 10:00 |
| `idea: modo oscuro para el organizador` | An idea in the organizador project |
| `idea: proyecto nuevo app de recetas` | A new, empty project ready to use |
| `nota: la clave del wifi está debajo del router` | A standalone note |
| `marca como hecha la tarea de revisar pagos` | Marking that task as done |
| `¿qué tengo esta semana?` | Nothing: it answers by reading your data |
| `compra: leche, huevos y pan` | A new "compra" (shopping) type and its entries |
| `pidefacil: en el lienzo, añade a Marketing un cupón 2x1` | A text in the Marketing box of the pidefacil card |
| `en el lienzo, mete en Marketing: vídeo para TikTok` | Nothing yet: if two projects have a Marketing box, it asks which one |

| Shortcut | What it does |
|---|---|
| Shift+F2 | Add from any program |
| Ctrl+K | Search everything |
| Ctrl+N · Ctrl+Shift+N | New task in the list · new note |
| Ctrl+L | Write to the agent |
| ↑ ↓ · Enter · F2 | Move through the list · edit the selected row |
| Ctrl+Enter · Del · Ctrl+C | Mark done · delete · copy the title |
| Ctrl+1 to Ctrl+4 | Today, Calendar, Notes, Canvases |
| Ctrl+T (calendar) | Go to today |
| Ctrl+W · Ctrl+J | Close the tab · show or hide the right panel |

From any other Claude Code session you can say, for example, "add to Ergo that I need to
review this bug tomorrow". It is saved at once and shows up on Today as added by an agent.

## Configuration

Everything is changed in **Ajustes** (Settings) and applies to every PC:

| Tab | What you change |
|---|---|
| Agente | The rules the agent uses to understand your messages, in plain language |
| Tipos de apunte | The entry types it understands: name, what it saves, how you write it and what it does |
| Dispositivos | The PCs with access. Revoke one here |
| Avisos al móvil | Morning reminder time, default event reminder and daily summary |
| Aspecto | Light, dark or system |

Each project's folder is chosen on the project page, on each PC.

## How it works

```
PC                                                   server
┌──────────────────────────────┐                    ┌───────────────────────────────┐
│ App (Electron)               │  HTTPS + WebSocket  │ Ergo container                │
│  window = server's web app   │ ──────────────────▶ │  API, web, MCP at /mcp        │
│  Shift + F2 → notes          │                    │  SQLite + daily backup        │
│  chat → claude (stream-json) │ ── MCP (proposal) ▶ │                               │
│  notes classifier            │                    │ cron: avisos.py → ntfy        │
│                              │                    │        → phone                │
│ Any Claude Code session:     │ ── MCP (direct) ──▶ │                               │
│ "organizador" MCP            │                    └───────────────────────────────┘
└──────────────────────────────┘
```

- The desktop window loads the web app from the server. Screen improvements reach every PC without reinstalling.
- The chat starts Claude Code once and keeps it open. It passes the rules, today's date, the projects,
  the entry types and this PC's folders. It talks to the MCP with a **proposal** token: what it adds stays
  pending, and the web app opens the confirmation window as soon as it arrives.
- Other Claude sessions use a **direct** token: what they add is saved at once.
- On the canvases, the agent writes to a project's content by naming the project, never the canvas: Ergo
  knows where its card is and looks for boxes only inside it. Names must match exactly and, if two could fit,
  it asks. What an outside session does is highlighted on the canvas and can be undone.
- Shift + F2 notes are sorted by the first PC with the app open, with a Claude Code call that has no tools and returns JSON.
- Reminders are worked out by the server. A cron job on the server sends them to ntfy; the container holds no ntfy token.

The full design and decisions are in [PLAN.md](PLAN.md). The measurements taken before building are in
[pruebas/RESULTADOS.md](pruebas/RESULTADOS.md). Both are in Spanish.

## License

MIT. See [LICENSE](LICENSE).
