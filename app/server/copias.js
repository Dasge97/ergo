// Copias de seguridad de la base de datos: una al día y se guardan 30.
import fs from 'node:fs';
import path from 'node:path';

const NOMBRE_OK = /^organizador-\d{4}-\d{2}-\d{2}\.db$/;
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

  // Si hoy aún no hay copia, la hace y borra las que sobran
  diaria() {
    try {
      const archivo = path.join(this.dir, `organizador-${new Date().toISOString().slice(0, 10)}.db`);
      if (fs.existsSync(archivo)) return null;
      this.db.exec(`VACUUM INTO '${archivo.replace(/'/g, "''")}'`);
      for (const f of this.archivos().slice(GUARDAR)) fs.rmSync(path.join(this.dir, f), { force: true });
      return path.basename(archivo);
    } catch (e) {
      console.error('No se ha podido hacer la copia diaria:', e.message);
      return null;
    }
  }
}
