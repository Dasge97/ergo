// MCP del organizador por HTTP (Streamable HTTP con respuestas JSON) en /mcp.
// Token `directo`: lo que se apunta se guarda al momento, marcado como "apuntado por un agente".
// Token `propuesta` (el chat de la aplicación): lo que se apunta queda como propuesta pendiente de confirmar.
import { ErrorOrg, hoy, diaSemana } from './modelo.js';

const P_APUNTE = {
  type: 'object',
  properties: {
    tipo: { type: 'string', description: 'Tipo de apunte: tarea, evento, idea, nota, proyecto o un tipo creado por el usuario (ver organizador_proyectos)' },
    texto: { type: 'string', description: 'Texto limpio, sin el prefijo del tipo ni el nombre del proyecto. En un evento, su título. En un proyecto, su nombre' },
    proyecto: { type: 'string', description: 'Nombre o alias de un proyecto existente. Opcional en notas e ideas' },
    fecha: { type: 'string', description: 'YYYY-MM-DD. En una tarea, fecha límite. En un evento, obligatoria' },
    hora: { type: 'string', description: 'HH:MM. Solo eventos. Sin hora, el evento es de todo el día' },
    hora_fin: { type: 'string', description: 'HH:MM. Solo eventos, opcional' },
    aviso_min: { type: 'integer', description: 'Solo eventos: minutos antes para avisar al móvil. Si no se dice, el de Ajustes' },
  },
  required: ['tipo', 'texto'],
};

const HERRAMIENTAS = [
  {
    name: 'organizador_proyectos',
    description:
      'Lista los proyectos del organizador con sus alias, los tipos de apunte y la fecha de hoy. Llámala antes de apuntar para saber el nombre exacto del proyecto.',
    inputSchema: { type: 'object', properties: { cerrados: { type: 'boolean', description: 'Incluir los proyectos cerrados' } } },
  },
  {
    name: 'organizador_apuntar',
    description:
      'Apunta tareas, eventos, notas, ideas o proyectos nuevos en el organizador. Manda todos los apuntes de un mensaje en una sola llamada. "pidefacil: revisar pagos y llamar a Juan" son dos tareas del proyecto pidefacil. Usa el nombre exacto del proyecto (organizador_proyectos); si no está claro, pregunta al usuario.',
    inputSchema: { type: 'object', properties: { apuntes: { type: 'array', items: P_APUNTE, minItems: 1 } }, required: ['apuntes'] },
  },
  {
    name: 'organizador_ver',
    description:
      'Lee tareas, eventos y notas del organizador, por proyecto, por fechas o por estado. Para preguntas como "¿qué tengo esta semana?" o "¿qué queda en pidefacil?". Devuelve los ids para cambiar o borrar.',
    inputSchema: {
      type: 'object',
      properties: {
        que: { type: 'string', enum: ['todo', 'tareas', 'eventos', 'notas'], description: 'Por defecto, todo' },
        proyecto: { type: 'string', description: 'Nombre o alias. "ninguno" para lo que no tiene proyecto' },
        desde: { type: 'string', description: 'YYYY-MM-DD. Filtra tareas por fecha límite y eventos por día' },
        hasta: { type: 'string', description: 'YYYY-MM-DD' },
        estado: { type: 'string', enum: ['abiertas', 'pendiente', 'en_curso', 'hecha', 'todas'], description: 'Tareas. Por defecto, abiertas (pendientes y en curso)' },
      },
    },
  },
  {
    name: 'organizador_buscar',
    description: 'Busca un texto en todos los proyectos, tareas, eventos y notas del organizador. Devuelve los ids.',
    inputSchema: { type: 'object', properties: { texto: { type: 'string' } }, required: ['texto'] },
  },
  {
    name: 'organizador_cambiar',
    description:
      'Cambia una tarea, un evento o una nota por su id (t_..., e_..., n_...): texto, fecha, hora, estado (pendiente, en_curso, hecha) o proyecto. Para marcar una tarea como hecha, estado "hecha".',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        texto: { type: 'string', description: 'Texto nuevo (en un evento, el título)' },
        fecha: { type: 'string', description: 'YYYY-MM-DD, o vacío para quitarla de una tarea' },
        hora: { type: 'string', description: 'HH:MM, solo eventos. Vacío para dejarlo de todo el día' },
        hora_fin: { type: 'string', description: 'HH:MM, solo eventos' },
        estado: { type: 'string', enum: ['pendiente', 'en_curso', 'hecha'] },
        proyecto: { type: 'string', description: 'Nombre o alias del proyecto nuevo. Vacío para quitarlo' },
        aviso_min: { type: 'integer', description: 'Solo eventos' },
      },
      required: ['id'],
    },
  },
  {
    name: 'organizador_borrar',
    description: 'Borra una tarea, un evento o una nota por su id.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
  },
  {
    name: 'organizador_crear_proyecto',
    description: 'Crea un proyecto vacío en el organizador. No toca el planner.',
    inputSchema: {
      type: 'object',
      properties: {
        nombre: { type: 'string' },
        alias: { type: 'array', items: { type: 'string' }, description: 'Nombres cortos para reconocerlo' },
      },
      required: ['nombre'],
    },
  },
];

