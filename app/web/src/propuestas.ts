// Ventanita de confirmación: lo que ha preparado el agente, con cada campo corregible.
import { el, boton, dialogo, aviso, entrada, selectCampo } from './ui';
import { post } from './api';
import { estado } from './estado';
import { fechaCorta } from './fechas';
import type { Propuesta } from './tipos';

// Frase corta de una propuesta, para listas
export function resumenPropuesta(p: Propuesta) {
  const d = p.datos;
  switch (p.accion) {
    case 'apuntar':
      return d.base === 'proyecto' ? `proyecto nuevo: ${d.texto}` : `${d.tipo}: ${d.texto}`;
    case 'cambiar':
      return `cambiar «${d.antes}»: ${Object.entries(d.cambios).map(([k, v]) => `${k} → ${v === '' || v === null ? 'nada' : v}`).join(', ')}`;
    case 'borrar':
      return `borrar «${d.antes}»`;
    case 'crear_proyecto':
      return `proyecto nuevo: ${d.nombre}`;
    case 'crear_tipo':
      return `tipo nuevo «${d.nombre}»: ${d.descripcion}`;
    case 'lienzo':
      return `lienzo: ${d.resumen} (en «${d.ruta}»)`;
  }
}

function filaPropuesta(p: Propuesta, proyectosNuevos: string[], tiposNuevos: { nombre: string; base: string }[]) {
  const marcada = el('input', { type: 'checkbox', clase: 'casilla', checked: true, 'aria-label': 'Incluir' });
  const fila = el('div', { clase: 'prop-fila' }, marcada);
  marcada.addEventListener('change', () => fila.classList.toggle('fuera', !marcada.checked));
  let correccion = (): Record<string, unknown> => ({});
  const d = p.datos;
  const nombres = [...new Set([...estado.proyectos.filter((x) => x.estado !== 'cerrado').map((x) => x.nombre), ...proyectosNuevos])];

  if (p.accion === 'apuntar' && d.base !== 'proyecto') {
    const bases = new Map(estado.tipos.map((t) => [t.nombre, t.base]));
    for (const t of tiposNuevos) bases.set(t.nombre, t.base);
    const tipo = selectCampo([...bases].filter(([, b]) => ['tarea', 'evento', 'nota'].includes(b)).map(([n]) => [n, n] as [string, string]), d.tipo, { 'aria-label': 'Tipo' });
    tipo.className = 'prop-tipo';
    const texto = entrada(d.texto, { clase: 'campo prop-texto', 'aria-label': 'Qué se guardará' });
    const proyecto = selectCampo([['', 'sin proyecto'], ...nombres.map((n) => [n, n] as [string, string])], d.proyecto ?? '', { 'aria-label': 'Proyecto' });
    proyecto.className = 'campo prop-proyecto';
    let fecha: string = d.fecha ?? '';
    let hora: string = d.hora ?? '';
    const zonaFecha = el('span', { style: 'display:contents' });
    const pintarFecha = () => {
      const b = el('button', { type: 'button', clase: `prop-fecha${fecha ? ' con' : ''}`, title: 'Cambiar la fecha' }, fecha ? `${fechaCorta(fecha)}${hora ? ' ' + hora : ''}` : 'sin fecha');
      b.addEventListener('click', () => {
        const i = entrada(fecha, { type: 'date', clase: 'prop-fecha', 'aria-label': 'Fecha' });
        zonaFecha.replaceChildren(i);
        i.focus();
        i.addEventListener('blur', () => ((fecha = i.value), pintarFecha()));
        i.addEventListener('keydown', (e) => e.key === 'Enter' && (e.preventDefault(), i.blur()));
      });
      zonaFecha.replaceChildren(b);
    };
    pintarFecha();
    fila.append(tipo, texto, proyecto, zonaFecha);
    correccion = () => {
      const c: Record<string, unknown> = {};
      if (tipo.value !== d.tipo) c.tipo = tipo.value;
      if (texto.value.trim() !== d.texto) c.texto = texto.value.trim();
      if (proyecto.value !== (d.proyecto ?? '')) c.proyecto = proyecto.value || null;
      if (fecha !== (d.fecha ?? '')) c.fecha = fecha || null;
      if (hora !== (d.hora ?? '')) c.hora = hora || null;
      return c;
    };
  } else if (p.accion === 'lienzo') {
    // un cambio en un lienzo: qué se hace y dónde exactamente (lienzo › proyecto › caja). No se corrige: se marca o no.
    const h = d.herramienta as string;
    const clase = h === 'borrar' ? 'borrar' : h === 'editar' || h === 'mover' ? 'cambiar' : 'crear';
    fila.append(el('span', { clase: `prop-tipo ${clase}` }, 'lienzo'),
      el('span', { clase: 'prop-texto descripcion prop-lienzo' }, el('span', { title: d.resumen }, d.resumen), el('span', { clase: 'ruta', title: d.ruta }, `en ${d.ruta}`)),
      el('span', { clase: 'prop-proyecto', title: d.proyecto ?? '' }, d.proyecto ?? ''),
      el('span', { clase: 'prop-fecha' }));
  } else {
    const etiqueta = p.accion === 'apuntar' ? 'proyecto' : p.accion === 'crear_proyecto' ? 'proyecto' : p.accion === 'crear_tipo' ? 'tipo' : p.accion;
    const clase = p.accion === 'cambiar' || p.accion === 'borrar' ? p.accion : 'crear';
    const texto = resumenPropuesta(p).replace(/^[^:]+:\s*/, '');
    fila.append(el('span', { clase: `prop-tipo ${clase}` }, etiqueta),
      el('span', { clase: 'prop-texto descripcion', title: texto }, p.accion === 'crear_tipo' ? `${d.nombre}: ${d.descripcion}` : texto),
      el('span', { clase: 'prop-proyecto' }),
      el('span', { clase: 'prop-fecha' }));
  }
  return { fila, marcada: () => marcada.checked, correccion: () => correccion() };
}

