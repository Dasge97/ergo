// Límites de uso por IP para lo que es público (descargas del instalador).
// Ventana deslizante: se guardan las horas de cada petición y se cuentan las de la ventana.

export class Ventana {
  constructor(max, ms) {
    this.max = max;
    this.ms = ms;
    this.porClave = new Map(); // clave -> [momentos]
  }
  // Cuántos milisegundos faltan para poder seguir; 0 si se puede ya
  espera(clave, ahora = Date.now()) {
    const lista = (this.porClave.get(clave) ?? []).filter((t) => ahora - t < this.ms);
    this.porClave.set(clave, lista);
    return lista.length < this.max ? 0 : this.ms - (ahora - lista[0]);
  }
  anotar(clave, ahora = Date.now()) {
    const lista = this.porClave.get(clave) ?? [];
    lista.push(ahora);
    this.porClave.set(clave, lista);
  }
  limpiar(ahora = Date.now()) {
    for (const [k, lista] of this.porClave) {
      const vivas = lista.filter((t) => ahora - t < this.ms);
      if (vivas.length) this.porClave.set(k, vivas);
      else this.porClave.delete(k);
    }
  }
}

const HORA = 3600_000;
export function crearLimitesDescarga() {
  const ventanas = {
    ipHora: new Ventana(3, HORA), // instaladores por IP en una hora
    ipDia: new Ventana(10, 24 * HORA), // instaladores por IP en un día
    totalHora: new Ventana(100, HORA), // instaladores de todo el mundo en una hora
    pequenos: new Ventana(120, HORA), // latest.yml y .blockmap por IP en una hora
  };
  const enCurso = new Map(); // ip -> descargas abiertas
  const MAX_A_LA_VEZ = 2;
  setInterval(() => Object.values(ventanas).forEach((v) => v.limpiar()), 10 * 60_000).unref();

  return {
    // Devuelve null si se puede descargar, o los segundos de espera si no
    pedir(ip, esInstalador) {
      if (!esInstalador) {
        const e = ventanas.pequenos.espera(ip);
        if (e) return Math.ceil(e / 1000);
        ventanas.pequenos.anotar(ip);
        return null;
      }
      if ((enCurso.get(ip) ?? 0) >= MAX_A_LA_VEZ) return 60;
      const e = Math.max(ventanas.ipHora.espera(ip), ventanas.ipDia.espera(ip), ventanas.totalHora.espera('*'));
      if (e) return Math.ceil(e / 1000);
      ventanas.ipHora.anotar(ip);
      ventanas.ipDia.anotar(ip);
      ventanas.totalHora.anotar('*');
      return null;
    },
    empieza(ip) {
      enCurso.set(ip, (enCurso.get(ip) ?? 0) + 1);
    },
    termina(ip) {
      const n = (enCurso.get(ip) ?? 1) - 1;
      if (n > 0) enCurso.set(ip, n);
      else enCurso.delete(ip);
    },
  };
}
