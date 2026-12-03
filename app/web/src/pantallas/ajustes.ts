// Ajustes, como la Configuración de Windows: secciones a la izquierda y, en cada una, recuadros con filas
// «nombre y explicación | control». Lo que se cambia se guarda al momento, salvo las reglas del agente (texto largo).
import { el, icono, boton, dialogo, aviso, entrada, selectCampo, areaTexto, confirmar, errorCarga, esqueleto, marca, vaciar } from '../ui';
import { get, put, post, patch, borrar } from '../api';
import { escritorio } from '../escritorio';
import { haceTiempo } from '../fechas';
import { VERSION } from '../cambios';
import { estadoActualizacion, alCambiarActualizacion } from '../actualizaciones';
import { tema, ponerTema, type Contexto, type Pantalla } from '../marco';
import type { Tipo, Dispositivo, AjustesAvisos } from '../tipos';

type Seccion = 'aplicacion' | 'aspecto' | 'avisos' | 'agente' | 'tipos' | 'dispositivos';
const SECCIONES: [Seccion, string, string][] = [
  ['aplicacion', 'Aplicación', 'pc'], ['aspecto', 'Aspecto', 'hoy'], ['avisos', 'Avisos al móvil', 'alerta'],
  ['agente', 'Agente', 'agente'], ['tipos', 'Tipos de apunte', 'nota'], ['dispositivos', 'Dispositivos', 'capas'],
];

// ---------- piezas de la pantalla ----------
// Cabecera de la sección: título, para qué sirve y, si hay, su acción principal
const cabecera = (titulo: string, intro: string, accion?: Node) =>
  el('header', { clase: 'aj-cabecera' }, el('div', null, el('h1', null, titulo), el('p', null, intro)), accion ?? null);
// Grupo de opciones con su título pequeño
const grupo = (titulo: string | null, ...filas: (Node | null)[]) =>
  el('section', { clase: 'aj-grupo' }, titulo ? el('h2', null, titulo) : null, el('div', { clase: 'aj-tarjeta' }, filas));
// Fila: icono, nombre y explicación a la izquierda; el control a la derecha
const fila = (op: { icono?: string; estado?: 'ok' | 'mal'; titulo: string; texto?: string | Node; control?: Node | null }) =>
  el('div', { clase: 'aj-fila' },
    op.icono ? el('span', { clase: `aj-icono${op.estado ? ` ${op.estado}` : ''}` }, icono(op.icono, 'i16')) : null,
    el('div', { clase: 'aj-texto' }, el('span', { clase: 't' }, op.titulo), op.texto ? el('span', { clase: 'd' }, op.texto) : null),
    op.control ? el('div', { clase: 'aj-control' }, op.control) : null);
// Interruptor de encendido y apagado
function interruptor(valor: boolean, etiqueta: string, alCambiar: (v: boolean) => unknown) {
  const b = el('button', { type: 'button', clase: 'interruptor', role: 'switch', 'aria-checked': String(valor), 'aria-label': etiqueta },
    el('span', { clase: 'bola' }), el('span', { clase: 'txt' }, valor ? 'Activado' : 'Desactivado'));
  b.addEventListener('click', () => {
    const v = b.getAttribute('aria-checked') !== 'true';
    b.setAttribute('aria-checked', String(v));
    b.querySelector('.txt')!.textContent = v ? 'Activado' : 'Desactivado';
    alCambiar(v);
  });
  return b;
}
// Botones de una sola elección (como el tema)
function segmentos<T extends string>(opciones: [T, string][], valor: T, etiqueta: string, alCambiar: (v: T) => void) {
  const g = el('div', { clase: 'radios', role: 'radiogroup', 'aria-label': etiqueta });
  const pintar = (v: T) => g.replaceChildren(...opciones.map(([k, t]) =>
    el('button', { type: 'button', role: 'radio', 'aria-checked': String(k === v), clase: k === v ? 'on' : '', on: { click: () => (alCambiar(k), pintar(k)) } }, t)));
  pintar(valor);
  return g;
}

