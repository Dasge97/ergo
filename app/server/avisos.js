// Avisos al móvil. El servidor solo calcula qué toca avisar. Los envía un script del servidor
// (deploy/avisos.py) cada minuto a ntfy, y después los marca como enviados.
//
// - Evento con aviso: entre "inicio - aviso_min" y 15 minutos después del inicio.
// - Tareas que vencen hoy y eventos de todo el día: a la hora de la mañana (Ajustes), hasta las 22:00.
// - Resumen diario opcional: a su hora. Si está activo, sustituye al aviso de la mañana.
import { localAhora, hoy, sumarDias, diaSemana } from './modelo.js';

// 'YYYY-MM-DDTHH:MM' o 'YYYY-MM-DD HH:MM' (hora local) a minutos, para comparar
const minutos = (s) => Date.parse(`${s.slice(0, 10)}T${s.slice(11, 16) || '00:00'}:00Z`) / 60_000;
const lista = (filas, linea) => filas.map((f) => `• ${linea(f)}`).join('\n');
const proy = (f) => (f.proyecto ? ` (${f.proyecto})` : '');

export function avisosPendientes(modelo, ahora = new Date()) {
  const local = localAhora(ahora);
  const ya = minutos(local);
  const d = hoy(ahora);
  const hora = local.slice(11, 16);
  const ajustes = modelo.ajustesAvisos();
  const enviado = modelo.db.prepare('SELECT 1 FROM avisos_enviados WHERE clave = ?');
  const salida = [];
  const anadir = (a) => {
    if (!enviado.get(a.clave)) salida.push(a);
  };

  // eventos con hora
  for (const e of modelo.eventos({ desde: sumarDias(d, -1), hasta: sumarDias(d, 8), limite: 2000 })) {
    if (e.todo_dia || e.aviso_min === null) continue;
    const inicio = minutos(e.inicio);
    if (ya < inicio - e.aviso_min || ya > inicio + 15) continue;
    const falta = Math.round(inicio - ya);
    const cuando = falta > 0 ? `En ${falta >= 120 ? `${Math.round(falta / 60)} horas` : `${falta} min`}` : 'Ahora';
    anadir({
      clave: `evento:${e.id}:${e.inicio}:${e.aviso_min}`,
      titulo: e.titulo,
      texto: `${cuando}, a las ${e.inicio.slice(11, 16)}${proy(e)}.`,
      prioridad: 4,
    });
  }

  const tareasHoy = () => modelo.tareas({ desde: d, hasta: d, sinHechas: true });
  const todoDiaHoy = () => modelo.eventos({ desde: d, hasta: d }).filter((e) => e.todo_dia);

  if (!ajustes.resumen_activo && hora >= ajustes.hora_manana && hora < '22:00') {
    const tareas = tareasHoy();
    const eventos = todoDiaHoy();
    if (tareas.length || eventos.length) {
      const partes = [];
      if (eventos.length) partes.push(lista(eventos, (e) => `${e.titulo}${proy(e)}`));
      if (tareas.length) partes.push(lista(tareas, (t) => `${t.texto}${proy(t)}`));
      anadir({
        clave: `manana:${d}`,
        titulo: tareas.length ? `Vence hoy: ${tareas.length} ${tareas.length === 1 ? 'tarea' : 'tareas'}` : 'Hoy',
        texto: partes.join('\n'),
        prioridad: 3,
      });
    }
  }

  if (ajustes.resumen_activo && hora >= ajustes.resumen_hora && hora < '22:00') {
    const eventos = modelo.eventos({ desde: d, hasta: d });
    const tareas = tareasHoy();
    const atrasadas = modelo.tareas({ hasta: sumarDias(d, -1), sinHechas: true });
    const bandeja = modelo.bandeja().length;
    const partes = [];
    if (eventos.length) partes.push(`Eventos:\n${lista(eventos, (e) => `${e.todo_dia ? 'Todo el día' : e.inicio.slice(11, 16)} ${e.titulo}${proy(e)}`)}`);
    if (tareas.length) partes.push(`Vence hoy:\n${lista(tareas, (t) => `${t.texto}${proy(t)}`)}`);
    if (atrasadas.length) partes.push(`Atrasadas: ${atrasadas.length}`);
    if (bandeja) partes.push(`Notas por revisar: ${bandeja}`);
    anadir({
      clave: `resumen:${d}`,
      titulo: `Resumen del ${diaSemana(d)}`,
      texto: partes.join('\n\n') || 'Nada para hoy.',
      prioridad: 3,
    });
  }
  return salida;
}

export function marcarEnviado(modelo, clave) {
  modelo.db.prepare('INSERT OR IGNORE INTO avisos_enviados (clave, enviado) VALUES (?, ?)').run(String(clave), new Date().toISOString());
  // se guardan 60 días
  modelo.db.prepare('DELETE FROM avisos_enviados WHERE enviado < ?').run(new Date(Date.now() - 60 * 86_400_000).toISOString());
}
