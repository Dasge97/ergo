// Diagramas de un proyecto en su tarjeta del lienzo (organizador_lienzo_representar).
// El agente escribe cada diagrama en Mermaid (solo diagramas de flujo, con un vocabulario fijo) y Ergo lo convierte en
// cajas y flechas del lienzo, colocadas por capas siguiendo las flechas. Cada tipo de pieza tiene siempre su color.
//
// Vocabulario (lo demás se rechaza diciendo qué arreglar):
//   flowchart LR | TB                 primera línea: de izquierda a derecha o de arriba abajo
//   id[Texto]                         componente: servicio, web, app
//   id[(Texto)]                       base de datos o almacenamiento
//   id([Texto])                       persona o usuario
//   id{{Texto}}                       servicio externo
//   id[/Texto/]                       cola o proceso en segundo plano
//   subgraph id [Título] … end        grupo (un solo nivel)
//   A --> B, A -->|texto| B, A -- texto --> B    flecha (con texto)
//   A --- B                           línea sin punta
//   A -.-> B                          flecha discontinua (opcional, asíncrono)
//   A ==> B                           flecha gruesa (el camino principal)
//   %% comentario

export const TIPOS_PIEZA = {
  componente: { nombre: 'componente', estilo: { fondo: 'azul', borde: 'azul', grosor: 2 } },
  datos: { nombre: 'datos', estilo: { fondo: 'verde', borde: 'verde', grosor: 2 } },
  persona: { nombre: 'persona', estilo: { fondo: 'naranja', borde: 'naranja', grosor: 2 } },
  externo: { nombre: 'servicio externo', estilo: { fondo: 'morado', borde: 'morado', grosor: 2, linea: 'discontinua' } },
  cola: { nombre: 'cola o proceso', estilo: { fondo: 'amarillo', borde: 'amarillo', grosor: 2, linea: 'puntos' } },
};
export const DIAGRAMAS = [
  { clave: 'arquitectura', titulo: 'Arquitectura' },
  { clave: 'flujo', titulo: 'Flujo principal' },
  { clave: 'datos', titulo: 'Datos' },
];
export const LEYENDA ='Colores: azul, componente · verde, datos · naranja, persona · morado, servicio externo · amarillo, cola o proceso';

const FORMAS = [
  ['[(', ')]', 'datos'],
  ['([', '])', 'persona'],
  ['{{', '}}', 'externo'],
  ['[/', '/]', 'cola'],
  ['[', ']', 'componente'],
];
const LIMITES = { nodos: 30, flechas: 45, grupos: 8, texto: 60, etiqueta: 40 };

export class ErrorDiagrama extends Error {}
const fallo = (linea, m) => new ErrorDiagrama(`línea ${linea}: ${m}`);
const quitarComillas = (t) => String(t ?? '').trim().replace(/^"(.*)"$/, '$1').replace(/<br\s*\/?>/gi, ' ').trim();

