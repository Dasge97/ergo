// Panel de detalle de la derecha: se edita en el sitio. Cada cambio se guarda al salir del campo.
import { el, boton, entrada, selectCampo, areaTexto, aviso } from './ui';
import { patch, post } from './api';
import { estado } from './estado';
import { fechaCorta, horaDe, haceTiempo } from './fechas';
import { borrarElemento, cambiarEstado } from './acciones';
import { editarElemento } from './dialogos';
import { revisarPropuestas, resumenPropuesta } from './propuestas';
import type { Tarea, Evento, Nota, ApunteBandeja, Propuesta } from './tipos';

const ORIGEN: Record<string, string> = { persona: 'a mano', chat: 'desde el chat', agente: 'otra sesión de Claude' };
const proyectos = (): [string, string][] => [['', 'sin proyecto'], ...estado.proyectos.filter((p) => p.estado !== 'cerrado').map((p) => [p.nombre, p.nombre] as [string, string])];
const guardar = (id: string, cambios: Record<string, unknown>) => patch(`/api/elementos/${id}`, cambios).catch((e) => aviso(e.message, 'error'));
const propiedad = (etiqueta: string, valor: Node) => el('div', { clase: 'propiedad' }, el('span', { clase: 'etiqueta' }, etiqueta), valor);

// Desplegable con aspecto de texto («pendiente ▾»)
function valorSelect(opciones: [string, string][], valor: string, alCambiar: (v: string) => void, etiqueta: string) {
  const s = selectCampo(opciones, valor, { 'aria-label': etiqueta });
  s.className = 'valor-select';
  s.addEventListener('change', () => alCambiar(s.value));
  return s;
}
// Fecha con aspecto de texto; al pulsar se convierte en campo de fecha
function valorFecha(valor: string | null, alCambiar: (v: string | null) => void, { tipo = 'date', vacio = 'sin fecha', texto }: { tipo?: 'date' | 'time'; vacio?: string; texto?: string } = {}) {
  const caja = el('span');
  const pintar = () => {
    const b = el('button', { type: 'button', clase: 'valor-fecha' }, texto ?? (valor ? (tipo === 'date' ? fechaCorta(valor) : valor) : vacio));
    b.addEventListener('click', () => {
      const i = entrada(valor ?? '', { type: tipo, clase: 'campo', style: 'height:24px;font-family:var(--t-mono);font-size:12px' });
      caja.replaceChildren(i);
      i.focus();
      i.addEventListener('blur', () => {
        const v = i.value || null;
        if (v !== valor) alCambiar(v);
        pintar();
      });
      i.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') i.blur();
        if (e.key === 'Escape') (e.stopPropagation(), (i.value = valor ?? ''), i.blur());
      });
    });
    caja.replaceChildren(b);
  };
  pintar();
  return caja;
}
// Campo que guarda al salir o con Intro
function campoTexto(valor: string, alGuardar: (v: string) => void, props: Record<string, any> = {}) {
  const i = entrada(valor, { clase: 'campo grande', ...props });
  const guardarSiCambia = () => {
    const v = i.value.trim();
    if (!v) return void (i.value = valor);
    if (v !== valor) {
      valor = v;
      alGuardar(v);
    }
  };
  i.addEventListener('blur', guardarSiCambia);
  i.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') (e.preventDefault(), i.blur());
    if (e.key === 'Escape') (e.stopPropagation(), (i.value = valor), i.blur());
  });
  return i;
}

const cabecera = (titulo: string, derecha?: string) => el('div', { clase: 'cabecera-panel' }, titulo, derecha ? el('span', { clase: 'derecha atajo' }, derecha) : null);

export function inspectorTarea(t: Tarea) {
  const notas = areaTexto(t.notas ?? '', { placeholder: 'Añade notas…', rows: 3, 'aria-label': 'Notas' });
  notas.addEventListener('blur', () => notas.value !== (t.notas ?? '') && guardar(t.id, { notas: notas.value }).then(() => (t.notas = notas.value)));
  return el('div', { clase: 'inspector' },
    cabecera('Detalles'),
    el('div', { clase: 'titulo' }, campoTexto(t.texto, (v) => guardar(t.id, { texto: v }), { 'aria-label': 'Título' })),
    propiedad('Estado', valorSelect([['pendiente', 'pendiente ▾'], ['en_curso', 'en curso ▾'], ['hecha', 'hecha ▾']], t.estado, (v) => cambiarEstado(t, v as Tarea['estado']).catch((e) => aviso(e.message, 'error')), 'Estado')),
    propiedad('Proyecto', el('span', { style: 'display:flex;align-items:center;gap:8px' },
      t.proyecto ? el('span', { clase: `punto ${estado.proyectos.find((p) => p.nombre === t.proyecto)?.color ?? 'c4'}` }) : null,
      valorSelect(proyectos().map(([v, x]) => [v, `${x} ▾`]), t.proyecto ?? '', (v) => guardar(t.id, { proyecto: v || null }), 'Proyecto'))),
    propiedad('Fecha', valorFecha(t.fecha, (v) => guardar(t.id, { fecha: v }))),
    propiedad('Origen', el('span', null, ORIGEN[t.origen] ?? t.origen, t.tipo !== 'tarea' ? el('span', { clase: 'sec' }, ` · tipo ${t.tipo}`) : null)),
    el('div', { clase: 'notas' }, notas));
}

