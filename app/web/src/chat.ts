// Panel del agente (parte baja del panel derecho). El agente corre en la aplicación de escritorio.
import { el, vaciar, aviso, menu, boton, botonIcono, icono } from './ui';
import { get, escuchar } from './api';
import { escritorio, type MensajeChat, type Modelo } from './escritorio';
import { revisarPropuestas } from './propuestas';
import type { Propuesta } from './tipos';

const QUE_HACE: Record<string, string> = {
  organizador_proyectos: 'Mirando los proyectos',
  organizador_apuntar: 'Preparando los apuntes',
  organizador_ver: 'Leyendo tus datos',
  organizador_buscar: 'Buscando',
  organizador_cambiar: 'Preparando el cambio',
  organizador_borrar: 'Preparando el borrado',
  organizador_crear_proyecto: 'Preparando el proyecto',
  organizador_crear_tipo: 'Preparando un tipo nuevo',
  organizador_lienzos: 'Mirando los lienzos',
  organizador_lienzo_leer: 'Leyendo el lienzo',
  organizador_lienzo_anadir: 'Preparando lo del lienzo',
  organizador_lienzo_conectar: 'Preparando las flechas',
  organizador_lienzo_editar: 'Preparando el cambio en el lienzo',
  organizador_lienzo_mover: 'Preparando el cambio en el lienzo',
  organizador_lienzo_borrar: 'Preparando el borrado en el lienzo',
  organizador_lienzo_tarjeta: 'Preparando la tarjeta',
  organizador_lienzo_crear: 'Preparando el lienzo nuevo',
  organizador_lienzo_diagramas: 'Mirando cómo se dibujan los diagramas',
  organizador_lienzo_representar: 'Preparando los diagramas del proyecto',
  Read: 'Leyendo un fichero',
  Glob: 'Buscando ficheros',
  Grep: 'Buscando en los ficheros',
};
export const NOMBRE_MODELO: Record<Modelo, string> = { haiku: 'Rápido', sonnet: 'Sonnet', opus: 'Opus' };