// Solo para el chat de la aplicación
const CREAR_TIPO = {
  name: 'organizador_crear_tipo',
  description:
    'Propone un tipo de apunte nuevo cuando el mensaje no encaja en ninguno. El usuario lo confirma. Después, apunta con ese tipo en organizador_apuntar.',
  inputSchema: {
    type: 'object',
    properties: {
      nombre: { type: 'string', description: 'Nombre corto, en minúsculas. Ejemplo: compra' },
      base: { type: 'string', enum: ['tarea', 'evento', 'nota'], description: 'Qué se guarda' },
      ejemplo: { type: 'string', description: 'Cómo lo escribe el usuario' },
      descripcion: { type: 'string', description: 'Qué hace este tipo, en una frase' },
    },
    required: ['nombre', 'base', 'descripcion'],
  },
};

// ---------- texto de las respuestas ----------
const proy = (f) => (f.proyecto ? ` (${f.proyecto})` : '');
const lineaTarea = (t) => `- ${t.id} [${t.estado}]${proy(t)} ${t.texto}${t.fecha ? ` · vence ${t.fecha}` : ''}${t.tipo !== 'tarea' ? ` · tipo ${t.tipo}` : ''}`;
const lineaEvento = (e) =>
  `- ${e.id} ${e.inicio.replace('T', ' ')}${e.fin ? `–${e.fin.slice(11) || e.fin}` : ''} ${e.titulo}${proy(e)}${e.tipo !== 'evento' ? ` · tipo ${e.tipo}` : ''}`;
const lineaNota = (n) => `- ${n.id} [${n.tipo}]${proy(n)} ${n.texto.replace(/\s+/g, ' ').slice(0, 300)}`;
function lineaApunte(a) {
  const partes = [`${a.tipo}: ${a.texto}`];
  if (a.proyecto) partes.push(`proyecto ${a.proyecto}`);
  if (a.fecha) partes.push(a.hora ? `${a.fecha} ${a.hora}` : a.fecha);
  return partes.join(' · ');
}

