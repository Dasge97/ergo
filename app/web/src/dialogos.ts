// Cuadros de diálogo para crear y editar tareas, eventos, notas y proyectos.
import { el, boton, dialogo, aviso, entrada, selectCampo, areaTexto, confirmar, COLORES, colorDe } from './ui';
import { post, patch, borrar } from './api';
import { estado } from './estado';
import { hoy, horaDe } from './fechas';
import type { Tarea, Evento, Nota, Proyecto } from './tipos';

type Clase = 'tarea' | 'evento' | 'nota';
interface OpEditar {
  clase: Clase;
  dato?: Tarea | Evento | Nota;
  fecha?: string;
  proyecto?: string | null;
  texto?: string;
  tipo?: string;
  clases?: Clase[];
  alGuardar?: () => void;
}

const opcionesProyecto = (): [string, string][] => [['', 'Sin proyecto'], ...estado.proyectos.filter((p) => p.estado !== 'cerrado').map((p) => [p.nombre, p.nombre] as [string, string])];
const fila = (etiqueta: string, control: Node, id?: string) => [el('label', { clase: 'etiqueta-campo', for: id }, etiqueta), control];
let nId = 0;
const idNuevo = () => `d${++nId}`;

export function editarElemento(op: OpEditar) {
  const editando = !!op.dato;
  let clase: Clase = op.clase;
  const nombre = { tarea: 'tarea', evento: 'evento', nota: 'nota' };
  const d = dialogo(editando ? `Editar ${nombre[clase]}` : 'Apuntar', editando ? '' : 'Se guarda al momento, sin pasar por el agente.');
  const form = el('form', { clase: 'form-dialogo', novalidate: true });
  const error = el('div', { clase: 'error', role: 'alert' });
  let guardar: () => Promise<void> = async () => {};

  const pintar = () => {
    form.replaceChildren();
    const x: any = op.dato ?? {};
    const tipos = estado.tipos.filter((t) => t.base === clase).map((t) => [t.nombre, t.nombre] as [string, string]);
    const idT = idNuevo();
    const texto = clase === 'nota'
      ? areaTexto(x.texto ?? op.texto ?? '', { id: idT, rows: 6, placeholder: 'Escribe la nota' })
      : entrada(x.texto ?? x.titulo ?? op.texto ?? '', { id: idT, placeholder: clase === 'tarea' ? 'Qué hay que hacer' : 'Reunión con Marta' });
    const proyecto = selectCampo(opcionesProyecto(), x.proyecto ?? op.proyecto ?? '');
    const tipo = selectCampo(tipos, x.tipo ?? op.tipo ?? (clase === 'nota' ? 'nota' : clase));
    form.append(...fila(clase === 'evento' ? 'Título' : 'Texto', texto, idT), ...fila('Proyecto', proyecto));
    if (clase === 'tarea') {
      const fecha = entrada(x.fecha ?? op.fecha ?? '', { type: 'date' });
      const est = selectCampo([['pendiente', 'pendiente'], ['en_curso', 'en curso'], ['hecha', 'hecha']], x.estado ?? 'pendiente');
      form.append(...fila('Fecha límite', fecha), ...fila('Estado', est));
      if (tipos.length > 1) form.append(...fila('Tipo', tipo));
      guardar = async () => {
        const cuerpo = { texto: texto.value, proyecto: proyecto.value || null, fecha: fecha.value || null, estado: est.value, tipo: tipo.value || 'tarea' };
        if (editando) await patch(`/api/elementos/${x.id}`, cuerpo);
        else await post('/api/tareas', cuerpo);
      };
    } else if (clase === 'evento') {
      const dia = entrada(x.inicio?.slice(0, 10) ?? op.fecha ?? hoy(), { type: 'date' });
      const hora = entrada(x.inicio ? horaDe(x.inicio) : '', { type: 'time' });
      const fin = entrada(x.fin ? horaDe(x.fin) : '', { type: 'time', 'aria-label': 'Hasta' });
      const avisoMin = selectCampo([['', 'sin aviso'], ['0', 'a la hora'], ['5', '5 min antes'], ['15', '15 min antes'], ['30', '30 min antes'], ['60', '1 hora antes'], ['1440', '1 día antes']],
        x.aviso_min === undefined ? '15' : x.aviso_min === null ? '' : String(x.aviso_min));
      form.append(...fila('Día', dia), el('label', { clase: 'etiqueta-campo' }, 'Hora'), el('div', { clase: 'doble' }, hora, el('span', { clase: 'sec', style: 'align-self:center' }, 'hasta'), fin),
        el('div', { clase: 'ayuda' }, 'Sin hora, es de todo el día.'), ...fila('Aviso al móvil', avisoMin));
      if (tipos.length > 1) form.append(...fila('Tipo', tipo));
      guardar = async () => {
        if (!dia.value) throw new Error('Elige el día del evento.');
        const cuerpo = {
          titulo: texto.value, fecha: dia.value, hora: hora.value || '', hora_fin: hora.value ? fin.value || '' : '',
          proyecto: proyecto.value || null, aviso_min: hora.value ? avisoMin.value : '', tipo: tipo.value || 'evento',
        };
        if (editando) await patch(`/api/elementos/${x.id}`, cuerpo);
        else await post('/api/eventos', cuerpo);
      };
    } else {
      form.append(...fila('Tipo', tipo));
      guardar = async () => {
        const cuerpo = { texto: texto.value, proyecto: proyecto.value || null, tipo: tipo.value || 'nota' };
        if (editando) await patch(`/api/elementos/${x.id}`, cuerpo);
        else await post('/api/notas', cuerpo);
      };
    }
    form.append(error, el('button', { type: 'submit', clase: 'oculto' }));
    requestAnimationFrame(() => texto.focus());
  };

  if (!editando && (op.clases ?? ['tarea', 'evento', 'nota']).length > 1) {
    const radios = el('div', { clase: 'radios', role: 'radiogroup', 'aria-label': 'Qué apuntar' });
    const pintarRadios = () =>
      radios.replaceChildren(...(op.clases ?? ['tarea', 'evento', 'nota']).map((c) =>
        el('button', { type: 'button', clase: c === clase ? 'on' : '', role: 'radio', 'aria-checked': String(c === clase), on: { click: () => ((clase = c), pintarRadios(), pintar()) } },
          c === 'tarea' ? 'Tarea' : c === 'evento' ? 'Evento' : 'Nota o idea')));
    pintarRadios();
    d.cuerpo.append(radios);
  }
  d.cuerpo.append(form);
  pintar();
  const botonGuardar = boton(editando ? 'Guardar cambios' : 'Apuntar', {
    tipo: 'principal', grande: true, atajo: 'Intro',
    alPulsar: async () => {
      error.textContent = '';
      const t = form.querySelector<HTMLInputElement | HTMLTextAreaElement>('#' + form.querySelector('label')?.getAttribute('for'));
      if (t && !t.value.trim()) {
        error.textContent = clase === 'evento' ? 'Escribe el título del evento.' : 'Escribe el texto.';
        t.setAttribute('aria-invalid', 'true');
        t.focus();
        return;
      }
      try {
        await guardar();
        aviso(editando ? 'Cambios guardados.' : clase === 'tarea' ? 'Tarea apuntada.' : clase === 'evento' ? 'Evento en el calendario.' : 'Nota guardada.');
        d.cerrar();
        op.alGuardar?.();
      } catch (e: any) {
        error.textContent = e.message;
      }
    },
  });
  form.addEventListener('submit', (e) => (e.preventDefault(), botonGuardar.click()));
  d.pie.append(el('span', { clase: 'izquierda' }), boton('Cancelar', { tipo: 'secundario', grande: true, alPulsar: () => d.cerrar() }), botonGuardar);
}

