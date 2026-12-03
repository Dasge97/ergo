// Ajustes: reglas del agente, tipos de apunte, dispositivos, avisos, aspecto y aplicación de escritorio.
import { el, icono, boton, dialogo, aviso, entrada, selectCampo, areaTexto, confirmar, errorCarga, esqueleto } from '../ui';
import { get, put, post, patch, borrar } from '../api';
import { escritorio } from '../escritorio';
import { haceTiempo } from '../fechas';
import { tema, ponerTema, type Contexto, type Pantalla } from '../marco';
import type { Tipo, Dispositivo, AjustesAvisos } from '../tipos';

type Seccion = 'agente' | 'tipos' | 'dispositivos' | 'avisos' | 'aspecto' | 'aplicacion';
const SECCIONES: [Seccion, string, string][] = [
  ['agente', 'Agente', 'agente'], ['tipos', 'Tipos de apunte', 'nota'], ['dispositivos', 'Dispositivos', 'pc'],
  ['avisos', 'Avisos al móvil', 'alerta'], ['aspecto', 'Aspecto', 'hoy'], ['aplicacion', 'Aplicación', 'circulo-check'],
];

export function pantallaAjustes(ctx: Contexto, seccion: Seccion): Pantalla {
  if (!SECCIONES.some(([s]) => s === seccion)) seccion = 'agente';
  const cuerpo = el('div', { clase: 'ajustes-cuerpo' });
  ctx.herramientas.classList.add('oculto');
  ctx.contenido.append(el('div', { clase: 'ajustes' },
    el('nav', { clase: 'ajustes-menu', 'aria-label': 'Secciones de ajustes' }, SECCIONES.map(([s, t, i]) =>
      el('a', { clase: `nav${s === seccion ? ' sel' : ''}`, href: `/ajustes/${s}`, 'data-ruta': '' }, el('span', { clase: 'i' }, icono(i)), el('span', { clase: 't' }, t)))),
    cuerpo));
  ctx.titulo('Ajustes');
  const titulo = (t: string, intro: string) => [el('h1', null, t), el('p', { clase: 'intro' }, intro)];
  const par = (etiqueta: string, control: Node, ayuda?: string) => el('div', { clase: 'par' }, el('label', { clase: 'etiqueta-campo' }, etiqueta), control, ayuda ? el('span', { clase: 'ayuda' }, ayuda) : null);

  async function conCarga(fn: () => Promise<void>) {
    cuerpo.replaceChildren(esqueleto(8));
    try {
      await fn();
    } catch (e: any) {
      cuerpo.replaceChildren(errorCarga(e.message, () => conCarga(fn)));
    }
  }

  const secciones: Record<Seccion, () => Promise<void> | void> = {
    agente: () => conCarga(async () => {
      const { reglas } = await get<{ reglas: string }>('/api/reglas');
      const texto = areaTexto(reglas, { clase: 'campo reglas', 'aria-label': 'Reglas del agente' });
      cuerpo.replaceChildren(...titulo('Reglas del agente', 'Cómo quieres que entienda tus mensajes. Valen para todos tus PCs. Los proyectos, los tipos de apunte y la fecha de hoy se le añaden solos.'),
        el('div', { clase: 'form ancho' }, texto, el('div', { clase: 'fila-botones' }, boton('Guardar reglas', { tipo: 'principal', grande: true, atajo: 'Ctrl+S', alPulsar: guardar }))));
      async function guardar() {
        await put('/api/reglas', { reglas: texto.value });
        aviso('Reglas guardadas. El agente las usará desde tu próximo mensaje.');
      }
      texto.addEventListener('keydown', (e) => (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && (e.preventDefault(), guardar().catch((er) => aviso(er.message, 'error'))));
    }),

    tipos: () => conCarga(async () => {
      const { tipos } = await get<{ tipos: Tipo[] }>('/api/tipos');
      const base: Record<string, string> = { tarea: 'tarea', evento: 'evento', nota: 'nota', proyecto: 'proyecto', pregunta: 'respuesta' };
      cuerpo.replaceChildren(...titulo('Tipos de apunte', 'Lo que el agente sabe apuntar. Si le escribes algo que no encaja, te propone un tipo nuevo y aparece aquí al confirmarlo.'),
        el('div', { clase: 'fila-botones', style: 'margin-bottom:12px' }, boton('Nuevo tipo', { tipo: 'principal', alPulsar: () => editarTipo() })),
        el('table', { clase: 'tabla' },
          el('thead', null, el('tr', null, el('th', null, 'Tipo'), el('th', null, 'Guarda'), el('th', null, 'Cómo se escribe'), el('th', null, 'Qué hace'))),
          el('tbody', null, tipos.map((t) => el('tr', { clase: 'clic', on: { dblclick: () => editarTipo(t) }, title: 'Doble clic para editar' },
            el('td', null, el('strong', null, t.nombre), t.fijo ? el('span', { clase: 'sec' }, ' · fijo') : null),
            el('td', { clase: 'mono', style: 'font-size:12px' }, base[t.base] ?? t.base),
            el('td', { clase: 'mono sec', style: 'font-size:12px' }, t.ejemplo || '—'),
            el('td', null, t.descripcion))))));
    }),

    dispositivos: () => conCarga(async () => {
      const { dispositivos } = await get<{ dispositivos: Dispositivo[] }>('/api/dispositivos');
      const esc = escritorio();
      const yo = esc ? (await esc.estado()).dispositivo?.id : null;
      cuerpo.replaceChildren(...titulo('Dispositivos', 'Cada PC con la aplicación tiene su propio acceso al chat y al MCP. Si dejas de usar un PC, anula su acceso.'),
        dispositivos.length ? el('table', { clase: 'tabla' },
          el('thead', null, el('tr', null, el('th', null, 'PC'), el('th', null, 'Último uso'), el('th', null, 'Alta'), el('th', null))),
          el('tbody', null, dispositivos.map((d) => el('tr', null,
            el('td', null, el('strong', null, d.nombre), d.id === yo ? el('span', { clase: 'sec' }, ' · este PC') : null, d.anulado ? el('span', { style: 'color:var(--t-atrasada)' }, ' · anulado') : null),
            el('td', { clase: 'sec' }, d.ultimo_uso ? haceTiempo(d.ultimo_uso) : 'sin usar'),
            el('td', { clase: 'sec' }, haceTiempo(d.creado)),
            el('td', { style: 'text-align:right' }, !d.anulado
              ? boton('Anular acceso', { tipo: 'peligro', alPulsar: async () => {
                if (!(await confirmar(`¿Anular el acceso de ${d.nombre}?`, 'Ese PC dejará de poder usar el chat y el MCP. Para volver a usarlo, habrá que iniciar sesión otra vez en él.', 'Anular acceso'))) return;
                await post(`/api/dispositivos/${d.id}/anular`);
                aviso('Acceso anulado.');
                secciones.dispositivos();
              } })
              : boton('Quitar de la lista', { alPulsar: async () => (await borrar(`/api/dispositivos/${d.id}`), secciones.dispositivos()) }))))))
          : el('p', { clase: 'sec' }, 'Ningún PC conectado todavía. Instala la aplicación de escritorio e inicia sesión en ella.'));
    }),

    avisos: () => conCarga(async () => {
      const { avisos: a } = await get<{ avisos: AjustesAvisos }>('/api/ajustes/avisos');
      const manana = entrada(a.hora_manana, { type: 'time', clase: 'campo corto' });
      const eventoMin = selectCampo([['0', 'a la hora'], ['5', '5 min antes'], ['10', '10 min antes'], ['15', '15 min antes'], ['30', '30 min antes'], ['60', '1 hora antes']], String(a.aviso_evento_min), { clase: 'campo corto' });
      const resumen = el('input', { type: 'checkbox', clase: 'casilla', checked: a.resumen_activo, id: 'resumen' });
      const horaResumen = entrada(a.resumen_hora, { type: 'time', clase: 'campo corto' });
      const parResumen = par('Hora del resumen', horaResumen);
      const pintar = () => (parResumen.style.display = resumen.checked ? '' : 'none');
      resumen.addEventListener('change', pintar);
      pintar();
      cuerpo.replaceChildren(...titulo('Avisos al móvil', 'Te llegan por ntfy aunque todos tus PCs estén apagados.'),
        el('div', { clase: 'form' },
          par('Tareas que vencen hoy', manana, 'Un aviso con las tareas del día y los eventos de todo el día.'),
          par('Eventos con hora, por defecto', eventoMin, 'Cada evento puede tener el suyo.'),
          el('label', { style: 'display:flex;gap:8px;align-items:center', for: 'resumen' }, resumen, 'Resumen diario en un solo aviso (sustituye al de las tareas del día)'),
          parResumen,
          el('div', { clase: 'fila-botones' }, boton('Guardar avisos', { tipo: 'principal', grande: true, alPulsar: async () => {
            await patch('/api/ajustes/avisos', { hora_manana: manana.value, resumen_activo: resumen.checked, resumen_hora: horaResumen.value, aviso_evento_min: Number(eventoMin.value) });
            aviso('Avisos guardados.');
          } }))));
    }),

    aspecto: () => {
      const radios = el('div', { clase: 'radios', role: 'radiogroup', 'aria-label': 'Tema' });
      const pintar = () => radios.replaceChildren(...(['sistema', 'claro', 'oscuro'] as const).map((t) =>
        el('button', { type: 'button', role: 'radio', 'aria-checked': String(tema() === t), clase: tema() === t ? 'on' : '', on: { click: () => (ponerTema(t), pintar()) } },
          t === 'sistema' ? 'Como Windows' : t === 'claro' ? 'Claro' : 'Oscuro')));
      pintar();
      cuerpo.replaceChildren(...titulo('Aspecto', 'Se guarda en este PC.'), el('div', { clase: 'form' }, par('Tema', radios)));
    },

    aplicacion: () => conCarga(async () => {
      const { ultima } = await get<{ ultima: { version: string; url: string; tamano: number } | null }>('/api/descargas');
      const esc = escritorio();
      const est = esc ? await esc.estado() : null;
      const linea = (ok: boolean, texto: string) => el('div', { clase: 'estado-linea' }, el('span', { clase: ok ? 'ok' : 'mal' }, icono(ok ? 'check' : 'alerta')), el('span', null, texto));
      cuerpo.replaceChildren(...titulo('Aplicación de escritorio', 'Icono junto al reloj, Mayús+F2 desde cualquier programa y el chat con tu Claude Code. Se actualiza sola.'),
        el('div', { clase: 'form' },
          est ? el('div', null,
            linea(true, `Instalada, versión ${est.version}`),
            linea(!!est.dispositivo, est.dispositivo ? `Conectada como «${est.dispositivo.nombre}»` : 'Sin conectar. Cierra sesión y vuelve a entrar.'),
            linea(est.claude.instalado && est.claude.sesion, est.claude.mensaje),
            linea(est.mcp, est.mcp ? 'MCP «organizador» registrado en Claude Code: cualquier sesión de este PC puede apuntar y leer.' : 'El MCP no está registrado en Claude Code.')) : null,
          ultima
            ? el('div', { style: 'display:flex;gap:12px;align-items:center' },
              el('a', { clase: 'btn principal grande', href: ultima.url, download: '' }, 'Descargar para Windows'),
              el('span', { clase: 'sec' }, `Versión ${ultima.version} · ${(ultima.tamano / 1048576).toFixed(0)} MB`))
            : el('p', { clase: 'sec' }, 'Todavía no hay instalador publicado.'),
          el('p', { clase: 'ayuda' }, 'Windows puede avisar de que no está firmada la primera vez: «Más información» y «Ejecutar de todas formas».')));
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
  return { recargar: seccion === 'agente' || seccion === 'aspecto' ? undefined : () => secciones[seccion]() };
}
