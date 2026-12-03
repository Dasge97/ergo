// Piezas que comparten varias pantallas.
import { el, entrada, selectCampo, boton, aviso, vaciar } from '../ui';
import { post } from '../api';
import { estado } from '../estado';

// Fila para escribir una tarea nueva arriba de la lista. Intro guarda y deja la fila lista para otra; Esc la cierra.
export function filaNueva(zona: HTMLElement, { fecha = '', proyecto = '', alCrear }: { fecha?: string; proyecto?: string; alCrear?: () => void }) {
  const existente = zona.querySelector<HTMLInputElement>('.fila-nueva input.campo');
  if (existente) return existente.focus();
  const texto = entrada('', { placeholder: 'Escribe la tarea y pulsa Intro', 'aria-label': 'Tarea nueva' });
  const dia = entrada(fecha, { type: 'date', 'aria-label': 'Fecha límite' });
  const proy = selectCampo([['', 'sin proyecto'], ...estado.proyectos.filter((p) => p.estado !== 'cerrado').map((p) => [p.nombre, p.nombre] as [string, string])], proyecto, { 'aria-label': 'Proyecto', style: 'width:140px' });
  const cerrar = () => vaciar(zona);
  const guardar = async () => {
    const t = texto.value.trim();
    if (!t) return texto.focus();
    try {
      await post('/api/tareas', { texto: t, fecha: dia.value || null, proyecto: proy.value || null });
      texto.value = '';
      texto.focus();
      alCrear?.();
    } catch (e: any) {
      aviso(e.message, 'error');
    }
  };
  const teclas = (e: KeyboardEvent) => {
    if (e.key === 'Enter') (e.preventDefault(), guardar());
    if (e.key === 'Escape') (e.preventDefault(), e.stopPropagation(), cerrar());
  };
  for (const x of [texto, dia, proy]) x.addEventListener('keydown', teclas as EventListener);
  vaciar(zona, el('div', { clase: 'fila-nueva' }, texto, dia, proy,
    boton('Añadir', { tipo: 'secundario', alPulsar: guardar }), boton(null, { titulo: 'Cerrar (Esc)', icono: 'x', alPulsar: cerrar })));
  texto.focus();
}