// Pide un día con un campo de fecha (para «Cambiar fecha… > Elegir día»)
export function pedirDia(titulo: string, actual: string | null, alElegir: (fecha: string) => unknown) {
  const d = dialogo(titulo, '', { estrecho: true });
  const f = entrada(actual ?? hoy(), { type: 'date', style: 'width:180px' });
  d.cuerpo.append(f);
  const ok = boton('Cambiar', { tipo: 'principal', grande: true, alPulsar: async () => {
    if (!f.value) return;
    await alElegir(f.value);
    d.cerrar();
  } });
  f.addEventListener('keydown', (e) => e.key === 'Enter' && ok.click());
  d.pie.append(el('span', { clase: 'izquierda' }), boton('Cancelar', { tipo: 'secundario', grande: true, alPulsar: () => d.cerrar() }), ok);
}

// ---------- proyectos ----------
export function editarProyecto(p?: Proyecto, alCrear?: (p: Proyecto) => void) {
  const d = dialogo(p ? `Editar ${p.nombre}` : 'Nuevo proyecto', p ? '' : 'Un sitio para sus tareas, notas y fechas. El agente lo reconoce por su nombre y sus alias.');
  const nombre = entrada(p?.nombre ?? '', { id: 'p-nombre', placeholder: 'pidefacil' });
  const alias = entrada(p?.alias.join(', ') ?? '', { placeholder: 'pf, pide facil' });
  const est = selectCampo([['activo', 'activo'], ['parado', 'parado'], ['cerrado', 'cerrado']], p?.estado ?? 'activo');
  const planner = entrada(p?.planner ?? '', { placeholder: 'https://…' });
  let color = colorDe(p?.color ?? COLORES[Math.floor(Math.random() * 7)]);
  const colores = el('div', { style: 'display:flex;gap:6px', role: 'radiogroup', 'aria-label': 'Color' });
  const pintar = () => colores.replaceChildren(...COLORES.map((c) => el('button', {
    type: 'button', role: 'radio', 'aria-checked': String(c === color), 'aria-label': `Color ${c}`, clase: c,
    style: `width:20px;height:20px;border-radius:50%;background:var(--c);border:2px solid ${c === color ? 'var(--t-texto)' : 'transparent'};outline-offset:2px;cursor:default`,
    on: { click: () => ((color = c), pintar()) },
  })));
  pintar();
  const error = el('div', { clase: 'error', role: 'alert' });
  const form = el('form', { clase: 'form-dialogo', novalidate: true },
    ...fila('Nombre', nombre, 'p-nombre'), ...fila('Alias', alias), el('div', { clase: 'ayuda' }, 'Otras formas de llamarlo, separadas por comas.'),
    ...fila('Color', colores), p ? fila('Estado', est) : null, ...fila('Planner', planner), error, el('button', { type: 'submit', clase: 'oculto' }));
  d.cuerpo.append(form);
  const ok = boton(p ? 'Guardar cambios' : 'Crear proyecto', {
    tipo: 'principal', grande: true,
    alPulsar: async () => {
      error.textContent = '';
      if (!nombre.value.trim()) {
        error.textContent = 'Escribe el nombre del proyecto.';
        return nombre.focus();
      }
      const cuerpo = { nombre: nombre.value.trim(), alias: alias.value, color, estado: est.value, planner: planner.value.trim() };
      try {
        if (p) await patch(`/api/proyectos/${p.id}`, cuerpo);
        else {
          const r = await post<{ proyecto: Proyecto }>('/api/proyectos', cuerpo);
          alCrear?.(r.proyecto);
        }
        aviso(p ? 'Cambios guardados.' : 'Proyecto creado. Ya puedes apuntar en él.');
        d.cerrar();
      } catch (e: any) {
        error.textContent = e.message;
      }
    },
  });
  form.addEventListener('submit', (e) => (e.preventDefault(), ok.click()));
  d.pie.append(
    p ? el('span', { clase: 'izquierda' }, boton('Borrar proyecto', { tipo: 'peligro', alPulsar: async () => {
      if (!(await confirmar(`¿Borrar ${p.nombre}?`, 'Sus tareas, eventos y notas se quedan, pero sin proyecto. Si solo quieres apartarlo, ciérralo.', 'Borrar proyecto'))) return;
      await borrar(`/api/proyectos/${p.id}`);
      aviso('Proyecto borrado.');
      d.cerrar();
      (await import('./marco')).navegar('/hoy');
    } })) : el('span', { clase: 'izquierda' }),
    boton('Cancelar', { tipo: 'secundario', grande: true, alPulsar: () => d.cerrar() }), ok);
}