// Markdown sencillo de las respuestas (negrita, código, listas), construido con nodos: nunca HTML del agente
function enLinea(texto: string): (string | HTMLElement)[] {
  const out: (string | HTMLElement)[] = [];
  const re = /\*\*([^*]+)\*\*|`([^`]+)`/g;
  let ultimo = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto))) {
    if (m.index > ultimo) out.push(texto.slice(ultimo, m.index));
    out.push(m[1] !== undefined ? el('strong', null, m[1]) : el('code', null, m[2]));
    ultimo = re.lastIndex;
  }
  if (ultimo < texto.length) out.push(texto.slice(ultimo));
  return out;
}
function markdown(texto: string) {
  const caja = el('div', { clase: 'md' });
  let lista: HTMLElement | null = null;
  for (const linea of texto.split('\n')) {
    const item = linea.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)$/);
    if (item) {
      lista ??= caja.appendChild(el('ul'));
      lista.append(el('li', null, enLinea(item[1])));
      continue;
    }
    lista = null;
    if (!linea.trim()) continue;
    const titulo = linea.match(/^#{1,4}\s+(.*)$/);
    caja.append(el('p', null, titulo ? el('strong', null, titulo[1]) : enLinea(linea)));
  }
  return caja;
}

export interface EstadoChat {
  disponible: boolean;
  modelo: Modelo;
  ocupado: boolean;
}

export function crearChat() {
  const esc = escritorio();
  const raiz = el('section', { clase: 'chat', 'aria-label': 'Agente' });
  const oyentes = new Set<(e: EstadoChat) => void>();
  const est: EstadoChat = { disponible: !!esc, modelo: 'haiku', ocupado: false };
  const avisar = () => oyentes.forEach((fn) => fn(est));
  const botonModelo = el('button', { type: 'button', clase: 'desplegable-texto mono', style: 'font-size:12px', 'aria-label': 'Modelo del agente' });
  const pintarModelo = () => (botonModelo.textContent = `${NOMBRE_MODELO[est.modelo]} ▾`);
  const cab = el('div', { clase: 'cabecera-panel' }, 'Agente', el('span', { clase: 'derecha' }, esc ? botonModelo : el('span', { clase: 'sec', style: 'font-weight:400' }, 'solo en escritorio')));

  if (!esc) {
    vaciar(raiz, cab, el('div', { clase: 'chat-aviso' },
      el('span', null, 'El agente usa el Claude Code de tu PC, así que el chat funciona en la aplicación de escritorio.'),
      el('a', { clase: 'btn secundario', href: '/ajustes/aplicacion', 'data-ruta': '' }, 'Descargar la aplicación')));
    return { raiz, estado: () => est, alCambiar: (fn: (e: EstadoChat) => void) => oyentes.add(fn), cambiarModelo: () => {}, nueva: () => {}, enfocar: () => {} };
  }

  const mensajes = el('div', { clase: 'chat-mensajes', 'aria-live': 'polite' });
  const texto = el('textarea', { placeholder: 'Escribe lo que quieras apuntar o preguntar', 'aria-label': 'Mensaje para el agente', title: 'Intro envía · Mayús+Intro, salto de línea', rows: 2 });
  // archivos adjuntos (fotos, PDF, texto…): con el clip, arrastrándolos al chat o pegándolos
  const MAX_ADJUNTOS = 8;
  const MAX_TAMANO = 30 * 1024 * 1024;
  let adjuntos: File[] = [];
  const listaAdjuntos = el('div', { clase: 'chat-adjuntos oculto' });
  const elegir = el('input', { type: 'file', multiple: true, clase: 'oculto', 'aria-hidden': 'true', tabindex: '-1' }) as HTMLInputElement;
  const pintarAdjuntos = () => {
    vaciar(listaAdjuntos, adjuntos.map((f, i) => el('span', { clase: 'adjunto', title: f.name },
      icono('clip'), el('span', { clase: 't' }, f.name),
      el('button', { type: 'button', clase: 'quitar', 'aria-label': `Quitar ${f.name}`, title: 'Quitar', on: { click: () => ((adjuntos = adjuntos.filter((_, j) => j !== i)), pintarAdjuntos()) } }, icono('x')))));
    listaAdjuntos.classList.toggle('oculto', !adjuntos.length);
  };
  const anadirArchivos = (lista: Iterable<File>) => {
    for (const f of lista) {
      if (adjuntos.length >= MAX_ADJUNTOS) return aviso(`Como mucho ${MAX_ADJUNTOS} archivos por mensaje.`, 'error');
      if (f.size > MAX_TAMANO) {
        aviso(`«${f.name}» pasa de 30 MB.`, 'error');
        continue;
      }
      adjuntos.push(f);
    }
    pintarAdjuntos();
    texto.focus();
  };
  elegir.addEventListener('change', () => {
    anadirArchivos(elegir.files ?? []);
    elegir.value = '';
  });
  const clip = botonIcono('clip', 'Adjuntar archivos (fotos, PDF, texto…)', { alPulsar: () => elegir.click() });
  const entradaChat = el('div', { clase: 'chat-entrada' }, el('div', { clase: 'chat-caja' }, listaAdjuntos, texto, el('div', { clase: 'chat-pie' }, clip, elegir)));
  texto.addEventListener('paste', (e) => {
    const archivos = [...(e.clipboardData?.files ?? [])];
    if (!archivos.length) return;
    e.preventDefault();
    anadirArchivos(archivos);
  });
  raiz.addEventListener('dragover', (e) => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    raiz.classList.add('soltando');
  });
  raiz.addEventListener('dragleave', (e) => !raiz.contains(e.relatedTarget as Node) && raiz.classList.remove('soltando'));
  raiz.addEventListener('drop', (e) => {
    raiz.classList.remove('soltando');
    const archivos = [...(e.dataTransfer?.files ?? [])];
    if (!archivos.length) return;
    e.preventDefault();
    anadirArchivos(archivos);
  });
  vaciar(raiz, cab, mensajes, entradaChat);

  let burbuja: HTMLElement | null = null;
  let trabajando: HTMLElement | null = null;
  let miDispositivo: string | null = null;
  const lotesAbiertos = new Set<string>();

  const cambiarModelo = (m: Modelo) => {
    est.modelo = m;
    pintarModelo();
    avisar();
    esc.chat.modelo(m).catch((e) => aviso(e.message, 'error'));
    if (m !== 'haiku') aviso(`${NOMBRE_MODELO[m]} piensa mejor pero tarda más y gasta más de tu suscripción.`, 'info');
  };
  const nueva = () => esc.chat.nueva();
  botonModelo.addEventListener('click', () => menu([
    ...(['haiku', 'sonnet', 'opus'] as Modelo[]).map((m) => ({ texto: NOMBRE_MODELO[m], marcada: est.modelo === m, fn: () => cambiarModelo(m) })),
    '-',
    { texto: 'Conversación nueva', fn: nueva },
  ], botonModelo));

  const abajo = () => (mensajes.scrollTop = mensajes.scrollHeight);
  function sugerencias() {
    return el('div', { clase: 'chat-aviso' },
      el('span', null, 'Escribe como lo apuntarías en un papel. El agente te enseña lo que ha entendido y tú lo confirmas.'),
      ['pidefacil: revisar pagos, llamar a Juan el viernes', 'reunión: jueves a las 10 con Marta', '¿qué tengo esta semana?'].map((t) =>
        el('button', { type: 'button', clase: 'sugerencia', on: { click: () => ((texto.value = t), texto.focus()) } }, t)));
  }
  function respuesta(m: MensajeChat) {
    if (m.de === 'yo') {
      return el('div', { clase: 'burbuja' }, m.texto,
        m.adjuntos?.length ? el('div', { clase: 'burbuja-adjuntos' }, m.adjuntos.map((n) => el('span', { clase: 'adjunto', title: n }, icono('clip'), el('span', { clase: 't' }, n)))) : null);
    }
    const r = el('div', { clase: `respuesta ${m.de === 'agente' ? '' : m.de}` }, m.de === 'agente' ? markdown(m.texto) : m.texto);
    if (m.de === 'agente' && m.turno) {
      r.dataset.turno = m.turno;
      botonPropuestas(r, m.turno);
    }
    return r;
  }
  async function botonPropuestas(r: HTMLElement, turno: string) {
    try {
      const { propuestas } = await get<{ propuestas: Propuesta[] }>(`/api/propuestas?lote=${encodeURIComponent(turno)}`);
      r.querySelector('.btn.agente')?.remove();
      if (propuestas.length) r.append(boton(`Revisar ${propuestas.length === 1 ? 'la propuesta' : `${propuestas.length} propuestas`}`, { tipo: 'agente', alPulsar: () => abrirLote(turno) }));
    } catch {
      /* sin conexión */
    }
  }
  async function abrirLote(turno: string) {
    const { propuestas } = await get<{ propuestas: Propuesta[] }>(`/api/propuestas?lote=${encodeURIComponent(turno)}`);
    if (!propuestas.length) return;
    await revisarPropuestas(propuestas);
    for (const r of mensajes.querySelectorAll<HTMLElement>('.respuesta')) if (r.dataset.turno === turno) botonPropuestas(r, turno);
  }
  const ponerOcupado = (o: boolean) => {
    est.ocupado = o;
    avisar();
  };

  async function enviar() {
    const t = texto.value.trim();
    if ((!t && !adjuntos.length) || est.ocupado) return;
    const archivos = adjuntos;
    texto.value = '';
    adjuntos = [];
    pintarAdjuntos();
    try {
      const datos = await Promise.all(archivos.map(async (f) => ({ nombre: f.name || 'archivo', datos: new Uint8Array(await f.arrayBuffer()) })));
      await esc!.chat.enviar(t, datos);
    } catch (e: any) {
      aviso(e.message, 'error');
    }
  }
  texto.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      enviar();
    }
  });

  esc.chat.alEvento((ev) => {
    switch (ev.t) {
      case 'estado':
        ponerOcupado(ev.ocupado);
        if (ev.modelo !== est.modelo) {
          est.modelo = ev.modelo;
          pintarModelo();
          avisar();
        }
        break;
      case 'usuario':
        mensajes.querySelector('.chat-aviso')?.remove();
        mensajes.append(respuesta({ de: 'yo', texto: ev.texto, adjuntos: ev.adjuntos }));
        burbuja = null;
        abajo();
        break;
      case 'herramienta':
        trabajando?.remove();
        trabajando = el('div', { clase: 'trabajando' }, `${QUE_HACE[ev.nombre] ?? 'Trabajando'}…`);
        mensajes.append(trabajando);
        burbuja = null;
        abajo();
        break;
      case 'texto':
        trabajando?.remove();
        trabajando = null;
        if (!burbuja) {
          burbuja = el('div', { clase: 'respuesta' });
          mensajes.append(burbuja);
        }
        burbuja.textContent += ev.delta;
        abajo();
        break;
      case 'fin': {
        trabajando?.remove();
        trabajando = null;
        if (!burbuja) {
          burbuja = el('div', { clase: 'respuesta' });
          mensajes.append(burbuja);
        }
        vaciar(burbuja, markdown(ev.texto || 'Hecho.'));
        burbuja.dataset.turno = ev.turno;
        botonPropuestas(burbuja, ev.turno);
        burbuja = null;
        if (!lotesAbiertos.has(ev.turno)) {
          get<{ propuestas: Propuesta[] }>(`/api/propuestas?lote=${encodeURIComponent(ev.turno)}`)
            .then(({ propuestas }) => {
              if (propuestas.length && !lotesAbiertos.has(ev.turno)) {
                lotesAbiertos.add(ev.turno);
                abrirLote(ev.turno);
              }
            })
            .catch(() => {});
        }
        abajo();
        break;
      }
      case 'error':
        trabajando?.remove();
        trabajando = null;
        burbuja = null;
        mensajes.append(respuesta({ de: 'error', texto: ev.mensaje }));
        abajo();
        break;
      case 'reinicio':
        if (ev.motivo === 'nueva') vaciar(mensajes, sugerencias());
        else mensajes.append(respuesta({ de: 'sistema', texto: ev.motivo }));
        est.modelo = 'haiku';
        pintarModelo();
        avisar();
        abajo();
        break;
    }
  });

  // La ventanita se abre en cuanto el servidor recibe propuestas de este PC, sin esperar al texto del agente
  let espera: number | undefined;
  let turnoVivo: string | null = null;
  escuchar((e) => {
    if (e.t !== 'propuestas' || !e.lote?.startsWith('chat:') || e.dispositivo !== miDispositivo) return;
    turnoVivo = e.lote;
    clearTimeout(espera);
    espera = window.setTimeout(() => {
      if (!turnoVivo || lotesAbiertos.has(turnoVivo) || !est.ocupado) return;
      lotesAbiertos.add(turnoVivo);
      abrirLote(turnoVivo);
    }, 500);
  });

  (async () => {
    const h = await esc.chat.historial();
    est.modelo = h.modelo;
    pintarModelo();
    ponerOcupado(h.ocupado);
    vaciar(mensajes, h.mensajes.length ? h.mensajes.map(respuesta) : sugerencias());
    abajo();
    miDispositivo = (await esc.estado()).dispositivo?.id ?? null;
  })().catch((e) => aviso(e.message, 'error'));

  return {
    raiz,
    estado: () => est,
    alCambiar: (fn: (e: EstadoChat) => void) => oyentes.add(fn),
    cambiarModelo,
    nueva,
    enfocar: () => texto.focus(),
  };
}
export type Chat = ReturnType<typeof crearChat>;
