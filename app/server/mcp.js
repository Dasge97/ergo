// MCP del organizador por HTTP (Streamable HTTP con respuestas JSON) en /mcp.
// Token `directo`: lo que se apunta se guarda al momento, marcado como "apuntado por un agente".
// Token `propuesta` (el chat de la aplicación): lo que se apunta queda como propuesta pendiente de confirmar.
import { ErrorOrg, hoy, diaSemana } from './modelo.js';
import { textoDiagramas } from './diagramas.js';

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

// ---------- lienzos ----------
// Lo de un proyecto se escribe con `proyecto` (va a su tarjeta, esté en el lienzo que esté). `lienzo`, solo para lo que
// no es de ningún proyecto. El servidor rechaza lo que no cuadra (lienzos.js).
const P_PROYECTO = { type: 'string', description: 'Nombre exacto o alias del proyecto. Para todo lo que es de un proyecto: va a su tarjeta, esté en el lienzo que esté' };
const P_LIENZO = { type: 'string', description: 'Nombre exacto del lienzo. Solo para lo que no es de ningún proyecto. Si das también `proyecto`, tienen que cuadrar' };
const P_CAJA = {
  type: 'string',
  description: 'Caja dentro del proyecto (o del lienzo): ruta con " / " desde la tarjeta, p. ej. "Marketing / Ideas", nombre si es único, o id. Vacío: la tarjeta del proyecto (o la raíz del lienzo)',
};
const P_ELEMENTO = {
  type: 'object',
  properties: {
    tipo: { type: 'string', enum: ['titulo', 'texto', 'lista', 'conjunto', 'punto'], description: 'conjunto es una caja' },
    texto: { type: 'string', description: 'Para titulo y texto' },
    items: { type: 'array', items: { type: 'string' }, description: 'Para lista' },
    nombre: { type: 'string', description: 'Para conjunto' },
    hijos: { type: 'array', items: { type: 'object' }, description: 'Para conjunto: elementos de dentro, con este mismo formato' },
    enlace: { type: 'string', description: 'Opcional: https://…' },
  },
  required: ['tipo'],
};
const HERRAMIENTAS_LIENZO = [
  {
    name: 'organizador_lienzos',
    description:
      'Lista los lienzos (pizarras infinitas), qué proyectos tienen su tarjeta en cada uno y las cajas que no son de ningún proyecto. Cada proyecto tiene como mucho una tarjeta.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'organizador_lienzo_leer',
    description:
      'Lee en texto lo que hay en un lienzo, con los ids. Con `proyecto`: solo la tarjeta de ese proyecto. Con `lienzo`: lo que no es de ningún proyecto (las tarjetas salen cerradas).',
    inputSchema: {
      type: 'object',
      properties: { proyecto: P_PROYECTO, lienzo: P_LIENZO, caja: { ...P_CAJA, description: 'Opcional: leer solo esta caja' }, profundidad: { type: 'number', description: 'Niveles de cajas (por defecto 4)' } },
    },
  },
  {
    name: 'organizador_lienzo_anadir',
    description:
      'Añade títulos, textos, listas, cajas (con `hijos`) o puntos en la tarjeta de un proyecto o en un lienzo. El sitio exacto lo elige Ergo. Para lo de un proyecto usa `proyecto`, no `lienzo`. Un elemento, una idea, con pocas palabras.',
    inputSchema: {
      type: 'object',
      properties: { proyecto: P_PROYECTO, lienzo: P_LIENZO, caja: P_CAJA, elementos: { type: 'array', items: P_ELEMENTO, minItems: 1 } },
      required: ['elementos'],
    },
  },
  {
    name: 'organizador_lienzo_conectar',
    description:
      'Flechas. Con un `desde` y un `hasta`: una flecha. Con varios `desde`: van a un mismo punto de unión (pegado a `hasta` si lo hay). Los extremos tienen que ser del mismo proyecto; con `lienzo`, de fuera de los proyectos o tarjetas enteras. Referencias: id o ruta de caja.',
    inputSchema: {
      type: 'object',
      properties: {
        proyecto: P_PROYECTO, lienzo: P_LIENZO,
        desde: { type: 'array', items: { type: 'string' } }, hasta: { type: 'string' },
        texto: { type: 'string', description: 'Texto de la flecha, si la relación no es obvia ("usa", "depende de")' },
      },
      required: ['desde'],
    },
  },
  {
    name: 'organizador_lienzo_editar',
    description:
      'Cambia un elemento o una flecha por su id: texto, items, nombre de una caja, enlace o plegado. Di el proyecto (o el lienzo) donde está: si no cuadra, no se cambia. El nombre de una tarjeta es el de su proyecto y no se cambia aquí.',
    inputSchema: {
      type: 'object',
      properties: {
        proyecto: P_PROYECTO, lienzo: P_LIENZO, id: { type: 'string' },
        texto: { type: 'string' }, items: { type: 'array', items: { type: 'string' } }, nombre: { type: 'string' },
        enlace: { type: 'string', description: 'https://…, o vacío para quitarlo' }, plegado: { type: 'boolean' },
      },
      required: ['id'],
    },
  },
  {
    name: 'organizador_lienzo_mover',
    description: 'Mueve elementos a otra caja del mismo proyecto (o del lienzo, fuera de los proyectos). Con `lienzo` también se mueven tarjetas enteras.',
    inputSchema: {
      type: 'object',
      properties: { proyecto: P_PROYECTO, lienzo: P_LIENZO, ids: { type: 'array', items: { type: 'string' } }, caja: { ...P_CAJA, description: 'Caja de destino. Vacío: la tarjeta del proyecto (o la raíz del lienzo)' } },
      required: ['ids'],
    },
  },
  {
    name: 'organizador_lienzo_borrar',
    description: 'Borra elementos (una caja, con todo lo de dentro) y flechas, por id. Di el proyecto o el lienzo donde están. Antes de borrar algo con contenido, pregunta al usuario.',
    inputSchema: {
      type: 'object',
      properties: { proyecto: P_PROYECTO, lienzo: P_LIENZO, ids: { type: 'array', items: { type: 'string' } }, flechas: { type: 'array', items: { type: 'string' }, description: 'Ids de flechas (los que van entre llaves)' } },
    },
  },
  {
    name: 'organizador_lienzo_tarjeta',
    description: 'Pone la tarjeta de un proyecto en un lienzo. Cada proyecto tiene como mucho una tarjeta entre todos los lienzos. Solo si el usuario dice en qué lienzo.',
    inputSchema: {
      type: 'object',
      properties: { proyecto: P_PROYECTO, lienzo: { type: 'string', description: 'Nombre exacto del lienzo' }, caja: { type: 'string', description: 'Opcional: caja del lienzo (fuera de los proyectos) donde va' } },
      required: ['proyecto', 'lienzo'],
    },
  },
  {
    name: 'organizador_lienzo_diagramas',
    description: 'Cómo se escriben los diagramas (Mermaid, con un vocabulario fijo) para dibujar un proyecto en su tarjeta. Míralo antes de organizador_lienzo_representar.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'organizador_lienzo_representar',
    description:
      'Dibuja (o actualiza) un proyecto entero en su tarjeta con diagramas: cómo se relacionan sus piezas (arquitectura), el camino de un caso de uso (flujo) y sus datos. ' +
      'Cada diagrama se escribe en Mermaid (diagrama de flujo, vocabulario de organizador_lienzo_diagramas) y Ergo lo convierte en cajas y flechas colocadas solas, con un color fijo por tipo de pieza. ' +
      'Úsala para «representa el proyecto X en el lienzo», en vez de añadir piezas sueltas. Si se vuelve a llamar, sustituye lo dibujado antes: manda siempre todo (organizador_lienzo_leer enseña lo último). ' +
      'Lee antes la carpeta o el README del proyecto si lo hay. No copies tareas ni eventos: la tarjeta ya los enseña.',
    inputSchema: {
      type: 'object',
      properties: {
        proyecto: P_PROYECTO,
        resumen: { type: 'string', description: 'Qué es el proyecto, en una o dos frases' },
        arquitectura: { type: 'string', description: 'Obligatorio. Mermaid: las piezas del proyecto y cómo se comunican, agrupadas por dónde corren' },
        flujo: { type: 'string', description: 'Opcional. Mermaid: el camino de un caso de uso principal, con cada paso en el texto de las flechas' },
        datos: { type: 'string', description: 'Opcional. Mermaid: las entidades principales y cómo se relacionan' },
        decisiones: { type: 'array', items: { type: 'string' }, description: 'Opcional. Decisiones de diseño importantes (frases cortas, como mucho 8)' },
        notas: { type: 'array', items: { type: 'string' }, description: 'Opcional. Lo que no cabe en los diagramas (frases cortas, como mucho 8)' },
      },
      required: ['proyecto', 'arquitectura'],
    },
  },
  {
    name: 'organizador_lienzo_crear',
    description: 'Crea un lienzo nuevo, vacío. Solo si el usuario lo pide.',
    inputSchema: { type: 'object', properties: { nombre: { type: 'string' } }, required: ['nombre'] },
  },
];
// nombre de la herramienta del MCP → herramienta de lienzos.js
const ESCRITURA_LIENZO = {
  organizador_lienzo_anadir: 'anadir',
  organizador_lienzo_conectar: 'conectar',
  organizador_lienzo_editar: 'editar',
  organizador_lienzo_mover: 'mover',
  organizador_lienzo_borrar: 'borrar',
  organizador_lienzo_tarjeta: 'tarjeta',
  organizador_lienzo_crear: 'crear_lienzo',
  organizador_lienzo_representar: 'representar',
};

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
        const enLienzos = modelo.lienzos.buscar(args.texto);
        if (!r.length && !enLienzos.length) return `Nada encontrado con "${args.texto}".`;
        const lineas = r.map((x) =>
          x.clase === 'proyecto'
            ? `- proyecto ${x.nombre}${x.alias.length ? ` (alias: ${x.alias.join(', ')})` : ''} · ${x.estado}`
            : x.clase === 'tarea' ? lineaTarea(x) : x.clase === 'evento' ? lineaEvento(x) : lineaNota(x),
        );
        if (enLienzos.length) {
          lineas.push('', 'En los lienzos:');
          for (const x of enLienzos) {
            lineas.push(`- [${x.id}] ${x.tipo === 'conjunto' ? 'caja' : x.tipo}: ${x.texto.replace(/\s+/g, ' ')} · lienzo «${x.lienzoNombre}» · ${x.proyecto ? `proyecto ${x.proyecto}` : 'fuera de los proyectos'}${x.ruta ? ` · en: ${x.ruta}` : ''}`);
          }
        }
        return lineas.join('\n');
      }

      case 'organizador_lienzos':
        return modelo.lienzos.textoLienzos();

      case 'organizador_lienzo_leer':
        return modelo.lienzos.leerAgente(args);

      case 'organizador_lienzo_diagramas':
        return textoDiagramas();

      case 'organizador_lienzo_anadir':
      case 'organizador_lienzo_conectar':
      case 'organizador_lienzo_editar':
      case 'organizador_lienzo_mover':
      case 'organizador_lienzo_borrar':
      case 'organizador_lienzo_tarjeta':
      case 'organizador_lienzo_crear':
      case 'organizador_lienzo_representar': {
        const h = ESCRITURA_LIENZO[nombre];
        if (propuesta) {
          const p = proponer('lienzo', { herramienta: h, args });
          const lista = p.datos.texto && /\n- \[/.test(p.datos.texto) ? `\nLo que se creará al confirmar:\n${p.datos.texto.split('\n').slice(1).join('\n')}` : '';
          return `Propuesto, pendiente de que el usuario lo confirme: ${p.datos.resumen} (en «${p.datos.ruta}»).${lista}`;
        }
        const r = modelo.tx(() => modelo.lienzos.ejecutar(h, args, meta));
        alCambiar({ t: 'cambio', contexto: h === 'tarjeta' || h === 'crear_lienzo' });
        return r.texto;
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
          serverInfo: { name: 'organizador', version: '1.1.0' },
          instructions:
            'Organizador personal (Ergo): tareas, eventos, notas e ideas por proyectos, y lienzos (pizarras infinitas) con una tarjeta por proyecto. ' +
            'Para apuntar, consulta antes organizador_proyectos y usa el nombre exacto del proyecto. ' +
            'En los lienzos, lo de un proyecto se escribe con `proyecto` (va a su tarjeta); `lienzo` solo para lo que no es de ningún proyecto.',
        });
      case 'ping':
        return ok({});
      case 'tools/list':
        return ok({ tools: quien.tipo === 'propuesta' ? [...HERRAMIENTAS, ...HERRAMIENTAS_LIENZO, CREAR_TIPO] : [...HERRAMIENTAS, ...HERRAMIENTAS_LIENZO] });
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
