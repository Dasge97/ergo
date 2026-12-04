// Base de datos SQLite del organizador (módulo node:sqlite, sin dependencias nativas).
import { DatabaseSync } from 'node:sqlite';

const ESQUEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS proyectos (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE COLLATE NOCASE,
  alias TEXT NOT NULL DEFAULT '[]',          -- JSON: lista de nombres cortos
  color TEXT NOT NULL DEFAULT '',
  estado TEXT NOT NULL DEFAULT 'activo',     -- activo, parado, cerrado
  planner TEXT NOT NULL DEFAULT '',          -- enlace opcional a un lienzo del planner
  creado TEXT NOT NULL,
  actualizado TEXT NOT NULL
);

-- Tipos de apunte que entiende el agente. base: tarea, evento, nota, proyecto, pregunta
CREATE TABLE IF NOT EXISTS tipos (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE COLLATE NOCASE,
  base TEXT NOT NULL,
  ejemplo TEXT NOT NULL DEFAULT '',
  descripcion TEXT NOT NULL DEFAULT '',
  fijo INTEGER NOT NULL DEFAULT 0,
  creado TEXT NOT NULL
);

-- origen: persona (a mano), chat (confirmado desde el chat), agente (sesión externa de Claude)
-- visto = 0 en lo apuntado por un agente: sale en la lista de novedades
CREATE TABLE IF NOT EXISTS tareas (
  id TEXT PRIMARY KEY,
  texto TEXT NOT NULL,
  proyecto_id TEXT REFERENCES proyectos(id) ON DELETE SET NULL,
  estado TEXT NOT NULL DEFAULT 'pendiente',  -- pendiente, en_curso, hecha
  fecha TEXT,                                -- fecha límite YYYY-MM-DD
  tipo TEXT NOT NULL DEFAULT 'tarea',
  origen TEXT NOT NULL DEFAULT 'persona',
  dispositivo_id TEXT,
  visto INTEGER NOT NULL DEFAULT 1,
  orden REAL NOT NULL DEFAULT 0,
  creado TEXT NOT NULL,
  actualizado TEXT NOT NULL,
  hecha_en TEXT
);
CREATE INDEX IF NOT EXISTS tareas_proyecto ON tareas(proyecto_id);
CREATE INDEX IF NOT EXISTS tareas_fecha ON tareas(fecha);

