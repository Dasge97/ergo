// Registro de cambios de Ergo, de la versión más nueva a la más vieja.
// La primera es la versión de la web. Al publicar, se añade una entrada arriba: la web la enseña al
// actualizarse y en la barra de estado, y `vite build` escribe dist/version.json para que las ventanas
// abiertas sepan que hay una versión nueva (ver actualizaciones.ts).
// `app`: versión de la aplicación de escritorio que salió con esa versión (si cambió).

export interface Version {
  version: string;
  fecha: string;
  app?: string;
  cambios: string[];
}

export const CAMBIOS: Version[] = [
  {
    version: '1.8.1',
    fecha: '2026-12-04',
    app: '1.8.1',
    cambios: [
      'Cada proyecto del lienzo es una caja grande con sitio libre, y entre un proyecto y otro hay mucha separación.',
      'Con el lienzo alejado, el nombre de cada proyecto se ve grande encima de su tarjeta.',
      'Botón «Ver solo el lienzo» (Ctrl+Mayús+F) para esconder la barra lateral y el panel del agente. La barra lateral sola, con Ctrl+B.',
      'Al chat se le pueden pasar archivos (fotos, PDF, texto…) con el clip, arrastrándolos o pegándolos.',
    ],
  },
  {
    version: '1.8.0',
    fecha: '2026-12-04',
    app: '1.8.0',
    cambios: [
      'Los proyectos del lienzo se dibujan con diagramas: cómo se relacionan sus piezas, el camino principal y sus datos.',
      'Cada tipo de pieza tiene su color (componente, datos, persona, servicio externo, cola) y Ergo coloca todo siguiendo las flechas.',
      'Los cambios del agente en el panel derecho, en una lista compacta y separada del chat.',
    ],
  },
  {
    version: '1.7.0',
    fecha: '2026-12-04',
    app: '1.7.0',
    cambios: [
      'Plantillas para dibujar un proyecto entero en su tarjeta del lienzo: Software, Negocio e Investigación o personal.',
      'Cada sección va siempre en el mismo sitio y con el mismo aspecto. Pídele al agente «representa X en el lienzo».',
      'Si se lo vuelves a pedir, actualiza lo que hay sin duplicar, y lo que pusiste tú a mano no se toca.',
    ],
  },
  {
    version: '1.6.1',
    fecha: '2026-12-03',
    app: '1.6.1',
    cambios: ['Ajustes más limpios: sin el título y la descripción que repetían lo que ya dice el menú de la izquierda.'],
  },
  {
    version: '1.6.0',
    fecha: '2026-12-03',
    app: '1.6.0',
    cambios: [
      'Ajustes nuevos, como la Configuración de Windows: secciones a la izquierda y opciones ordenadas en recuadros. Lo que cambias se guarda al momento.',
      'Al abrir Ergo sale el logo con una barra de carga hasta que la ventana está lista.',
      'Siempre ves en qué paso está la actualización: buscando, descargando con su porcentaje, lista, instalando o al día. Abajo junto a la versión y en Ajustes → Aplicación.',
      'Ya no sale «se ha actualizado» mientras aún falta instalar algo.',
      'En Ajustes → Aplicación puedes elegir si Ergo se abre al iniciar Windows.',
    ],
  },
  {
    version: '1.5.0',
    fecha: '2026-12-03',
    app: '1.5.0',
    cambios: [
      'Una sola actualización para todo Ergo: la ventana y la aplicación llevan siempre el mismo número.',
      'Si hay una versión nueva sale «Actualizar». Al pulsarlo, Ergo la descarga, enseña cuánto lleva, se cierra y se abre ya actualizado.',
      'Ya no sale «Descargando» por su cuenta.',
    ],
  },
  {
    version: '1.4.3',
    fecha: '2026-12-03',
    cambios: [
      'Después de actualizarse, Ergo enseña lo nuevo en una ventana pequeña. Sale cada vez que abres Ergo hasta que la cierras.',
      'El aviso de actualización ya no repite el número de versión: solo dice que hay una lista para instalar.',
    ],
  },
  {
    version: '1.4.2',
    fecha: '2026-12-03',
    app: '1.4.2',
    cambios: [
      'Un solo número de versión, como en VS Code. Si hay una versión nueva, sale el botón «Actualizar» arriba y en la barra de abajo, y no se quita hasta actualizar.',
      '«Actualizar» recarga Ergo o, si cambia la aplicación, la cierra, la instala y la vuelve a abrir ya actualizada.',
      'La franja de aviso es más fina y de colores más fuertes.',
      'Ergo ya no puede cerrarse solo al abrirlo para instalar una versión nueva.',
    ],
  },
  {
    version: '1.4.1',
    fecha: '2026-12-03',
    cambios: ['La barra de abajo ya no sube a media pantalla al pulsar «Vale» en la franja de la versión nueva.'],
  },
  {
    version: '1.4.0',
    fecha: '2026-12-03',
    app: '1.4.0',
    cambios: [
      'Actualizaciones automáticas. Si estás usando Ergo, una franja arriba avisa de la versión nueva con un botón para recargar o reiniciar. Si la ventana está escondida, se actualiza sola.',
      'Después de actualizarse, Ergo avisa de la versión nueva hasta que pulses «Vale».',
      'La versión aparece en la barra de abajo. Al pulsarla se abren los cambios de cada versión.',
    ],
  },
  {
    version: '1.3.0',
    fecha: '2026-12-03',
    app: '1.3.0',
    cambios: [
      'Lienzos: pizarras infinitas con títulos, textos, listas, imágenes, cajas y flechas.',
      'Cada proyecto tiene su tarjeta en un lienzo, con sus tareas abiertas y su próximo evento.',
      'El agente escribe en los lienzos por proyecto y te lo propone con la ruta completa.',
      'Lo que hacen en un lienzo las sesiones de Claude de fuera de Ergo queda marcado y se puede deshacer.',
      'Desde la ficha de un proyecto, botón para ver su tarjeta o ponerla en un lienzo.',
    ],
  },
  {
    version: '1.2.0',
    fecha: '2026-12-03',
    app: '1.2.0',
    cambios: [
      'La aplicación se llama Ergo, con su icono nuevo.',
      'Web de presentación con el botón de descarga y límites de descarga por conexión.',
      'Código publicado con licencia MIT.',
    ],
  },
  {
    version: '1.1.0',
    fecha: '2026-12-03',
    app: '1.1.2',
    cambios: [
      'Rediseño como aplicación de escritorio: menús, pestañas, lista con columnas, panel de detalle y barra de estado.',
      'Una sola pantalla «Notas» con lo escrito con Mayús + F2 arriba.',
      'Notas dentro de cada tarea y vista Agenda en el calendario.',
      'La barra de cada pantalla va en la fila de las pestañas.',
    ],
  },
  {
    version: '1.0.0',
    fecha: '2026-12-02',
    app: '1.0.0',
    cambios: [
      'Primera versión: tareas, eventos y notas por proyecto, calendario y pantalla Hoy.',
      'Chat con el agente: propone y no guarda nada sin confirmar.',
      'Mayús + F2 desde cualquier programa, avisos al móvil y MCP para las sesiones de Claude.',
    ],
  },
];

export const VERSION = CAMBIOS[0].version;