export function inspectorEvento(e: Evento) {
  const dia = e.inicio.slice(0, 10);
  const hora = horaDe(e.inicio);
  return el('div', { clase: 'inspector' },
    cabecera('Evento'),
    el('div', { clase: 'titulo' }, campoTexto(e.titulo, (v) => guardar(e.id, { titulo: v }), { 'aria-label': 'Título' })),
    propiedad('Día', valorFecha(dia, (v) => v && guardar(e.id, { fecha: v }))),
    propiedad('Hora', valorFecha(hora || null, (v) => guardar(e.id, { hora: v ?? '' }), { tipo: 'time', vacio: 'todo el día' })),
    hora ? propiedad('Hasta', valorFecha(e.fin ? horaDe(e.fin) : null, (v) => guardar(e.id, { hora_fin: v ?? '' }), { tipo: 'time', vacio: 'sin hora de fin' })) : null,
    hora ? propiedad('Aviso', valorSelect([['', 'sin aviso ▾'], ['0', 'a la hora ▾'], ['5', '5 min antes ▾'], ['15', '15 min antes ▾'], ['30', '30 min antes ▾'], ['60', '1 hora antes ▾'], ['1440', '1 día antes ▾']],
      e.aviso_min === null ? '' : String(e.aviso_min), (v) => guardar(e.id, { aviso_min: v === '' ? null : Number(v) }), 'Aviso al móvil')) : null,
    propiedad('Proyecto', valorSelect(proyectos().map(([v, x]) => [v, `${x} ▾`]), e.proyecto ?? '', (v) => guardar(e.id, { proyecto: v || null }), 'Proyecto')),
    propiedad('Origen', el('span', null, ORIGEN[e.origen] ?? e.origen)),
    el('div', { clase: 'acciones' }, boton('Borrar evento', { tipo: 'peligro', alPulsar: () => borrarElemento(e.id, e.titulo) })));
}

export function inspectorNota(n: Nota) {
  const texto = areaTexto(n.texto, { rows: 10, 'aria-label': 'Texto de la nota' });
  texto.addEventListener('blur', () => texto.value.trim() && texto.value !== n.texto && guardar(n.id, { texto: texto.value }).then(() => (n.texto = texto.value)));
  const tipos = estado.tipos.filter((t) => t.base === 'nota').map((t) => [t.nombre, `${t.nombre} ▾`] as [string, string]);
  return el('div', { clase: 'inspector' },
    cabecera(n.tipo === 'idea' ? 'Idea' : 'Nota'),
    el('div', { clase: 'notas', style: 'padding-top:12px' }, texto),
    el('div', { style: 'height:8px' }),
    propiedad('Tipo', valorSelect(tipos, n.tipo, (v) => guardar(n.id, { tipo: v }), 'Tipo')),
    propiedad('Proyecto', valorSelect(proyectos().map(([v, x]) => [v, `${x} ▾`]), n.proyecto ?? '', (v) => guardar(n.id, { proyecto: v || null }), 'Proyecto')),
    propiedad('Creada', el('span', { clase: 'mono', style: 'font-size:12px' }, fechaCorta(n.creado.slice(0, 10)))),
    propiedad('Origen', el('span', null, ORIGEN[n.origen] ?? n.origen)));
}

export function inspectorBandeja(b: ApunteBandeja) {
  const props = b.propuestas ?? [];
  const estadoTexto = b.estado === 'propuesta' ? (props.length ? 'El agente propone:' : 'El agente no ha propuesto nada.')
    : b.estado === 'cogida' ? 'El agente lo está clasificando…' : 'Esperando a que un PC con la aplicación abierta lo clasifique.';
  return el('div', { clase: 'inspector' },
    cabecera('Nota por revisar', haceTiempo(b.creado)),
    el('div', { clase: 'texto-largo' }, `«${b.texto}»`),
    el('div', { clase: 'texto-largo sec' }, estadoTexto),
    props.length ? el('ul', { style: 'margin:0 12px;padding-left:18px' }, props.map((p) => el('li', null, resumenPropuesta(p)))) : null,
    b.respuesta ? el('div', { clase: 'texto-largo sec' }, b.respuesta) : null,
    el('div', { clase: 'acciones' },
      props.length ? boton('Revisar y guardar', { tipo: 'agente', alPulsar: () => void revisarPropuestas(props, { subtitulo: `«${b.texto}»` }) }) : null,
      !props.length && b.estado !== 'cogida' ? boton('Apuntar a mano', { tipo: 'secundario', alPulsar: () => editarElemento({ clase: 'tarea', texto: b.texto, alGuardar: () => post(`/api/bandeja/${b.id}/descartar`).catch(() => {}) }) }) : null,
      boton('Descartar', { tipo: 'peligro', alPulsar: () => post(`/api/bandeja/${b.id}/descartar`) })));
}

export function inspectorPropuestas(titulo: string, props: Propuesta[]) {
  return el('div', { clase: 'inspector' },
    cabecera(titulo),
    el('ul', { style: 'margin:12px;padding-left:18px;display:flex;flex-direction:column;gap:4px' }, props.map((p) => el('li', null, resumenPropuesta(p)))),
    el('div', { clase: 'acciones' }, boton('Revisar y guardar', { tipo: 'agente', alPulsar: () => void revisarPropuestas(props) })));
}

export function inspectorVacio(texto = 'Selecciona una fila para ver y cambiar sus detalles.') {
  return el('div', { clase: 'inspector' }, cabecera('Detalles'), el('div', { clase: 'texto-largo sec' }, texto));
}