CREATE TABLE IF NOT EXISTS eventos (
  id TEXT PRIMARY KEY,
  titulo TEXT NOT NULL,
  inicio TEXT NOT NULL,                      -- YYYY-MM-DDTHH:MM, o YYYY-MM-DD si es todo el día
  fin TEXT,
  todo_dia INTEGER NOT NULL DEFAULT 0,
  proyecto_id TEXT REFERENCES proyectos(id) ON DELETE SET NULL,
  aviso_min INTEGER,                         -- minutos antes para el aviso al móvil; NULL sin aviso
  tipo TEXT NOT NULL DEFAULT 'evento',
  origen TEXT NOT NULL DEFAULT 'persona',
  dispositivo_id TEXT,
  visto INTEGER NOT NULL DEFAULT 1,
  creado TEXT NOT NULL,
  actualizado TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS eventos_inicio ON eventos(inicio);

-- Las ideas son notas con tipo 'idea'
CREATE TABLE IF NOT EXISTS notas (
  id TEXT PRIMARY KEY,
  texto TEXT NOT NULL,
  proyecto_id TEXT REFERENCES proyectos(id) ON DELETE SET NULL,
  tipo TEXT NOT NULL DEFAULT 'nota',
  origen TEXT NOT NULL DEFAULT 'persona',
  dispositivo_id TEXT,
  visto INTEGER NOT NULL DEFAULT 1,
  creado TEXT NOT NULL,
  actualizado TEXT NOT NULL
);

-- Lo escrito con Mayús + F2. estado: nueva, cogida, propuesta, hecha
CREATE TABLE IF NOT EXISTS bandeja (
  id TEXT PRIMARY KEY,
  texto TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'nueva',
  dispositivo_id TEXT,
  cogida_por TEXT,
  cogida_en TEXT,
  respuesta TEXT NOT NULL DEFAULT '',
  creado TEXT NOT NULL
);

-- Lo que prepara el agente y espera confirmación.
-- accion: apuntar, cambiar, borrar, crear_proyecto, crear_tipo. lote: un mensaje del chat o un apunte de la bandeja
CREATE TABLE IF NOT EXISTS propuestas (
  id TEXT PRIMARY KEY,
  lote TEXT NOT NULL,
  origen TEXT NOT NULL,                      -- chat, bandeja
  bandeja_id TEXT REFERENCES bandeja(id) ON DELETE CASCADE,
  dispositivo_id TEXT,
  accion TEXT NOT NULL,
  datos TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendiente',  -- pendiente, confirmada, descartada
  resultado TEXT,
  creado TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS propuestas_lote ON propuestas(lote);
CREATE INDEX IF NOT EXISTS propuestas_estado ON propuestas(estado);

-- Un registro por PC. Dos tokens: directo (sesiones externas de Claude) y propuesta (el chat)
CREATE TABLE IF NOT EXISTS dispositivos (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  token_propuesta_hash TEXT NOT NULL UNIQUE,
  turno TEXT,                                -- mensaje del chat en curso: lote de sus propuestas
  creado TEXT NOT NULL,
  ultimo_uso TEXT,
  anulado TEXT
);

CREATE TABLE IF NOT EXISTS carpetas (
  proyecto_id TEXT NOT NULL REFERENCES proyectos(id) ON DELETE CASCADE,
  dispositivo_id TEXT NOT NULL REFERENCES dispositivos(id) ON DELETE CASCADE,
  ruta TEXT NOT NULL,
  PRIMARY KEY (proyecto_id, dispositivo_id)
);

CREATE TABLE IF NOT EXISTS ajustes (
  clave TEXT PRIMARY KEY,
  valor TEXT NOT NULL
);

-- Avisos al móvil ya enviados (clave única por aviso)
CREATE TABLE IF NOT EXISTS avisos_enviados (
  clave TEXT PRIMARY KEY,
  enviado TEXT NOT NULL
);

-- Lienzos infinitos (adaptados del planner). Ver lienzos.js
CREATE TABLE IF NOT EXISTS lienzos (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  estilo TEXT NOT NULL DEFAULT '{}',
  creado TEXT NOT NULL,
  actualizado TEXT NOT NULL
);
-- tipo: titulo, texto, lista, imagen, conjunto, punto. Un conjunto con proyecto_id es la tarjeta de ese proyecto
CREATE TABLE IF NOT EXISTS lienzo_elementos (
  id TEXT PRIMARY KEY,
  lienzo_id TEXT NOT NULL REFERENCES lienzos(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL,
  padre_id TEXT,
  proyecto_id TEXT REFERENCES proyectos(id) ON DELETE SET NULL,
  x REAL NOT NULL,
  y REAL NOT NULL,
  w REAL NOT NULL,
  h REAL NOT NULL,
  datos TEXT NOT NULL,
  estilo TEXT NOT NULL DEFAULT '{}',
  z INTEGER NOT NULL DEFAULT 0,
  creado TEXT NOT NULL,
  actualizado TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS lienzo_elementos_lienzo ON lienzo_elementos(lienzo_id);
-- un proyecto tiene como mucho una tarjeta entre todos los lienzos
CREATE UNIQUE INDEX IF NOT EXISTS lienzo_elementos_proyecto ON lienzo_elementos(proyecto_id) WHERE proyecto_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS lienzo_conexiones (
  id TEXT PRIMARY KEY,
  lienzo_id TEXT NOT NULL REFERENCES lienzos(id) ON DELETE CASCADE,
  desde TEXT NOT NULL,
  hasta TEXT NOT NULL,
  texto TEXT NOT NULL DEFAULT '',
  flecha INTEGER NOT NULL DEFAULT 1,
  estilo TEXT NOT NULL DEFAULT '{}',
  creado TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS lienzo_conexiones_lienzo ON lienzo_conexiones(lienzo_id);
-- Lo que hacen en un lienzo las sesiones de Claude de fuera de Ergo: se marca como novedad y se puede deshacer.
-- paso: { el: [[id, fila de antes o null]], cx: [[id, fila de antes o null]] }
CREATE TABLE IF NOT EXISTS lienzo_novedades (
  id TEXT PRIMARY KEY,
  lienzo_id TEXT NOT NULL REFERENCES lienzos(id) ON DELETE CASCADE,
  dispositivo_id TEXT,
  resumen TEXT NOT NULL,
  paso TEXT NOT NULL,
  visto INTEGER NOT NULL DEFAULT 0,
  creado TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS lienzo_novedades_lienzo ON lienzo_novedades(lienzo_id);
`;

export function abrirBase(ruta) {
  const db = new DatabaseSync(ruta);
  db.exec(ESQUEMA);
  // Versión 2: notas dentro de cada tarea (panel de detalle)
  const columnas = db.prepare('PRAGMA table_info(tareas)').all().map((c) => c.name);
  if (!columnas.includes('notas')) db.exec("ALTER TABLE tareas ADD COLUMN notas TEXT NOT NULL DEFAULT ''");
  // Versión 3: plantilla de proyecto (ya sin uso: la sustituyeron los diagramas de la versión 4)
  const deProyectos = db.prepare('PRAGMA table_info(proyectos)').all().map((c) => c.name);
  if (!deProyectos.includes('plantilla')) db.exec("ALTER TABLE proyectos ADD COLUMN plantilla TEXT NOT NULL DEFAULT ''");
  // Versión 4: lo último que se dibujó de cada proyecto con diagramas (resumen, Mermaid de cada diagrama, decisiones, notas)
  if (!deProyectos.includes('diagramas')) db.exec("ALTER TABLE proyectos ADD COLUMN diagramas TEXT NOT NULL DEFAULT ''");
  return db;
}
