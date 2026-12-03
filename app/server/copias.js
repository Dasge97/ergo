// Copias de seguridad de la base de datos: una al día (se guardan 30) y una antes de recuperar un lienzo.
// Un lienzo se puede recuperar tal como estaba en cualquiera de ellas.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ErrorOrg } from './modelo.js';

const NOMBRE_OK = /^organizador-[0-9T-]+(-antes)?\.db$/;
const GUARDAR = 30;

export class Copias {
  constructor(db, dir) {
    this.db = db;
    this.dir = path.join(dir, 'copias');
    fs.mkdirSync(this.dir, { recursive: true });
  }

  archivos() {
    return fs.readdirSync(this.dir).filter((f) => NOMBRE_OK.test(f)).sort().reverse();
  }

  crear(sufijo = '') {
    const marca = sufijo ? new Date().toISOString().slice(0, 19).replace(/:/g, '-') : new Date().toISOString().slice(0, 10);
    const archivo = path.join(this.dir, `organizador-${marca}${sufijo}.db`);
    if (fs.existsSync(archivo)) return null;
    this.db.exec(`VACUUM INTO '${archivo.replace(/'/g, "''")}'`);
    for (const f of this.archivos().slice(GUARDAR)) fs.rmSync(path.join(this.dir, f), { force: true });
    return path.basename(archivo);
  }

  // Si hoy aún no hay copia, la hace y borra las que sobran
  diaria() {
    try {
      return this.crear();
    } catch (e) {
      console.error('No se ha podido hacer la copia diaria:', e.message);
      return null;
    }
  }

  // Copias en las que existe un lienzo, de la más nueva a la más vieja
  deLienzo(lid) {
    const out = [];
    for (const archivo of this.archivos()) {
      try {
        const db = new DatabaseSync(path.join(this.dir, archivo), { readOnly: true });
        const tiene = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'lienzos'").get();
        const l = tiene && db.prepare('SELECT nombre FROM lienzos WHERE id = ?').get(lid);
        const n = l ? db.prepare('SELECT COUNT(*) AS n FROM lienzo_elementos WHERE lienzo_id = ?').get(lid).n : 0;
        db.close();
        if (l) {
          const st = fs.statSync(path.join(this.dir, archivo));
          out.push({ archivo, fecha: st.mtime.toISOString(), elementos: n, antes: archivo.endsWith('-antes.db') });
        }
      } catch {
        /* copia ilegible: se salta */
      }
    }
    return out;
  }

  // Sustituye el contenido de un lienzo por el que tenía en una copia. Antes hace una copia del estado actual.
  // Las tarjetas vuelven a ser de su proyecto si el proyecto sigue existiendo y no tiene tarjeta en otro lienzo.
  recuperar(lid, archivo) {
    if (!NOMBRE_OK.test(archivo) || !fs.existsSync(path.join(this.dir, archivo))) throw new ErrorOrg(404, 'esa copia no existe');
    const copia = new DatabaseSync(path.join(this.dir, archivo), { readOnly: true });
    const lienzo = copia.prepare('SELECT * FROM lienzos WHERE id = ?').get(lid);
    if (!lienzo) {
      copia.close();
      throw new ErrorOrg(404, 'ese lienzo no está en la copia');
    }
    const elementos = copia.prepare('SELECT * FROM lienzo_elementos WHERE lienzo_id = ?').all(lid);
    const conexiones = copia.prepare('SELECT * FROM lienzo_conexiones WHERE lienzo_id = ?').all(lid);
    copia.close();

    this.crear('-antes');
    const db = this.db;
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare('DELETE FROM lienzo_conexiones WHERE lienzo_id = ?').run(lid);
      db.prepare('DELETE FROM lienzo_elementos WHERE lienzo_id = ?').run(lid);
      const proyectoLibre = (pid) =>
        pid && db.prepare('SELECT 1 FROM proyectos WHERE id = ?').get(pid) && !db.prepare('SELECT 1 FROM lienzo_elementos WHERE proyecto_id = ?').get(pid) ? pid : null;
      const ins = db.prepare(`INSERT INTO lienzo_elementos (id, lienzo_id, tipo, padre_id, proyecto_id, x, y, w, h, datos, estilo, z, creado, actualizado)
                              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
      for (const e of elementos) {
        // un elemento que ahora está en otro lienzo no se toca
        if (db.prepare('SELECT 1 FROM lienzo_elementos WHERE id = ?').get(e.id)) continue;
        ins.run(e.id, lid, e.tipo, e.padre_id, proyectoLibre(e.proyecto_id), e.x, e.y, e.w, e.h, e.datos, e.estilo ?? '{}', e.z, e.creado, e.actualizado);
      }
      const insCx = db.prepare(`INSERT OR IGNORE INTO lienzo_conexiones (id, lienzo_id, desde, hasta, texto, flecha, estilo, creado)
                                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
      for (const c of conexiones) insCx.run(c.id, lid, c.desde, c.hasta, c.texto, c.flecha, c.estilo ?? '{}', c.creado);
      db.prepare('UPDATE lienzos SET estilo = ?, actualizado = ? WHERE id = ?').run(lienzo.estilo ?? '{}', new Date().toISOString(), lid);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    return { elementos: elementos.length, conexiones: conexiones.length };
  }
}
