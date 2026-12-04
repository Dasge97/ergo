// Plantillas para dibujar un proyecto entero en su tarjeta del lienzo (organizador_lienzo_representar).
// Cada proyecto usa una plantilla. Cada sección tiene su sitio, su orden y su aspecto fijos: el servidor los
// coloca y el agente solo rellena el texto. Así todos los proyectos se ven igual y nada queda suelto.
// Tipos de sección:
//   texto       un texto corto (máx. `max` caracteres)
//   lista       una lista (máx. `max` elementos de hasta 160 caracteres)
//   partes      piezas del proyecto: { clave, nombre, que_hace, estado } (máx. `max`)
//   relaciones  flechas entre partes: { desde, hasta, texto } (por clave de parte; no tiene caja propia)
//   enlaces     { texto, url } (máx. `max`)
// Todas terminan con «Notas sueltas»: el único sitio para lo que no encaja en ninguna sección.

export const ESTADOS_PARTE = ['hecho', 'en marcha', 'pendiente', 'parado'];

const NOTAS = { clave: 'notas', titulo: 'Notas sueltas', tipo: 'lista', max: 8, ayuda: 'Lo que no encaja en ninguna otra sección' };

export const PLANTILLAS = {
  software: {
    nombre: 'Software',
    para: 'Aplicaciones, webs, herramientas y librerías',
    secciones: [
      { clave: 'resumen', titulo: 'Resumen', tipo: 'texto', max: 300, ayuda: 'Qué es y para quién, en una o dos frases' },
      { clave: 'objetivos', titulo: 'Objetivos', tipo: 'lista', max: 6, ayuda: 'Qué tiene que conseguir' },
      { clave: 'partes', titulo: 'Partes', tipo: 'partes', max: 9, ayuda: 'Piezas principales: servidor, web, app, base de datos…' },
      { clave: 'relaciones', titulo: 'Relaciones', tipo: 'relaciones', max: 12, ayuda: 'Qué parte usa o depende de cuál' },
      { clave: 'tecnologia', titulo: 'Tecnología', tipo: 'lista', max: 8, ayuda: 'Lenguajes, frameworks y servicios' },
      { clave: 'decisiones', titulo: 'Decisiones', tipo: 'lista', max: 8, ayuda: 'Decisiones tomadas y por qué, en una línea' },
      { clave: 'enlaces', titulo: 'Enlaces', tipo: 'enlaces', max: 6, ayuda: 'Repositorio, web, documentación' },
      NOTAS,
    ],
  },
  negocio: {
    nombre: 'Negocio',
    para: 'Productos y negocios: quién paga, por qué y cómo llega',
    secciones: [
      { clave: 'resumen', titulo: 'Resumen', tipo: 'texto', max: 300, ayuda: 'Qué es y para quién, en una o dos frases' },
      { clave: 'clientes', titulo: 'Clientes', tipo: 'lista', max: 6, ayuda: 'A quién va dirigido' },
      { clave: 'oferta', titulo: 'Qué les ofrece', tipo: 'lista', max: 6, ayuda: 'El valor para el cliente' },
      { clave: 'canales', titulo: 'Canales', tipo: 'lista', max: 6, ayuda: 'Cómo llega a los clientes' },
      { clave: 'economia', titulo: 'Ingresos y costes', tipo: 'lista', max: 8, ayuda: 'De dónde viene el dinero y en qué se va' },
      { clave: 'metricas', titulo: 'Métricas', tipo: 'lista', max: 6, ayuda: 'Qué se mide para saber si va bien' },
      { clave: 'decisiones', titulo: 'Decisiones', tipo: 'lista', max: 8, ayuda: 'Decisiones tomadas y por qué, en una línea' },
      NOTAS,
    ],
  },
  investigacion: {
    nombre: 'Investigación o personal',
    para: 'Estudios, investigaciones y proyectos personales',
    secciones: [
      { clave: 'objetivo', titulo: 'Objetivo', tipo: 'texto', max: 300, ayuda: 'Qué se quiere saber o conseguir' },
      { clave: 'hallazgos', titulo: 'Hallazgos', tipo: 'lista', max: 8, ayuda: 'Lo que ya se sabe' },
      { clave: 'fuentes', titulo: 'Fuentes', tipo: 'enlaces', max: 8, ayuda: 'De dónde sale' },
      { clave: 'dudas', titulo: 'Dudas abiertas', tipo: 'lista', max: 6, ayuda: 'Lo que falta por resolver' },
      { clave: 'decisiones', titulo: 'Decisiones', tipo: 'lista', max: 8, ayuda: 'Decisiones tomadas y por qué, en una línea' },
      NOTAS,
    ],
  },
};

// Texto para el agente: las plantillas con sus secciones
export function textoPlantillas() {
  const out = ['Plantillas para dibujar un proyecto en su tarjeta (organizador_lienzo_representar):'];
  for (const [clave, p] of Object.entries(PLANTILLAS)) {
    out.push('', `- ${clave}: ${p.nombre}. ${p.para}.`);
    for (const s of p.secciones) {
      const forma = {
        texto: `texto, máx. ${s.max} caracteres`,
        lista: `lista de textos, máx. ${s.max}`,
        partes: `lista de { clave, nombre, que_hace, estado (${ESTADOS_PARTE.join(', ')}) }, máx. ${s.max}`,
        relaciones: `lista de { desde, hasta, texto } con claves de partes, máx. ${s.max}`,
        enlaces: `lista de { texto, url }, máx. ${s.max}`,
      }[s.tipo];
      out.push(`    ${s.clave} · ${s.titulo}: ${s.ayuda}. (${forma})`);
    }
  }
  out.push('', 'Todas las secciones son opcionales: la que no se da no se dibuja. No hay otras claves.');
  return out.join('\n');
}