// Lee un diagrama de flujo de Mermaid. Devuelve { direccion, nodos, grupos, flechas } o lanza ErrorDiagrama.
export function leerMermaid(fuente) {
  const lineas = String(fuente ?? '').replace(/\r/g, '').split('\n');
  const nodos = new Map(); // id → { id, texto, tipo, grupo, orden }
  const grupos = new Map(); // id → { id, titulo }
  const flechas = [];
  let direccion = null;
  let grupo = null;
  // Una pieza va al grupo donde se escribe con su texto o sola en una línea; si no, al de donde se nombra por primera vez
  const tocar = (id, n, def, sola) => {
    let x = nodos.get(id);
    if (!x) {
      if (nodos.size >= LIMITES.nodos) throw fallo(n, `como mucho ${LIMITES.nodos} piezas por diagrama: agrupa o quita detalle`);
      x = { id, texto: id, tipo: 'componente', grupo, orden: nodos.size, definido: false };
      nodos.set(id, x);
    }
    if (def) {
      if (x.definido && (x.texto !== def.texto || x.tipo !== def.tipo)) throw fallo(n, `«${id}» está definido dos veces con textos o formas distintos`);
      if (def.texto.length > LIMITES.texto) throw fallo(n, `el texto de «${id}» tiene ${def.texto.length} caracteres; como mucho ${LIMITES.texto}`);
      Object.assign(x, def, { definido: true });
    }
    if (grupo && (def || sola)) x.grupo = grupo;
    return x;
  };
  // Una pieza al principio de `s`: id y, si la hay, su forma con el texto
  const leerNodo = (s, n) => {
    const m = s.match(/^\s*([A-Za-z][A-Za-z0-9_]*)/);
    if (!m) throw fallo(n, `se esperaba el id de una pieza en «${s.trim().slice(0, 40)}»`);
    let resto = s.slice(m[0].length);
    const id = m[1];
    if (id.length > 40) throw fallo(n, `el id «${id.slice(0, 20)}…» es muy largo: como mucho 40 caracteres`);
    for (const [abre, cierra, tipo] of FORMAS) {
      if (!resto.startsWith(abre)) continue;
      const fin = resto.indexOf(cierra, abre.length);
      if (fin < 0) throw fallo(n, `falta cerrar «${abre}» de «${id}» con «${cierra}»`);
      const texto = quitarComillas(resto.slice(abre.length, fin));
      if (!texto) throw fallo(n, `«${id}» no tiene texto`);
      return { id, def: { texto, tipo }, resto: resto.slice(fin + cierra.length) };
    }
    if (/^\s*[([{>]/.test(resto)) throw fallo(n, `forma no admitida en «${id}». Usa [ ], [( )], ([ ]), {{ }} o [/ /]`);
    return { id, def: null, resto };
  };
  // Una flecha al principio de `s`
  const leerFlecha = (s) => {
    const conTexto = [
      [/^\s*--\s+([^|]+?)\s+-->\s*/, { punta: true }],
      [/^\s*--\s+([^|]+?)\s+---\s*/, { punta: false }],
      [/^\s*==\s+(.+?)\s+==>\s*/, { punta: true, gruesa: true }],
      [/^\s*-\.\s+(.+?)\s+\.->\s*/, { punta: true, discontinua: true }],
    ];
    for (const [re, tipo] of conTexto) {
      const m = s.match(re);
      if (m) return { ...tipo, texto: quitarComillas(m[1]), resto: s.slice(m[0].length) };
    }
    const m = s.match(/^\s*(-->|---|-\.->|==>)\s*(?:\|([^|]*)\|\s*)?/);
    if (!m) return null;
    const tipo = { '-->': { punta: true }, '---': { punta: false }, '-.->': { punta: true, discontinua: true }, '==>': { punta: true, gruesa: true } }[m[1]];
    return { ...tipo, texto: quitarComillas(m[2] ?? ''), resto: s.slice(m[0].length) };
  };

  lineas.forEach((bruta, i) => {
    const n = i + 1;
    const l = bruta.replace(/%%.*$/, '').trim();
    if (!l) return;
    if (!direccion) {
      const m = l.match(/^(flowchart|graph)\s+(LR|RL|TB|TD|BT)\s*;?$/i);
      if (!m) throw fallo(n, 'la primera línea tiene que ser «flowchart LR» o «flowchart TB»');
      direccion = /LR|RL/i.test(m[2]) ? 'LR' : 'TB';
      return;
    }
    for (const sentencia of l.split(';').map((x) => x.trim()).filter(Boolean)) {
      if (/^(classDef|class|style|linkStyle|click)\b/.test(sentencia)) throw fallo(n, 'colores, clases y estilos no se escriben: los pone Ergo según el tipo de pieza');
      if (/^direction\b/.test(sentencia)) continue;
      const sub = sentencia.match(/^subgraph\s+(.+)$/);
      if (sub) {
        if (grupo) throw fallo(n, 'un grupo no puede ir dentro de otro');
        if (grupos.size >= LIMITES.grupos) throw fallo(n, `como mucho ${LIMITES.grupos} grupos`);
        const conId = sub[1].match(/^([A-Za-z][A-Za-z0-9_]*)\s*\[\s*(.+?)\s*\]$/);
        const titulo = quitarComillas(conId ? conId[2] : sub[1]);
        const id = conId ? conId[1] : titulo.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `g${grupos.size}`;
        if (grupos.has(id)) throw fallo(n, `el grupo «${id}» ya existe`);
        grupos.set(id, { id, titulo: titulo.slice(0, LIMITES.texto) });
        grupo = id;
        continue;
      }
      if (sentencia === 'end') {
        if (!grupo) throw fallo(n, '«end» sin «subgraph»');
        grupo = null;
        continue;
      }
      if (sentencia.includes('&')) throw fallo(n, 'no uses «&»: escribe una flecha por línea');
      let { id, def, resto } = leerNodo(sentencia, n);
      tocar(id, n, def, !resto.trim());
      while (resto.trim()) {
        const f = leerFlecha(resto);
        if (!f) throw fallo(n, `no entiendo «${resto.trim().slice(0, 40)}». Las flechas son -->, ---, -.-> o ==>`);
        if (f.texto.length > LIMITES.etiqueta) throw fallo(n, `el texto de la flecha tiene ${f.texto.length} caracteres; como mucho ${LIMITES.etiqueta}`);
        const siguiente = leerNodo(f.resto, n);
        tocar(siguiente.id, n, siguiente.def, false);
        if (flechas.length >= LIMITES.flechas) throw fallo(n, `como mucho ${LIMITES.flechas} flechas por diagrama`);
        if (siguiente.id !== id) flechas.push({ desde: id, hasta: siguiente.id, texto: f.texto, punta: f.punta, discontinua: !!f.discontinua, gruesa: !!f.gruesa });
        id = siguiente.id;
        resto = siguiente.resto;
      }
    }
  });
  if (!direccion) throw new ErrorDiagrama('el diagrama está vacío: empieza por «flowchart LR»');
  if (grupo) throw new ErrorDiagrama('falta un «end» para cerrar el último «subgraph»');
  if (!nodos.size) throw new ErrorDiagrama('el diagrama no tiene piezas');
  return { direccion, nodos: [...nodos.values()], grupos: [...grupos.values()], flechas };
}

// ---------- colocación por capas ----------
const NODO_W = 180;
const HUECO_CAPA = 140; // entre capas: sitio para el texto de las flechas
const HUECO = 24; // entre piezas de una misma capa
const HUECO_BANDA = 32; // entre grupos
const CAB_GRUPO = 56; // cabecera de una caja de grupo
const PAD = 20;
const altoNodo = (t) => {
  const porLinea = Math.floor((NODO_W - 34) / 7.6);
  const n = String(t).split(/\s+/).reduce((acc, w) => {
    const ultima = acc[acc.length - 1];
    if (ultima !== undefined && (ultima + ' ' + w).length <= porLinea) acc[acc.length - 1] = `${ultima} ${w}`;
    else acc.push(w);
    return acc;
  }, []).length;
  return Math.max(1, n) * 23 + 30;
};

// Coloca un diagrama: capas siguiendo las flechas; cada grupo en su franja. Devuelve medidas relativas al diagrama.
export function maquetar(g) {
  const ids = g.nodos.map((n) => n.id);
  const sal = new Map(ids.map((id) => [id, []]));
  const ent = new Map(ids.map((id) => [id, []]));
  // sin ciclos: se ignoran las flechas que vuelven atrás (búsqueda en profundidad en el orden del texto)
  const estado = new Map();
  const atras = new Set();
  const visitar = (v) => {
    estado.set(v, 1);
    for (const f of g.flechas.filter((x) => x.desde === v)) {
      const e = estado.get(f.hasta);
      if (e === 1) atras.add(f);
      else if (!e) visitar(f.hasta);
    }
    estado.set(v, 2);
  };
  for (const id of ids) if (!estado.get(id)) visitar(id);
  for (const f of g.flechas) {
    if (atras.has(f)) continue;
    sal.get(f.desde).push(f.hasta);
    ent.get(f.hasta).push(f.desde);
  }
  // capa = camino más largo desde una pieza sin entradas
  const capa = new Map();
  const calcular = (v, pila = new Set()) => {
    if (capa.has(v)) return capa.get(v);
    pila.add(v);
    const c = Math.max(0, ...ent.get(v).filter((u) => !pila.has(u)).map((u) => calcular(u, pila) + 1));
    pila.delete(v);
    capa.set(v, c);
    return c;
  };
  ids.forEach((id) => calcular(id));
  // una pieza sin entradas va justo antes de la más lejana a la que apunta, no siempre en la primera capa;
  // después se recalcula el resto (sus flechas siguen yendo hacia delante)
  const fuentes = ids.filter((id) => !ent.get(id).length && sal.get(id).length);
  if (fuentes.length) {
    const nuevas = new Map(fuentes.map((id) => [id, Math.max(0, ...sal.get(id).map((v) => capa.get(v) - 1))]));
    capa.clear();
    for (const [id, c] of nuevas) capa.set(id, c);
    ids.forEach((id) => calcular(id));
  }
  const primera = Math.min(...capa.values());
  if (primera) for (const [id, c] of capa) capa.set(id, c - primera);
  const nCapas = Math.max(...capa.values()) + 1;

  // franjas: una por grupo y una por cada tramo de piezas sueltas, en el orden en que aparecen
  const franjas = [];
  const franjaDe = new Map();
  for (const n of g.nodos) {
    const k = n.grupo ?? '';
    if (!franjaDe.has(k)) {
      franjaDe.set(k, franjas.length);
      franjas.push({ grupo: n.grupo, capas: Array.from({ length: nCapas }, () => []) });
    }
    franjas[franjaDe.get(k)].capas[capa.get(n.id)].push(n.id);
  }
  // orden dentro de cada capa: el centro de sus entradas, para cruzar menos flechas (dos pasadas)
  // posición = franja y lugar en la capa
  const pos = new Map();
  const numerar = (fi, lista) => lista.forEach((id, k) => pos.set(id, fi * 1000 + k * 10));
  franjas.forEach((fr, fi) => fr.capas.forEach((lista) => numerar(fi, lista)));
  const media = (id) => {
    const e = ent.get(id);
    return e.length ? e.reduce((s, u) => s + pos.get(u), 0) / e.length : pos.get(id);
  };
  for (let pasada = 0; pasada < 2; pasada++) {
    for (let c = 1; c < nCapas; c++) {
      franjas.forEach((fr, fi) => {
        fr.capas[c].sort((a, b) => media(a) - media(b));
        numerar(fi, fr.capas[c]);
      });
    }
  }

  const medida = new Map(g.nodos.map((n) => [n.id, { w: NODO_W, h: altoNodo(n.texto) }]));
  const salida = { nodos: new Map(), grupos: new Map(), ancho: 0, alto: 0 };
  if (g.direccion === 'LR') {
    // capas en columnas; franjas una debajo de otra
    let y = 0;
    for (const fr of franjas) {
      const conCaja = !!fr.grupo;
      const alto = Math.max(...fr.capas.map((l) => l.reduce((s, id) => s + medida.get(id).h, 0) + Math.max(0, l.length - 1) * HUECO));
      const arriba = y + (conCaja ? CAB_GRUPO : 0);
      let minX = Infinity;
      let maxX = 0;
      fr.capas.forEach((lista, c) => {
        const altoCapa = lista.reduce((s, id) => s + medida.get(id).h, 0) + Math.max(0, lista.length - 1) * HUECO;
        let yy = arriba + (alto - altoCapa) / 2;
        const x = PAD + c * (NODO_W + HUECO_CAPA);
        for (const id of lista) {
          const m = medida.get(id);
          salida.nodos.set(id, { x, y: yy, w: m.w, h: m.h });
          yy += m.h + HUECO;
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x + m.w);
        }
      });
      const altoFranja = alto + (conCaja ? CAB_GRUPO + PAD : 0);
      if (conCaja) salida.grupos.set(fr.grupo, { x: minX - PAD, y, w: maxX - minX + 2 * PAD, h: altoFranja });
      y += altoFranja + HUECO_BANDA;
    }
    salida.alto = y - HUECO_BANDA;
    salida.ancho = PAD * 2 + nCapas * NODO_W + (nCapas - 1) * HUECO_CAPA;
  } else {
    // capas en filas; franjas una al lado de otra
    const altoCapa = Array.from({ length: nCapas }, (_, c) => Math.max(0, ...franjas.flatMap((fr) => fr.capas[c].map((id) => medida.get(id).h))));
    const yCapa = [];
    let yy = franjas.some((fr) => fr.grupo) ? CAB_GRUPO : 0;
    for (let c = 0; c < nCapas; c++) {
      yCapa.push(yy);
      yy += altoCapa[c] + 90;
    }
    let x = 0;
    for (const fr of franjas) {
      const conCaja = !!fr.grupo;
      const ancho = Math.max(...fr.capas.map((l) => l.length * NODO_W + Math.max(0, l.length - 1) * HUECO));
      const izq = x + (conCaja ? PAD : 0);
      let primera = Infinity;
      let ultima = 0;
      fr.capas.forEach((lista, c) => {
        const anchoCapa = lista.length * NODO_W + Math.max(0, lista.length - 1) * HUECO;
        let xx = izq + (ancho - anchoCapa) / 2;
        for (const id of lista) {
          const m = medida.get(id);
          salida.nodos.set(id, { x: xx, y: yCapa[c], w: m.w, h: m.h });
          xx += m.w + HUECO;
          primera = Math.min(primera, c);
          ultima = Math.max(ultima, c);
        }
      });
      const anchoFranja = ancho + (conCaja ? 2 * PAD : 0);
      if (conCaja) salida.grupos.set(fr.grupo, { x, y: yCapa[primera] - CAB_GRUPO, w: anchoFranja, h: yCapa[ultima] + altoCapa[ultima] + PAD - (yCapa[primera] - CAB_GRUPO) });
      x += anchoFranja + HUECO_BANDA;
    }
    salida.ancho = x - HUECO_BANDA;
    salida.alto = yy - 90;
  }
  return salida;
}

// Guía para el agente (organizador_lienzo_diagramas)
export function textoDiagramas() {
  return `Diagramas de un proyecto (organizador_lienzo_representar). Se escriben en Mermaid, solo diagramas de flujo, con este vocabulario:

flowchart LR            primera línea (LR: de izquierda a derecha; TB: de arriba abajo)
id[Texto]               componente: servicio, web, app
id[(Texto)]             base de datos o almacenamiento
id([Texto])             persona o usuario
id{{Texto}}             servicio externo (Stripe, Instagram…)
id[/Texto/]             cola o proceso en segundo plano
subgraph id [Título]    grupo de piezas (un solo nivel), se cierra con end
                        una pieza va en el grupo donde se escribe con su texto
A --> B                 flecha; con texto: A -->|texto| B
A --- B                 línea sin punta
A -.-> B                flecha discontinua (opcional o asíncrono)
A ==> B                 flecha gruesa (el camino principal)

Sin colores, clases ni estilos: Ergo pone el color de cada tipo de pieza y coloca todo siguiendo las flechas.
Límites por diagrama: ${LIMITES.nodos} piezas, ${LIMITES.flechas} flechas, ${LIMITES.grupos} grupos, ${LIMITES.texto} caracteres por pieza y ${LIMITES.etiqueta} por flecha.

Diagramas de cada proyecto:
- arquitectura (obligatorio): qué piezas hay y cómo se comunican. Agrupa por dónde corren (cliente, servidor, externos).
- flujo (opcional): el camino de un caso de uso principal, paso a paso, con el texto de cada paso en las flechas.
- datos (opcional): las entidades principales y cómo se relacionan (1:N en el texto de la flecha).
Además: resumen (una o dos frases), decisiones y notas (listas cortas).

Ejemplo:
flowchart LR
  cliente([Cliente en la mesa]) -->|lee el QR| carta[Carta web]
  subgraph servidor [Servidor]
    carta -->|envía el pedido| api[API]
    api --> bd[(MySQL)]
  end
  api -->|aviso al momento| mesas[Pantalla Mesas]
  pago{{Stripe}} -.-> api`;
}