export function crearMcp(modelo, alCambiar) {
  function ejecutar(nombre, args, quien) {
    const propuesta = quien.tipo === 'propuesta';
    const disp = quien.dispositivo;
    const meta = { origen: 'agente', dispositivo_id: disp?.id ?? null };
    // en modo propuesta, todo lo que cambia datos se guarda en el lote del mensaje en curso
    const proponer = (accion, datos) => {
      const lote = modelo.turno(disp);
      const p = modelo.tx(() => modelo.proponer(lote, 'chat', accion, datos, disp.id));
      alCambiar({ t: 'propuestas', lote, dispositivo: disp.id });
      return p;
    };

    switch (nombre) {
      case 'organizador_proyectos': {
        const lista = modelo.proyectos({ cerrados: !!args.cerrados });
        const carpetas = disp ? new Map(modelo.carpetas(disp.id).map((c) => [c.proyecto_id, c.ruta])) : new Map();
        const d = hoy();
        const lineas = [`Hoy es ${diaSemana(d)} ${d}.`, '', `Proyectos (${lista.length}):`];
        for (const p of lista) {
          lineas.push(
            `- ${p.nombre}${p.alias.length ? ` (alias: ${p.alias.join(', ')})` : ''} · ${p.estado} · ${p.pendientes} tareas abiertas${carpetas.has(p.id) ? ` · carpeta ${carpetas.get(p.id)}` : ''}`,
          );
        }
        lineas.push('', 'Tipos de apunte:');
        for (const t of modelo.tipos()) lineas.push(`- ${t.nombre} (${t.base}): ${t.descripcion}${t.ejemplo ? ` Ejemplo: "${t.ejemplo}"` : ''}`);
        return lineas.join('\n');
      }

      case 'organizador_apuntar': {
        const apuntes = Array.isArray(args.apuntes) ? args.apuntes : [args];
        if (!apuntes.length) throw new ErrorOrg(400, 'no hay apuntes');
        if (propuesta) {
          const hechos = [];
          const errores = [];
          for (const a of apuntes) {
            try {
              hechos.push(proponer('apuntar', a));
            } catch (e) {
              errores.push(`"${a.texto}": ${e.message}`);
            }
          }
          let r = hechos.length
            ? `Propuesto, pendiente de que el usuario lo confirme:\n${hechos.map((p) => `- ${lineaApunte(p.datos)}`).join('\n')}`
            : 'No se ha propuesto nada.';
          if (errores.length) r += `\n\nNo se ha podido proponer:\n${errores.map((e) => `- ${e}`).join('\n')}`;
          return r;
        }
        // directo: todo o nada
        const creados = modelo.tx(() => apuntes.map((a) => modelo.guardarApunte(a, meta)));
        alCambiar({ t: 'cambio' });
        return `Guardado:\n${creados.map((c) => `- ${c.id} ${c.clase}: ${c.texto ?? c.titulo ?? c.nombre}${c.proyecto ? ` (${c.proyecto})` : ''}`).join('\n')}`;
      }

      case 'organizador_ver': {
        const que = args.que ?? 'todo';
        let proyecto;
        if (args.proyecto !== undefined && args.proyecto !== '') proyecto = args.proyecto === 'ninguno' ? null : args.proyecto;
        if (proyecto) modelo.resolverProyecto(proyecto);
        const filtro = { desde: args.desde, hasta: args.hasta };
        if (proyecto !== undefined) filtro.proyecto = proyecto;
        const salida = [];
        if (que === 'todo' || que === 'tareas') {
          const estado = args.estado ?? 'abiertas';
          const tareas = modelo.tareas({
            ...filtro,
            estado: ['pendiente', 'en_curso', 'hecha'].includes(estado) ? estado : undefined,
            sinHechas: estado === 'abiertas',
            limite: 200,
          });
          salida.push(`Tareas (${tareas.length}):`, ...tareas.map(lineaTarea), '');
        }
        if (que === 'todo' || que === 'eventos') {
          const eventos = modelo.eventos({ ...filtro, desde: args.desde ?? (args.hasta ? undefined : hoy()), limite: 200 });
          salida.push(`Eventos (${eventos.length}):`, ...eventos.map(lineaEvento), '');
        }
        if (que === 'todo' || que === 'notas') {
          const notas = modelo.notas({ proyecto: filtro.proyecto, limite: 100 });
          salida.push(`Notas e ideas (${notas.length}):`, ...notas.map(lineaNota));
        }
        return salida.join('\n').trim();
      }

      case 'organizador_buscar': {
        const r = modelo.buscar(args.texto);
        if (!r.length) return `Nada encontrado con "${args.texto}".`;
        return r
          .map((x) =>
            x.clase === 'proyecto'
              ? `- proyecto ${x.nombre}${x.alias.length ? ` (alias: ${x.alias.join(', ')})` : ''} · ${x.estado}`
              : x.clase === 'tarea' ? lineaTarea(x) : x.clase === 'evento' ? lineaEvento(x) : lineaNota(x),
          )
          .join('\n');
      }

      case 'organizador_cambiar': {
        const { id, ...cambios } = args;
        if (propuesta) {
          const p = proponer('cambiar', { id, ...cambios });
          return `Cambio propuesto en "${p.datos.antes}", pendiente de que el usuario lo confirme.`;
        }
        const e = modelo.tx(() => modelo.cambiar(id, cambios));
        alCambiar({ t: 'cambio' });
        return `Cambiado: ${e.clase === 'tarea' ? lineaTarea(e) : e.clase === 'evento' ? lineaEvento(e) : lineaNota(e)}`;
      }

      case 'organizador_borrar': {
        if (propuesta) {
          const p = proponer('borrar', { id: args.id });
          return `Borrado propuesto de "${p.datos.antes}", pendiente de que el usuario lo confirme.`;
        }
        const e = modelo.tx(() => modelo.borrar(args.id));
        alCambiar({ t: 'cambio' });
        return `Borrado: ${e.texto ?? e.titulo}`;
      }

      case 'organizador_crear_proyecto': {
        if (propuesta) {
          const p = proponer('crear_proyecto', args);
          return `Proyecto "${p.datos.nombre}" propuesto, pendiente de que el usuario lo confirme. Ya puedes apuntar en él en este mismo mensaje.`;
        }
        const p = modelo.tx(() => modelo.crearProyecto(args));
        alCambiar({ t: 'cambio' });
        return `Proyecto creado: ${p.nombre}`;
      }

      case 'organizador_crear_tipo': {
        if (!propuesta) throw new ErrorOrg(403, 'los tipos nuevos solo se proponen desde el chat del organizador');
        const p = proponer('crear_tipo', args);
        return `Tipo "${p.datos.nombre}" propuesto. Ahora apunta con tipo "${p.datos.nombre}" en organizador_apuntar.`;
      }
    }
    throw new ErrorOrg(404, `herramienta desconocida: ${nombre}`);
  }

  // Atiende un mensaje JSON-RPC. Devuelve el objeto de respuesta, o null si es una notificación.
  return function atender(msg, quien) {
    if (msg.id === undefined || msg.id === null) return null;
    const ok = (result) => ({ jsonrpc: '2.0', id: msg.id, result });
    const error = (code, message) => ({ jsonrpc: '2.0', id: msg.id, error: { code, message } });
    switch (msg.method) {
      case 'initialize':
        return ok({
          protocolVersion: msg.params?.protocolVersion ?? '2025-06-18',
          capabilities: { tools: {} },
          serverInfo: { name: 'organizador', version: '1.0.0' },
          instructions:
            'Organizador personal: tareas, eventos, notas e ideas por proyectos. Para apuntar, consulta antes organizador_proyectos y usa el nombre exacto del proyecto.',
        });
      case 'ping':
        return ok({});
      case 'tools/list':
        return ok({ tools: quien.tipo === 'propuesta' ? [...HERRAMIENTAS, CREAR_TIPO] : HERRAMIENTAS });
      case 'tools/call': {
        const { name, arguments: args = {} } = msg.params ?? {};
        try {
          return ok({ content: [{ type: 'text', text: ejecutar(name, args, quien) }] });
        } catch (e) {
          if (!(e instanceof ErrorOrg)) console.error('MCP', name, e);
          return ok({ isError: true, content: [{ type: 'text', text: e instanceof ErrorOrg ? e.message : 'Error interno del servidor.' }] });
        }
      }
      default:
        return error(-32601, `método desconocido: ${msg.method}`);
    }
  };
}
