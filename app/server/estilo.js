// Aspecto de lienzos, elementos y flechas. Solo se guardan valores de estas listas;
// los colores son nombres de la paleta, y la web los traduce a su tono en modo claro u oscuro.
export const PALETA = ['gris', 'rojo', 'naranja', 'amarillo', 'verde', 'turquesa', 'azul', 'morado', 'rosa'];

const REGLAS = {
  elemento: {
    fondo: [...PALETA, 'blanco', 'ninguno'],
    borde: [...PALETA, 'ninguno'],
    grosor: [0, 1, 2, 4],
    linea: ['continua', 'discontinua', 'puntos'],
    color: PALETA,
    letra: ['sans', 'serif', 'mono', 'mano'],
    tamano: ['p', 'm', 'g', 'xg'],
    alinear: ['izq', 'centro', 'der'],
  },
  conexion: {
    color: PALETA,
    grosor: [1, 2, 3, 5],
    linea: ['continua', 'discontinua', 'puntos'],
    forma: ['recta', 'curva', 'angulo'],
    puntas: ['ninguna', 'fin', 'ambas'],
  },
  lienzo: {
    fondo: [...PALETA, 'blanco'],
    patron: ['puntos', 'cuadricula', 'liso'],
  },
};

// Mezcla un estilo con cambios. Un valor null quita esa propiedad. Lo desconocido se ignora.
export function mezclarEstilo(que, actual = {}, cambios = {}) {
  const reglas = REGLAS[que];
  const out = {};
  for (const [k, v] of Object.entries({ ...actual, ...(cambios ?? {}) })) {
    if (v === null || v === undefined || !reglas[k]) continue;
    if (reglas[k].includes(v)) out[k] = v;
  }
  return out;
}