// Abre la ventanita. Se resuelve cuando el usuario guarda, descarta o la cierra.
export function revisarPropuestas(lista: Propuesta[], { subtitulo = '' } = {}): Promise<'guardadas' | 'descartadas' | 'pendientes'> {
  return new Promise((ok) => {
    let fin: 'guardadas' | 'descartadas' | 'pendientes' = 'pendientes';
    const d = dialogo('Revisa lo que ha preparado el agente', subtitulo || 'Corrige lo que haga falta. Solo se guarda lo que dejes marcado.', { alCerrar: () => ok(fin) });
    const proyectosNuevos = lista.flatMap((p) => (p.accion === 'crear_proyecto' ? [p.datos.nombre] : p.datos?.base === 'proyecto' ? [p.datos.texto] : []));
    const tiposNuevos = lista.filter((p) => p.accion === 'crear_tipo').map((p) => ({ nombre: p.datos.nombre, base: p.datos.base }));
    const filas = lista.map((p) => ({ p, ...filaPropuesta(p, proyectosNuevos, tiposNuevos) }));
    d.cuerpo.append(
      el('div', { clase: 'prop-cab' }, el('span', { style: 'width:16px' }), el('span', { clase: 'prop-tipo', style: 'font-family:inherit;font-size:inherit' }, 'Tipo'),
        el('span', { clase: 'prop-texto' }, 'Qué se guardará'), el('span', { clase: 'prop-proyecto' }, 'Proyecto'), el('span', { clase: 'prop-fecha', style: 'font-family:inherit;font-size:inherit' }, 'Fecha')),
      ...filas.map((f) => f.fila));

    const guardar = boton('', {
      tipo: 'principal', grande: true,
      alPulsar: async () => {
        const si = filas.filter((f) => f.marcada());
        const no = filas.filter((f) => !f.marcada());
        try {
          if (si.length) {
            await post('/api/propuestas/confirmar', { ids: si.map((f) => f.p.id), correcciones: Object.fromEntries(si.map((f) => [f.p.id, f.correccion()])) });
          }
          for (const f of no) await post(`/api/propuestas/${f.p.id}/descartar`);
          fin = si.length ? 'guardadas' : 'descartadas';
          aviso(si.length ? (si.length === 1 ? 'Guardado.' : `Guardados ${si.length} cambios.`) : 'Descartado.');
          d.cerrar();
        } catch (e: any) {
          aviso(e.message, 'error');
        }
      },
    });
    const contar = () => {
      const n = filas.filter((f) => f.marcada()).length;
      guardar.textContent = n === filas.length && n === 1 ? 'Guardar' : `Guardar las marcadas (${n})`;
    };
    for (const f of filas) f.fila.querySelector('input[type=checkbox]')!.addEventListener('change', contar);
    contar();
    d.pie.append(
      el('span', { clase: 'izquierda' }, boton('Descartar todo', {
        tipo: 'peligro',
        alPulsar: async () => {
          for (const f of filas) await post(`/api/propuestas/${f.p.id}/descartar`);
          fin = 'descartadas';
          aviso('Descartado.');
          d.cerrar();
        },
      })),
      boton('Decidir después', { tipo: 'secundario', grande: true, alPulsar: () => d.cerrar() }),
      guardar,
    );
    requestAnimationFrame(() => guardar.focus());
  });
}