export function pantallaAjustes(ctx: Contexto, seccion: Seccion): Pantalla {
  if (!SECCIONES.some(([s]) => s === seccion)) seccion = 'aplicacion';
  const cuerpo = el('div', { clase: 'aj-pagina' });
  ctx.herramientas.classList.add('oculto');
  ctx.contenido.append(el('div', { clase: 'ajustes' },
    el('nav', { clase: 'ajustes-menu', 'aria-label': 'Secciones de ajustes' },
      el('div', { clase: 'lateral-cabecera' }, 'Ajustes'),
      SECCIONES.map(([s, t, i]) =>
        el('a', { clase: `nav${s === seccion ? ' sel' : ''}`, href: `/ajustes/${s}`, 'data-ruta': '', 'aria-current': s === seccion ? 'page' : undefined },
          el('span', { clase: 'i' }, icono(i)), el('span', { clase: 't' }, t)))),
    el('div', { clase: 'ajustes-cuerpo' }, cuerpo)));
  ctx.titulo('Ajustes');

  async function conCarga(fn: () => Promise<void>) {
    cuerpo.replaceChildren(esqueleto(8));
    try {
      await fn();
    } catch (e: any) {
      vaciar(cuerpo, errorCarga(e.message, () => conCarga(fn)));
    }
  }
  const guardado = () => aviso('Guardado.');
  let quitarOyente: () => void = () => {};

  const secciones: Record<Seccion, () => Promise<void> | void> = {
    aplicacion: () => conCarga(async () => {
      // la fila de actualizaciones cambia sola con cada paso (buscando, descargando, lista…)
      const filaAct = el('div');
      const pintarAct = () => {
        const e = estadoActualizacion();
        const icono = e.tipo === 'ok' ? 'check' : e.tipo === 'error' || e.tipo === 'aviso' ? 'alerta' : e.tipo === 'actualizar' ? 'rayo' : 'circulo';
        filaAct.replaceChildren(fila({
          icono, estado: e.tipo === 'ok' ? 'ok' : e.tipo === 'error' ? 'mal' : undefined, titulo: e.tipo === 'progreso' ? 'Actualizando' : 'Versión de Ergo',
          texto: e.texto,
          control: e.tipo === 'progreso' ? el('span', { clase: 'girando', 'aria-label': 'En marcha' })
            : e.accion ? boton(e.accion.texto, { tipo: e.tipo === 'actualizar' ? 'principal' : 'secundario', alPulsar: e.accion.fn }) : null,
        }));
      };
      pintarAct();
      quitarOyente();
      quitarOyente = alCambiarActualizacion(pintarAct);
      const esc = escritorio();
      const est = esc ? await esc.estado() : null;
      const { ultima } = await get<{ ultima: { version: string; url: string; tamano: number } | null }>('/api/descargas');
      const inicio = esc?.inicio ? await esc.inicio.estado().catch(() => null) : null;
      vaciar(cuerpo, 
        cabecera('Aplicación', 'Ergo en este PC: el icono junto al reloj, Mayús+F2 desde cualquier programa y el chat con tu Claude Code.'),
        el('div', { clase: 'aj-producto' }, marca(48),
          el('div', null, el('strong', null, 'Ergo'), el('span', null, `Versión ${VERSION}`))),
        grupo('Actualizaciones', filaAct),
        est ? grupo('Este PC',
          fila({ icono: est.dispositivo ? 'check' : 'alerta', estado: est.dispositivo ? 'ok' : 'mal', titulo: 'Conexión',
            texto: est.dispositivo ? `Conectado como «${est.dispositivo.nombre}».` : 'Sin conectar. Cierra sesión y vuelve a entrar.' }),
          fila({ icono: est.claude.instalado && est.claude.sesion ? 'check' : 'alerta', estado: est.claude.instalado && est.claude.sesion ? 'ok' : 'mal', titulo: 'Claude Code', texto: est.claude.mensaje }),
          fila({ icono: est.mcp ? 'check' : 'alerta', estado: est.mcp ? 'ok' : 'mal', titulo: 'MCP «organizador»',
            texto: est.mcp ? 'Cualquier sesión de Claude Code de este PC puede apuntar y leer en Ergo.' : 'No está registrado en Claude Code. Cierra sesión y vuelve a entrar.' }),
          inicio !== null ? fila({ icono: 'rayo', titulo: 'Abrir Ergo al iniciar Windows', texto: 'Arranca escondido junto al reloj, listo para Mayús+F2.',
            control: interruptor(inicio, 'Abrir Ergo al iniciar Windows', (v) => esc!.inicio!.poner(v).then(guardado)) }) : null)
          : null,
        grupo('Instalar en otro PC',
          fila({ icono: 'pc', titulo: 'Instalador para Windows',
            texto: ultima ? `Versión ${ultima.version} · ${(ultima.tamano / 1048576).toFixed(0)} MB. La primera vez, Windows puede avisar de que no está firmado: «Más información» y «Ejecutar de todas formas».` : 'Todavía no hay instalador publicado.',
            control: ultima ? boton('Copiar el enlace', { tipo: 'secundario', alPulsar: async () => {
              await navigator.clipboard.writeText(new URL('/descargas/ultima', location.origin).href);
              aviso('Enlace copiado. Ábrelo en el otro PC.');
            } }) : null })));
    }),

    aspecto: () => {
      vaciar(cuerpo, 
        cabecera('Aspecto', 'Cómo se ve Ergo en este PC.'),
        grupo('Tema',
          fila({ icono: 'hoy', titulo: 'Modo', texto: '«Como Windows» cambia solo cuando cambias el modo de Windows.',
            control: segmentos([['sistema', 'Como Windows'], ['claro', 'Claro'], ['oscuro', 'Oscuro']], tema(), 'Tema', (t) => ponerTema(t)) })));
    },

    avisos: () => conCarga(async () => {
      const { avisos: a } = await get<{ avisos: AjustesAvisos }>('/api/ajustes/avisos');
      const guardar = (cambios: Partial<AjustesAvisos>) => patch('/api/ajustes/avisos', cambios).then(guardado).catch((e) => aviso(e.message, 'error'));
      const manana = entrada(a.hora_manana, { type: 'time', clase: 'campo', 'aria-label': 'Hora del aviso de las tareas del día' });
      manana.addEventListener('change', () => manana.value && guardar({ hora_manana: manana.value }));
      const eventoMin = selectCampo([['0', 'A la hora'], ['5', '5 min antes'], ['10', '10 min antes'], ['15', '15 min antes'], ['30', '30 min antes'], ['60', '1 hora antes']], String(a.aviso_evento_min), { 'aria-label': 'Margen de los eventos' });
      eventoMin.addEventListener('change', () => guardar({ aviso_evento_min: Number(eventoMin.value) }));
      const horaResumen = entrada(a.resumen_hora, { type: 'time', clase: 'campo', disabled: !a.resumen_activo, 'aria-label': 'Hora del resumen' });
      horaResumen.addEventListener('change', () => horaResumen.value && guardar({ resumen_hora: horaResumen.value }));
      vaciar(cuerpo, 
        cabecera('Avisos al móvil', 'Te llegan al móvil aunque todos tus PCs estén apagados.'),
        grupo('Cada día',
          fila({ icono: 'hoy', titulo: 'Tareas del día', texto: 'Un aviso con lo que vence hoy y los eventos de todo el día.', control: manana }),
          fila({ icono: 'nota', titulo: 'Resumen diario', texto: 'Todo en un solo aviso, en lugar del de las tareas del día.',
            control: interruptor(a.resumen_activo, 'Resumen diario', (v) => ((horaResumen.disabled = !v), guardar({ resumen_activo: v }))) }),
          fila({ icono: 'calendario', titulo: 'Hora del resumen', control: horaResumen })),
        grupo('Eventos',
          fila({ icono: 'evento', titulo: 'Aviso antes de cada evento', texto: 'El margen que se pone a los eventos nuevos. Cada evento puede tener el suyo.', control: eventoMin })));
    }),

    agente: () => conCarga(async () => {
      const { reglas } = await get<{ reglas: string }>('/api/reglas');
      const texto = areaTexto(reglas, { clase: 'campo reglas', 'aria-label': 'Reglas del agente' });
      const guardar = async () => {
        await put('/api/reglas', { reglas: texto.value });
        aviso('Reglas guardadas. El agente las usará desde tu próximo mensaje.');
      };
      texto.addEventListener('keydown', (e) => (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && (e.preventDefault(), guardar().catch((er) => aviso(er.message, 'error'))));
      vaciar(cuerpo, 
        cabecera('Agente', 'Cómo quieres que entienda tus mensajes. Vale para todos tus PCs.',
          boton('Guardar reglas', { tipo: 'principal', grande: true, atajo: 'Ctrl+S', alPulsar: guardar })),
        grupo('Reglas', el('div', { clase: 'aj-libre' }, texto,
          el('p', { clase: 'd' }, 'Los proyectos, los lienzos, los tipos de apunte y la fecha de hoy se le añaden solos.'))));
    }),

    tipos: () => conCarga(async () => {
      const { tipos } = await get<{ tipos: Tipo[] }>('/api/tipos');
      const guarda: Record<string, string> = { tarea: 'tarea', evento: 'evento', nota: 'nota', proyecto: 'proyecto', pregunta: 'respuesta' };
      const filaTipo = (t: Tipo) => {
        // el ejemplo, debajo de lo que hace: así la descripción tiene todo el ancho
        const f = fila({ titulo: t.nombre,
          texto: el('span', { clase: 'aj-desc' }, t.descripcion, t.ejemplo ? el('span', { clase: 'mono ejemplo' }, t.ejemplo) : null),
          control: el('div', { clase: 'aj-meta' },
            el('span', { clase: 'chip' }, `guarda ${guarda[t.base] ?? t.base}`), t.fijo ? el('span', { clase: 'chip' }, 'fijo') : null,
            el('span', { clase: 'flecha' }, icono('derecha', 'i12'))) });
        f.classList.add('clic');
        f.tabIndex = 0;
        f.title = 'Editar';
        f.addEventListener('click', () => editarTipo(t));
        f.addEventListener('keydown', (e) => e.key === 'Enter' && editarTipo(t));
        return f;
      };
      vaciar(cuerpo, 
        cabecera('Tipos de apunte', 'Lo que el agente sabe apuntar. Si escribes algo que no encaja, te propone un tipo nuevo.',
          boton('Nuevo tipo', { tipo: 'principal', grande: true, alPulsar: () => editarTipo() })),
        grupo('Fijos', ...tipos.filter((t) => t.fijo).map(filaTipo)),
        tipos.some((t) => !t.fijo) ? grupo('Tuyos', ...tipos.filter((t) => !t.fijo).map(filaTipo)) : null);
    }),

    dispositivos: () => conCarga(async () => {
      const { dispositivos } = await get<{ dispositivos: Dispositivo[] }>('/api/dispositivos');
      const esc = escritorio();
      const yo = esc ? (await esc.estado()).dispositivo?.id : null;
      const activos = dispositivos.filter((d) => !d.anulado);
      const anulados = dispositivos.filter((d) => d.anulado);
      const filaPc = (d: Dispositivo) => fila({ icono: 'pc', estado: d.anulado ? 'mal' : undefined, titulo: d.nombre + (d.id === yo ? ' · este PC' : ''),
        texto: d.anulado ? 'Acceso anulado.' : `Último uso: ${d.ultimo_uso ? haceTiempo(d.ultimo_uso) : 'sin usar'} · alta ${haceTiempo(d.creado)}`,
        control: !d.anulado
          ? boton('Anular acceso', { tipo: 'peligro', alPulsar: async () => {
            if (!(await confirmar(`¿Anular el acceso de ${d.nombre}?`, 'Ese PC dejará de poder usar el chat y el MCP. Para volver a usarlo, habrá que iniciar sesión otra vez en él.', 'Anular acceso'))) return;
            await post(`/api/dispositivos/${d.id}/anular`);
            aviso('Acceso anulado.');
            secciones.dispositivos();
          } })
          : boton('Quitar de la lista', { tipo: 'secundario', alPulsar: async () => (await borrar(`/api/dispositivos/${d.id}`), secciones.dispositivos()) }) });
      vaciar(cuerpo, 
        cabecera('Dispositivos', 'Cada PC con la aplicación tiene su propio acceso al chat y al MCP. Si dejas de usar uno, anula su acceso.'),
        activos.length ? grupo('Con acceso', ...activos.map(filaPc))
          : grupo(null, fila({ icono: 'pc', titulo: 'Ningún PC conectado todavía', texto: 'Instala la aplicación de escritorio e inicia sesión en ella.' })),
        anulados.length ? grupo('Anulados', ...anulados.map(filaPc)) : null);
    }),
  };

  function editarTipo(t?: Tipo) {
    const d = dialogo(t ? `Tipo «${t.nombre}»` : 'Nuevo tipo de apunte', t?.fijo ? 'Es un tipo fijo: puedes cambiar el ejemplo y la descripción.' : 'El agente lo reconocerá en todos tus PCs.');
    const nombre = entrada(t?.nombre ?? '', { placeholder: 'compra', disabled: !!t?.fijo });
    const base = selectCampo([['tarea', 'una tarea'], ['evento', 'un evento'], ['nota', 'una nota']], t?.base ?? 'nota', { disabled: !!t?.fijo });
    const ejemplo = entrada(t?.ejemplo ?? '', { placeholder: 'compra: leche y pan' });
    const desc = areaTexto(t?.descripcion ?? '', { rows: 3, placeholder: 'Una nota por cada cosa que comprar, en el proyecto casa.' });
    const error = el('div', { clase: 'error' });
    d.cuerpo.append(el('div', { clase: 'form-dialogo' },
      el('label', { clase: 'etiqueta-campo' }, 'Nombre'), nombre, el('label', { clase: 'etiqueta-campo' }, 'Guarda'), base,
      el('label', { clase: 'etiqueta-campo' }, 'Se escribe'), ejemplo, el('label', { clase: 'etiqueta-campo' }, 'Qué hace'), desc, error));
    d.pie.append(
      t && !t.fijo ? el('span', { clase: 'izquierda' }, boton('Borrar tipo', { tipo: 'peligro', alPulsar: async () => {
        if (!(await confirmar(`¿Borrar el tipo «${t.nombre}»?`, 'Lo ya apuntado con este tipo se queda. El agente dejará de reconocerlo.', 'Borrar tipo'))) return;
        await borrar(`/api/tipos/${t.id}`);
        d.cerrar();
        secciones.tipos();
      } })) : el('span', { clase: 'izquierda' }),
      boton('Cancelar', { tipo: 'secundario', grande: true, alPulsar: () => d.cerrar() }),
      boton(t ? 'Guardar cambios' : 'Crear tipo', { tipo: 'principal', grande: true, alPulsar: async () => {
        if (!nombre.value.trim() || !desc.value.trim()) return void (error.textContent = 'Escribe el nombre y qué hace.');
        const cuerpoTipo = { nombre: nombre.value.trim(), base: base.value, ejemplo: ejemplo.value.trim(), descripcion: desc.value.trim() };
        try {
          if (t) await patch(`/api/tipos/${t.id}`, cuerpoTipo);
          else await post('/api/tipos', cuerpoTipo);
          aviso(t ? 'Cambios guardados.' : 'Tipo creado. El agente ya lo reconoce.');
          d.cerrar();
          secciones.tipos();
        } catch (e: any) {
          error.textContent = e.message;
        }
      } }));
  }

  secciones[seccion]();
  return {
    recargar: seccion === 'agente' || seccion === 'aspecto' || seccion === 'avisos' ? undefined : () => secciones[seccion](),
    destruir: () => quitarOyente(),
  };
}
