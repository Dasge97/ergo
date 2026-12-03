# Organizador — contrato de diseño

Estado: **aprobado**. Snapshot `7f0f2c3c-ecdf-4d9a-9ea9-501701a61c64`. Generado 2026-12-02T23:18:36.913Z. Formato del documento v2; renderer 1.0.0.

## Cómo leer este paquete

- Empieza por `BUILD.md`: orden de construcción, mapa de vistas y reglas para quien construye.
- `design.document.json` es la representación completa y la única fuente de verdad.
- `layout.json`, `design-tokens.json`, `components.md`, `interaction-spec.md` y `acceptance.md` son vistas derivadas de ese documento.
- `screens/<pantalla>/<viewport>/<escenario>.png` son capturas del renderer de referencia para cada combinación.
- Las posiciones se expresan con anclajes y distribución en flujo, no como coordenadas absolutas: conserva esa intención al implementar en Godot, web o móvil.

## Objetivo

Aplicación personal para el día a día de una sola persona, un programador que lleva varios proyectos a la vez. Reúne tareas, notas, ideas y calendario ordenados por proyecto, y se usa sobre todo en el PC, dentro de una aplicación de escritorio para Windows que tiene siempre a la vista un chat con un agente. Se escribe en lenguaje libre ("pidefacil: revisar pagos, llamar a Juan el viernes"), el agente lo convierte en tareas o eventos y el usuario lo confirma en una ventana pequeña. Se abre muchas veces al día para ver qué toca hoy y apuntar rápido.

Tipo: web.

## Pantallas

### Calendario (mes) (`cal`)

Viewports: Escritorio 1440×900 (referencia).

- Escritorio (`cal-root`, container)
  anclado top-left, desplazamiento (0, 0); ancho 1440 px; alto 900 px
  distribución free, relleno 0
  - Ventana (`cl-shell`, container)
    anclado top-left, desplazamiento (0, 0); ancho 1440 px; alto 900 px
    distribución column, separación 0, alineación stretch, reparto start, relleno 0
    - Barra de título (`cl-tb`, instance) — instancia de Barra de título de la ventana
      en flujo; ancho rellena el espacio; alto 36 px
    - Línea (`cl-tbl`, container)
      en flujo; ancho rellena el espacio; alto 1 px
      distribución free, relleno 0
    - Cuerpo (`cl-body`, container)
      en flujo; ancho rellena el espacio; alto rellena el espacio
      distribución row, separación 0, alineación stretch, reparto start, relleno 0
      - Árbol de proyectos (`cl-side`, container)
        en flujo; ancho 232 px; alto rellena el espacio
        distribución column, separación 0, alineación stretch, reparto start, relleno {"top":8,"left":0,"right":0,"bottom":8}
        - Cabecera Navegación (`cl-nh`, container)
          en flujo; ancho rellena el espacio; alto 24 px
          distribución row, separación 0, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
          - Texto (`cl-nht`, text) — «Navegación»
            en flujo; ancho rellena el espacio; alto se ajusta al contenido
        - Hoy (`cln1`, instance) — instancia de Elemento de navegación
          en flujo; ancho rellena el espacio; alto 26 px
        - Calendario (`cln2`, instance) — instancia de Elemento de navegación seleccionado
          en flujo; ancho rellena el espacio; alto 26 px
        - Notas e ideas (`cln3`, instance) — instancia de Elemento de navegación
          en flujo; ancho rellena el espacio; alto 26 px
        - Bandeja (`cln4`, instance) — instancia de Elemento de navegación
          en flujo; ancho rellena el espacio; alto 26 px
        - Cabecera Proyectos (`cl-ph`, container)
          en flujo; ancho rellena el espacio; alto 36 px
          distribución row, separación 0, alineación center, reparto start, relleno {"top":12,"left":12,"right":12,"bottom":0}
          - Texto (`cl-pht`, text) — «Proyectos»
            en flujo; ancho rellena el espacio; alto se ajusta al contenido
        - pidefacil (`clp1`, instance) — instancia de Proyecto del árbol
          en flujo; ancho rellena el espacio; alto 26 px
        - organizador (`clp2`, instance) — instancia de Proyecto del árbol
          en flujo; ancho rellena el espacio; alto 26 px
        - casa (`clp3`, instance) — instancia de Proyecto del árbol
          en flujo; ancho rellena el espacio; alto 26 px
        - web antigua (`clp4`, instance) — instancia de Proyecto del árbol
          en flujo; ancho rellena el espacio; alto 26 px
        - Hueco (`cl-sp`, container)
          en flujo; ancho rellena el espacio; alto rellena el espacio
          distribución free, relleno 0
        - Ajustes (`cln5`, instance) — instancia de Elemento de navegación
          en flujo; ancho rellena el espacio; alto 26 px
      - Separador 1 (`cl-d1`, container)
        en flujo; ancho 1 px; alto rellena el espacio
        distribución free, relleno 0
      - Centro (`cl-main`, container)
        en flujo; ancho rellena el espacio; alto rellena el espacio
        distribución column, separación 0, alineación stretch, reparto start, relleno 0
        - Pestañas (`cl-tabs`, container)
          en flujo; ancho rellena el espacio; alto 32 px
          distribución row, separación 0, alineación stretch, reparto start, relleno 0
          - Pestaña Hoy (`clt1`, instance) — instancia de Pestaña
            en flujo; ancho se ajusta al contenido; alto rellena el espacio
          - Pestaña Calendario (`clt2`, instance) — instancia de Pestaña activa
            en flujo; ancho se ajusta al contenido; alto rellena el espacio
          - Pestaña pidefacil (`clt3`, instance) — instancia de Pestaña
            en flujo; ancho se ajusta al contenido; alto rellena el espacio
        - Barra de herramientas (`cl-tool`, container)
          en flujo; ancho rellena el espacio; alto 36 px
          distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
          - Mes anterior (`clb1`, instance) — instancia de Botón secundario
            en flujo; ancho se ajusta al contenido; alto 24 px
          - Mes siguiente (`clb2`, instance) — instancia de Botón secundario
            en flujo; ancho se ajusta al contenido; alto 24 px
          - Mes visible (`cl-mes`, text) — «Diciembre de 2026»
            en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
          - Ir a hoy (`clb3`, instance) — instancia de Botón secundario
            en flujo; ancho se ajusta al contenido; alto 24 px
          - Hueco (`cl-tsp`, container)
            en flujo; ancho rellena el espacio; alto 4 px
            distribución free, relleno 0
          - Vista Mes (`clb4`, instance) — instancia de Botón principal
            en flujo; ancho se ajusta al contenido; alto 24 px
          - Vista Semana (`clb5`, instance) — instancia de Botón de barra
            en flujo; ancho se ajusta al contenido; alto 24 px
          - Vista Agenda (`clb6`, instance) — instancia de Botón de barra
            en flujo; ancho se ajusta al contenido; alto 24 px
        - Días de la semana (`cl-wd`, container)
          en flujo; ancho rellena el espacio; alto 25 px
          distribución row, separación 1, alineación stretch, reparto start, relleno {"top":1,"left":0,"right":0,"bottom":0}
          - lun (`cl-wd1`, text) — «lun  »
            en flujo; ancho rellena el espacio; alto rellena el espacio
          - mar (`cl-wd2`, text) — «mar  »
            en flujo; ancho rellena el espacio; alto rellena el espacio
          - mié (`cl-wd3`, text) — «mié  »
            en flujo; ancho rellena el espacio; alto rellena el espacio
          - jue (`cl-wd4`, text) — «jue  »
            en flujo; ancho rellena el espacio; alto rellena el espacio
          - vie (`cl-wd5`, text) — «vie  »
            en flujo; ancho rellena el espacio; alto rellena el espacio
          - sáb (`cl-wd6`, text) — «sáb  »
            en flujo; ancho rellena el espacio; alto rellena el espacio
          - dom (`cl-wd7`, text) — «dom  »
            en flujo; ancho rellena el espacio; alto rellena el espacio
        - Cuadrícula del mes (`cl-grid`, container)
          en flujo; ancho rellena el espacio; alto rellena el espacio
          distribución column, separación 1, alineación stretch, reparto start, relleno 0
          - Semana 1 (`cl-w1`, container)
            en flujo; ancho rellena el espacio; alto rellena el espacio
            distribución row, separación 1, alineación stretch, reparto start, relleno 0
            - 30 nov (`d-30n`, instance) — instancia de Celda de día (otro mes)
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 1 (`d-1`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 2 (hoy) (`d-2`, instance) — instancia de Celda de día (hoy)
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 3 (`d-3`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 4 (`d-4`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 5 (`d-5`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 6 (`d-6`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
          - Semana 2 (`cl-w2`, container)
            en flujo; ancho rellena el espacio; alto rellena el espacio
            distribución row, separación 1, alineación stretch, reparto start, relleno 0
            - 7 (`d-7`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 8 (`d-8`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 9 (`d-9`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 10 (`d-10`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 11 (`d-11`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 12 (`d-12`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 13 (`d-13`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
          - Semana 3 (`cl-w3`, container)
            en flujo; ancho rellena el espacio; alto rellena el espacio
            distribución row, separación 1, alineación stretch, reparto start, relleno 0
            - 14 (`d-14`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 15 (`d-15`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 16 (`d-16`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 17 (`d-17`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 18 (`d-18`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 19 (`d-19`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 20 (`d-20`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
          - Semana 4 (`cl-w4`, container)
            en flujo; ancho rellena el espacio; alto rellena el espacio
            distribución row, separación 1, alineación stretch, reparto start, relleno 0
            - 21 (`d-21`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 22 (`d-22`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 23 (`d-23`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 24 (`d-24`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 25 (`d-25`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 26 (`d-26`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 27 (`d-27`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
          - Semana 5 (`cl-w5`, container)
            en flujo; ancho rellena el espacio; alto rellena el espacio
            distribución row, separación 1, alineación stretch, reparto start, relleno 0
            - 28 (`d-28`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 29 (`d-29`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 30 (`d-30`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 31 (`d-31`, instance) — instancia de Celda de día
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 1 ene (`d-j1`, instance) — instancia de Celda de día (otro mes)
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 2 ene (`d-j2`, instance) — instancia de Celda de día (otro mes)
              en flujo; ancho rellena el espacio; alto rellena el espacio
            - 3 ene (`d-j3`, instance) — instancia de Celda de día (otro mes)
              en flujo; ancho rellena el espacio; alto rellena el espacio
      - Separador 2 (`cl-d2`, container)
        en flujo; ancho 1 px; alto rellena el espacio
        distribución free, relleno 0
      - Panel derecho (`cl-right`, container)
        en flujo; ancho 380 px; alto rellena el espacio
        distribución column, separación 0, alineación stretch, reparto start, relleno 0
        - Agenda del día (`cl-ag`, container)
          en flujo; ancho rellena el espacio; alto rellena el espacio
          distribución column, separación 4, alineación stretch, reparto start, relleno {"top":16,"left":16,"right":16,"bottom":16}
          - Título (`cl-agt`, text) — «Miércoles 2»
            en flujo; ancho rellena el espacio; alto se ajusta al contenido
          - Subtítulo (`cl-ags`, text) — «2 eventos · 3 tareas»
            en flujo; ancho rellena el espacio; alto se ajusta al contenido
          - Espacio (`cl-agsp`, container)
            en flujo; ancho rellena el espacio; alto 12 px
            distribución free, relleno 0
          - Fila 1 (`ag-r1`, container)
            en flujo; ancho rellena el espacio; alto 32 px
            distribución row, separación 12, alineación center, reparto start, relleno 0
            - Hora (`ag-r1h`, text) — «10:00–11:00»
              en flujo; ancho 88 px; alto se ajusta al contenido
            - Título (`ag-r1t`, text) — «Reunión con Marta»
              en flujo; ancho rellena el espacio; alto se ajusta al contenido
          - Fila 2 (`ag-r2`, container)
            en flujo; ancho rellena el espacio; alto 32 px
            distribución row, separación 12, alineación center, reparto start, relleno 0
            - Hora (`ag-r2h`, text) — «17:30»
              en flujo; ancho 88 px; alto se ajusta al contenido
            - Título (`ag-r2t`, text) — «Dentista»
              en flujo; ancho rellena el espacio; alto se ajusta al contenido
          - Fila 3 (`ag-r3`, container)
            en flujo; ancho rellena el espacio; alto 32 px
            distribución row, separación 12, alineación center, reparto start, relleno 0
            - Etiqueta (`ag-r3h`, text) — «pidefacil»
              en flujo; ancho 88 px; alto se ajusta al contenido
            - Título (`ag-r3t`, text) — «Revisar pagos de noviembre»
              en flujo; ancho rellena el espacio; alto se ajusta al contenido
          - Fila 4 (`ag-r4`, container)
            en flujo; ancho rellena el espacio; alto 32 px
            distribución row, separación 12, alineación center, reparto start, relleno 0
            - Etiqueta (`ag-r4h`, text) — «casa»
              en flujo; ancho 88 px; alto se ajusta al contenido
            - Título (`ag-r4t`, text) — «Pagar la luz»
              en flujo; ancho rellena el espacio; alto se ajusta al contenido
          - Fila 5 (`ag-r5`, container)
            en flujo; ancho rellena el espacio; alto 32 px
            distribución row, separación 12, alineación center, reparto start, relleno 0
            - Etiqueta (`ag-r5h`, text) — «pidefacil»
              en flujo; ancho 88 px; alto se ajusta al contenido
            - Título (`ag-r5t`, text) — «Subir precios de la carta»
              en flujo; ancho rellena el espacio; alto se ajusta al contenido
        - Chat (`clchat`, instance) — instancia de Panel del agente
          en flujo; ancho rellena el espacio; alto 360 px
    - Barra de estado (`cl-st`, instance) — instancia de Barra de estado
      en flujo; ancho rellena el espacio; alto 24 px

### Componentes (`comps`)

Viewports: Escritorio 1440×900 (referencia).

- Hoja de componentes (`cp-root`, container)
  anclado top-left, desplazamiento (0, 0); ancho 1440 px; alto se ajusta al contenido
  distribución column, separación 0, alineación stretch, reparto start, relleno {"top":48,"left":64,"right":64,"bottom":64}
  - Título (`cp-h1`, text) — «Organizador · sistema de diseño»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Subtítulo (`cp-h2`, text) — «Estación de trabajo con la paleta clara de Windows 11 y acento gris oscuro. Modo claro principal; el oscuro deriva de los mismos tonos. Inter donde Windows usaría Segoe UI Variable; IBM Plex Mono para fechas, horas y atajos.»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Paleta (`cp-s1`, container)
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
    distribución column, separación 16, alineación stretch, reparto start, relleno {"top":40,"left":0,"right":0,"bottom":0}
    - Sección (`cp-s1t`, text) — «Color · superficies, texto y acento»
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
    - Muestras (`cp-s1r`, container)
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
      distribución row, separación 16, alineación start, reparto start, relleno 0
      - fondo (`sw1`, container)
        en flujo; ancho 112 px; alto se ajusta al contenido
        distribución column, separación 4, alineación stretch, reparto start, relleno 0
        - Muestra (`sw1c`, shape)
          en flujo; ancho rellena el espacio; alto 40 px
        - Nombre (`sw1t`, text) — «fondo #e8eef4»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
      - superficie (`sw2`, container)
        en flujo; ancho 112 px; alto se ajusta al contenido
        distribución column, separación 4, alineación stretch, reparto start, relleno 0
        - Muestra (`sw2c`, shape)
          en flujo; ancho rellena el espacio; alto 40 px
        - Nombre (`sw2t`, text) — «superficie #fbfbfc»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
      - panel (`sw3`, container)
        en flujo; ancho 112 px; alto se ajusta al contenido
        distribución column, separación 4, alineación stretch, reparto start, relleno 0
        - Muestra (`sw3c`, shape)
          en flujo; ancho rellena el espacio; alto 40 px
        - Nombre (`sw3t`, text) — «panel #f7f8fa»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
      - cabecera (`sw4`, container)
        en flujo; ancho 112 px; alto se ajusta al contenido
        distribución column, separación 4, alineación stretch, reparto start, relleno 0
        - Muestra (`sw4c`, shape)
          en flujo; ancho rellena el espacio; alto 40 px
        - Nombre (`sw4t`, text) — «cabecera #eef1f5»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
      - borde (`sw5`, container)
        en flujo; ancho 112 px; alto se ajusta al contenido
        distribución column, separación 4, alineación stretch, reparto start, relleno 0
        - Muestra (`sw5c`, shape)
          en flujo; ancho rellena el espacio; alto 40 px
        - Nombre (`sw5t`, text) — «borde #d3d9df»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
      - texto (`sw6`, container)
        en flujo; ancho 112 px; alto se ajusta al contenido
        distribución column, separación 4, alineación stretch, reparto start, relleno 0
        - Muestra (`sw6c`, shape)
          en flujo; ancho rellena el espacio; alto 40 px
        - Nombre (`sw6t`, text) — «texto #1b1b1b»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
      - texto-sec (`sw7`, container)
        en flujo; ancho 112 px; alto se ajusta al contenido
        distribución column, separación 4, alineación stretch, reparto start, relleno 0
        - Muestra (`sw7c`, shape)
          en flujo; ancho rellena el espacio; alto 40 px
        - Nombre (`sw7t`, text) — «texto-sec #4f565e»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
      - acento (`sw8`, container)
        en flujo; ancho 112 px; alto se ajusta al contenido
        distribución column, separación 4, alineación stretch, reparto start, relleno 0
        - Muestra (`sw8c`, shape)
          en flujo; ancho rellena el espacio; alto 40 px
        - Nombre (`sw8t`, text) — «acento #2b2b2b»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
      - atrasada (`sw9`, container)
        en flujo; ancho 112 px; alto se ajusta al contenido
        distribución column, separación 4, alineación stretch, reparto start, relleno 0
        - Muestra (`sw9c`, shape)
          en flujo; ancho rellena el espacio; alto 40 px
        - Nombre (`sw9t`, text) — «atrasada #b3261e»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
      - agente (`sw10`, container)
        en flujo; ancho 112 px; alto se ajusta al contenido
        distribución column, separación 4, alineación stretch, reparto start, relleno 0
        - Muestra (`sw10c`, shape)
          en flujo; ancho rellena el espacio; alto 40 px
        - Nombre (`sw10t`, text) — «agente #0f766e»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
      - hecha (`sw11`, container)
        en flujo; ancho 112 px; alto se ajusta al contenido
        distribución column, separación 4, alineación stretch, reparto start, relleno 0
        - Muestra (`sw11c`, shape)
          en flujo; ancho rellena el espacio; alto 40 px
        - Nombre (`sw11t`, text) — «hecha #0f6b0f»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
    - Colores de proyecto (`cp-pd`, container)
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
      distribución row, separación 16, alineación center, reparto start, relleno {"top":8,"left":0,"right":0,"bottom":0}
      - Etiqueta (`cp-pdt`, text) — «Colores de proyecto (solo como punto)»
        en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
      - p1 (`pd1`, shape)
        en flujo; ancho 12 px; alto 12 px
      - p2 (`pd2`, shape)
        en flujo; ancho 12 px; alto 12 px
      - p3 (`pd3`, shape)
        en flujo; ancho 12 px; alto 12 px
      - p4 (`pd4`, shape)
        en flujo; ancho 12 px; alto 12 px
      - p5 (`pd5`, shape)
        en flujo; ancho 12 px; alto 12 px
      - p6 (`pd6`, shape)
        en flujo; ancho 12 px; alto 12 px
      - p7 (`pd7`, shape)
        en flujo; ancho 12 px; alto 12 px
      - p8 (`pd8`, shape)
        en flujo; ancho 12 px; alto 12 px
  - Acciones (`cp-s2`, container)
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
    distribución column, separación 16, alineación stretch, reparto start, relleno {"top":48,"left":0,"right":0,"bottom":0}
    - Sección (`cp-s2t`, text) — «Acciones · normal, al pasar por encima y deshabilitado»
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
    - Fila (`cp-s2r`, container)
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
      distribución row, separación 24, alineación start, reparto start, relleno 0
      - Celda principal (`c-bp`, container)
        en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
        distribución column, separación 4, alineación start, reparto start, relleno 0
        - Nombre (`c-bpt`, text) — «comp-btn-pri»
          en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
        - Principal (`i-bp`, instance) — instancia de Botón principal
          en flujo; ancho se ajusta al contenido; alto 28 px
      - Celda principal deshabilitado (`c-bpd`, container)
        en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
        distribución column, separación 4, alineación start, reparto start, relleno 0
        - Nombre (`c-bpdt`, text) — «comp-btn-pri · deshabilitado»
          en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
        - Principal deshabilitado (`i-bpd`, instance) — instancia de Botón principal
          en flujo; ancho se ajusta al contenido; alto 28 px
      - Celda secundario (`c-bs`, container)
        en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
        distribución column, separación 4, alineación start, reparto start, relleno 0
        - Nombre (`c-bst`, text) — «comp-btn-sec»
          en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
        - Secundario (`i-bs`, instance) — instancia de Botón secundario
          en flujo; ancho se ajusta al contenido; alto 28 px
      - Celda secundario deshabilitado (`c-bsd`, container)
        en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
        distribución column, separación 4, alineación start, reparto start, relleno 0
        - Nombre (`c-bsdt`, text) — «comp-btn-sec · deshabilitado»
          en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
        - Secundario deshabilitado (`i-bsd`, instance) — instancia de Botón secundario
          en flujo; ancho se ajusta al contenido; alto 28 px
      - Celda texto (`c-bt`, container)
        en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
        distribución column, separación 4, alineación start, reparto start, relleno 0
        - Nombre (`c-btt`, text) — «comp-btn-txt»
          en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
        - Texto (`i-bt`, instance) — instancia de Botón de barra
          en flujo; ancho se ajusta al contenido; alto 28 px
  - Navegación (`cp-s3`, container)
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
    distribución column, separación 16, alineación stretch, reparto start, relleno {"top":48,"left":0,"right":0,"bottom":0}
    - Sección (`cp-s3t`, text) — «Navegación · pestañas, destinos y proyectos»
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
    - Fila (`cp-s3r`, container)
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
      distribución row, separación 24, alineación start, reparto start, relleno 16
      - Celda pestañas (`c-n1`, container)
        en flujo; ancho 232 px; alto se ajusta al contenido
        distribución column, separación 4, alineación stretch, reparto start, relleno 0
        - Nombre (`c-n1t`, text) — «comp-nav / comp-nav-sel»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
        - Destino (`i-n1`, instance) — instancia de Elemento de navegación
          en flujo; ancho rellena el espacio; alto 26 px
        - Destino seleccionado (`i-n2`, instance) — instancia de Elemento de navegación seleccionado
          en flujo; ancho rellena el espacio; alto 26 px
      - Celda proyectos (`c-n2`, container)
        en flujo; ancho 232 px; alto se ajusta al contenido
        distribución column, separación 4, alineación stretch, reparto start, relleno 0
        - Nombre (`c-n2t`, text) — «comp-proy / comp-proy-sel»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
        - Proyecto (`i-p1`, instance) — instancia de Proyecto del árbol
          en flujo; ancho rellena el espacio; alto 26 px
        - Proyecto seleccionado (`i-p2`, instance) — instancia de Proyecto del árbol seleccionado
          en flujo; ancho rellena el espacio; alto 26 px
      - Celda pestaña (`c-n3`, container)
        en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
        distribución column, separación 4, alineación start, reparto start, relleno 0
        - Nombre (`c-n3t`, text) — «comp-tab / comp-tab-act»
          en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
        - Barra de pestañas (`c-n3r`, container)
          en flujo; ancho se ajusta al contenido; alto 32 px
          distribución row, separación 0, alineación stretch, reparto start, relleno 0
          - Pestaña (`i-t1`, instance) — instancia de Pestaña
            en flujo; ancho se ajusta al contenido; alto rellena el espacio
          - Pestaña activa (`i-t2`, instance) — instancia de Pestaña activa
            en flujo; ancho se ajusta al contenido; alto rellena el espacio
  - Filas (`cp-s4`, container)
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
    distribución column, separación 12, alineación stretch, reparto start, relleno {"top":48,"left":0,"right":0,"bottom":0}
    - Sección (`cp-s4t`, text) — «Datos · grupos y filas de la lista, por estado»
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
    - Lista (`cp-s4l`, container)
      en flujo; ancho 760 px; alto se ajusta al contenido
      distribución column, separación 0, alineación stretch, reparto start, relleno 0
      - Grupo (`l-g1`, instance) — instancia de Cabecera de grupo
        en flujo; ancho rellena el espacio; alto 28 px
      - Fila (`l-r1`, instance) — instancia de Fila de tarea
        en flujo; ancho rellena el espacio; alto 28 px
      - Fila seleccionada (`l-r2`, instance) — instancia de Fila de tarea seleccionada
        en flujo; ancho rellena el espacio; alto 28 px
      - Fila en curso (`l-r3`, instance) — instancia de Fila de tarea en curso
        en flujo; ancho rellena el espacio; alto 28 px
      - Fila hecha (`l-r4`, instance) — instancia de Fila de tarea hecha
        en flujo; ancho rellena el espacio; alto 28 px
      - Grupo atrasadas (`l-g2`, instance) — instancia de Cabecera de grupo atrasadas
        en flujo; ancho rellena el espacio; alto 28 px
      - Fila atrasada (`l-r5`, instance) — instancia de Fila de tarea atrasada
        en flujo; ancho rellena el espacio; alto 28 px
      - Grupo agente (`l-g3`, instance) — instancia de Cabecera de grupo del agente
        en flujo; ancho rellena el espacio; alto 28 px
      - Fila propuesta (`l-r6`, instance) — instancia de Fila de propuesta del agente
        en flujo; ancho rellena el espacio; alto 28 px
      - Fila evento (`l-r7`, instance) — instancia de Fila de evento
        en flujo; ancho rellena el espacio; alto 28 px
  - Controles (`cp-s5`, container)
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
    distribución column, separación 16, alineación stretch, reparto start, relleno {"top":48,"left":0,"right":0,"bottom":0}
    - Sección (`cp-s5t`, text) — «Controles · casillas, campos, menú contextual y chat»
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
    - Fila (`cp-s5r`, container)
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
      distribución row, separación 32, alineación start, reparto start, relleno 0
      - Celda casillas (`c-k1`, container)
        en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
        distribución column, separación 8, alineación start, reparto start, relleno 0
        - Nombre (`c-k1t`, text) — «comp-chk-on / comp-chk-off»
          en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
        - Casillas (`c-k1r`, container)
          en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
          distribución row, separación 12, alineación center, reparto start, relleno 0
          - Marcada (`i-k1`, instance) — instancia de Casilla marcada
            en flujo; ancho 16 px; alto 16 px
          - Sin marcar (`i-k2`, instance) — instancia de Casilla sin marcar
            en flujo; ancho 16 px; alto 16 px
      - Celda campos (`c-k2`, container)
        en flujo; ancho 320 px; alto se ajusta al contenido
        distribución column, separación 8, alineación stretch, reparto start, relleno 0
        - Nombre (`c-k2t`, text) — «comp-campo / comp-campo-foco»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
        - Campo (`i-k3`, instance) — instancia de Campo de texto
          en flujo; ancho rellena el espacio; alto 28 px
        - Campo con foco (`i-k4`, instance) — instancia de Campo de texto con foco
          en flujo; ancho rellena el espacio; alto 28 px
      - Celda menú (`c-k3`, container)
        en flujo; ancho 280 px; alto se ajusta al contenido
        distribución column, separación 8, alineación stretch, reparto start, relleno 0
        - Nombre (`c-k3t`, text) — «comp-menu-item / comp-menu-item-peligro»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
        - Menú (`c-k3m`, container)
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
          distribución column, separación 0, alineación stretch, reparto start, relleno 4
          - Opción (`i-k5`, instance) — instancia de Elemento de menú
            en flujo; ancho rellena el espacio; alto 28 px
          - Opción peligrosa (`i-k6`, instance) — instancia de Elemento de menú destructivo
            en flujo; ancho rellena el espacio; alto 28 px
      - Celda burbuja (`c-k4`, container)
        en flujo; ancho 320 px; alto se ajusta al contenido
        distribución column, separación 8, alineación start, reparto start, relleno 0
        - Nombre (`c-k4t`, text) — «comp-burbuja»
          en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
        - Burbuja (`i-k7`, instance) — instancia de Burbuja del usuario
          en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
  - Calendario (`cp-s6`, container)
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
    distribución column, separación 16, alineación stretch, reparto start, relleno {"top":48,"left":0,"right":0,"bottom":0}
    - Sección (`cp-s6t`, text) — «Calendario · día normal, hoy y fuera del mes»
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
    - Fila (`cp-s6r`, container)
      en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
      distribución row, separación 1, alineación start, reparto start, relleno 1
      - Día (`i-d1`, instance) — instancia de Celda de día
        en flujo; ancho 160 px; alto 120 px
      - Día de hoy (`i-d2`, instance) — instancia de Celda de día (hoy)
        en flujo; ancho 160 px; alto 120 px
      - Día fuera del mes (`i-d3`, instance) — instancia de Celda de día (otro mes)
        en flujo; ancho 160 px; alto 120 px
  - Ventana (`cp-s7`, container)
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
    distribución column, separación 16, alineación stretch, reparto start, relleno {"top":48,"left":0,"right":0,"bottom":0}
    - Sección (`cp-s7t`, text) — «Ventana · barra de título, barra de estado y diálogo de confirmación»
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
    - Barra de título (`cp-s7a`, container)
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
      distribución column, separación 4, alineación stretch, reparto start, relleno 0
      - Nombre (`cp-s7at`, text) — «comp-titlebar»
        en flujo; ancho rellena el espacio; alto se ajusta al contenido
      - Barra de título (`i-w1`, instance) — instancia de Barra de título de la ventana
        en flujo; ancho rellena el espacio; alto 36 px
    - Barra de estado (`cp-s7b`, container)
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
      distribución column, separación 4, alineación stretch, reparto start, relleno {"top":8,"left":0,"right":0,"bottom":0}
      - Nombre (`cp-s7bt`, text) — «comp-status»
        en flujo; ancho rellena el espacio; alto se ajusta al contenido
      - Barra de estado (`i-w2`, instance) — instancia de Barra de estado
        en flujo; ancho rellena el espacio; alto 24 px
    - Diálogo (`cp-s7c`, container)
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
      distribución column, separación 8, alineación start, reparto start, relleno 32
      - Nombre (`cp-s7ct`, text) — «comp-dialogo»
        en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
      - Diálogo (`i-w3`, instance) — instancia de Ventana de confirmación del agente
        en flujo; ancho se ajusta al contenido; alto se ajusta al contenido

### Hoy (`dir-c`)

Viewports: Escritorio 1440×900 (referencia).

- Raíz C (`c-root`, container)
  anclado top-left, desplazamiento (0, 0); ancho 1440 px; alto 900 px
  distribución free, relleno 0
  - Ventana (`k-shell`, container)
    anclado top-left, desplazamiento (0, 0); ancho 1440 px; alto 900 px
    distribución column, separación 0, alineación stretch, reparto start, relleno 0
    - Barra de título (`h-tb`, instance) — instancia de Barra de título de la ventana
      en flujo; ancho rellena el espacio; alto 36 px
    - Línea (`k-tbl`, container)
      en flujo; ancho rellena el espacio; alto 1 px
      distribución free, relleno 0
    - Cuerpo (`k-body`, container)
      en flujo; ancho rellena el espacio; alto rellena el espacio
      distribución row, separación 0, alineación stretch, reparto start, relleno 0
      - Árbol de proyectos (`k-side`, container)
        en flujo; ancho 232 px; alto rellena el espacio
        distribución column, separación 0, alineación stretch, reparto start, relleno {"top":8,"left":0,"right":0,"bottom":8}
        - Cabecera Navegación (`k-nh`, container)
          en flujo; ancho rellena el espacio; alto 24 px
          distribución row, separación 0, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
          - Texto (`k-nht`, text) — «Navegación»
            en flujo; ancho rellena el espacio; alto se ajusta al contenido
        - Hoy (`hn1`, instance) — instancia de Elemento de navegación seleccionado
          en flujo; ancho rellena el espacio; alto 26 px
        - Calendario (`hn2`, instance) — instancia de Elemento de navegación
          en flujo; ancho rellena el espacio; alto 26 px
        - Notas e ideas (`hn3`, instance) — instancia de Elemento de navegación
          en flujo; ancho rellena el espacio; alto 26 px
        - Bandeja (`hn4`, instance) — instancia de Elemento de navegación
          en flujo; ancho rellena el espacio; alto 26 px
        - Cabecera Proyectos (`k-ph`, container)
          en flujo; ancho rellena el espacio; alto 36 px
          distribución row, separación 0, alineación center, reparto start, relleno {"top":12,"left":12,"right":12,"bottom":0}
          - Texto (`k-pht`, text) — «Proyectos»
            en flujo; ancho rellena el espacio; alto se ajusta al contenido
        - pidefacil (`hp1`, instance) — instancia de Proyecto del árbol
          en flujo; ancho rellena el espacio; alto 26 px
        - organizador (`hp2`, instance) — instancia de Proyecto del árbol
          en flujo; ancho rellena el espacio; alto 26 px
        - casa (`hp3`, instance) — instancia de Proyecto del árbol
          en flujo; ancho rellena el espacio; alto 26 px
        - web antigua (`hp4`, instance) — instancia de Proyecto del árbol
          en flujo; ancho rellena el espacio; alto 26 px
        - Hueco (`k-sp`, container)
          en flujo; ancho rellena el espacio; alto rellena el espacio
          distribución free, relleno 0
        - Ajustes (`hn5`, instance) — instancia de Elemento de navegación
          en flujo; ancho rellena el espacio; alto 26 px
      - Separador 1 (`k-d1`, container)
        en flujo; ancho 1 px; alto rellena el espacio
        distribución free, relleno 0
      - Centro (`k-main`, container)
        en flujo; ancho rellena el espacio; alto rellena el espacio
        distribución column, separación 0, alineación stretch, reparto start, relleno 0
        - Pestañas (`k-tabs`, container)
          en flujo; ancho rellena el espacio; alto 32 px
          distribución row, separación 0, alineación stretch, reparto start, relleno 0
          - Pestaña Hoy (`ht1`, instance) — instancia de Pestaña activa
            en flujo; ancho se ajusta al contenido; alto rellena el espacio
          - Pestaña Calendario (`ht2`, instance) — instancia de Pestaña
            en flujo; ancho se ajusta al contenido; alto rellena el espacio
          - Pestaña pidefacil (`ht3`, instance) — instancia de Pestaña
            en flujo; ancho se ajusta al contenido; alto rellena el espacio
        - Barra de herramientas (`k-tool`, container)
          en flujo; ancho rellena el espacio; alto 36 px
          distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
          - Nueva tarea (`hb1`, instance) — instancia de Botón principal
            en flujo; ancho se ajusta al contenido; alto 24 px
          - Marcar hecha (`hb2`, instance) — instancia de Botón de barra
            en flujo; ancho se ajusta al contenido; alto 24 px
          - Borrar (`hb3`, instance) — instancia de Botón de barra
            en flujo; ancho se ajusta al contenido; alto 24 px
          - Hueco (`k-tsp`, container)
            en flujo; ancho rellena el espacio; alto 4 px
            distribución free, relleno 0
          - Agrupar (`k-tg`, text) — «Agrupar: estado ▾»
            en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
        - Cabecera de columnas (`k-colh`, container)
          en flujo; ancho rellena el espacio; alto 24 px
          distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
          - Hueco marcador (`k-ch0`, container)
            en flujo; ancho 14 px; alto 4 px
            distribución free, relleno 0
          - Columna Título (`k-ch1`, text) — «Título»
            en flujo; ancho rellena el espacio; alto se ajusta al contenido
          - Columna Proyecto (`k-ch2`, text) — «Proyecto»
            en flujo; ancho 108 px; alto se ajusta al contenido
          - Columna Fecha (`k-ch3`, text) — «Fecha ▴»
            en flujo; ancho 92 px; alto se ajusta al contenido
          - Columna Estado (`k-ch4`, text) — «Estado»
            en flujo; ancho 116 px; alto se ajusta al contenido
        - Lista (`k-list`, container)
          en flujo; ancho rellena el espacio; alto rellena el espacio
          distribución column, separación 0, alineación stretch, reparto start, relleno 0
          - Grupo Para revisar (`hg1`, instance) — instancia de Cabecera de grupo del agente
            en flujo; ancho rellena el espacio; alto 24 px
          - Propuesta del agente (`k-r1`, instance) — instancia de Fila de propuesta del agente
            en flujo; ancho rellena el espacio; alto 28 px
          - Bandeja (`k-r2`, instance) — instancia de Fila de tarea
            en flujo; ancho rellena el espacio; alto 28 px
          - Grupo Atrasadas (`hg2`, instance) — instancia de Cabecera de grupo atrasadas
            en flujo; ancho rellena el espacio; alto 24 px
          - Atrasada (`k-r3`, instance) — instancia de Fila de tarea atrasada
            en flujo; ancho rellena el espacio; alto 28 px
          - Grupo Hoy (`hg3`, instance) — instancia de Cabecera de grupo
            en flujo; ancho rellena el espacio; alto 24 px
          - Evento reunión (`k-r4`, instance) — instancia de Fila de evento
            en flujo; ancho rellena el espacio; alto 28 px
          - Tarea seleccionada (`k-r5`, instance) — instancia de Fila de tarea seleccionada
            en flujo; ancho rellena el espacio; alto 28 px
          - Pagar la luz (`k-r6`, instance) — instancia de Fila de tarea
            en flujo; ancho rellena el espacio; alto 28 px
          - Subir precios (`k-r7`, instance) — instancia de Fila de tarea
            en flujo; ancho rellena el espacio; alto 28 px
          - Evento dentista (`k-r8`, instance) — instancia de Fila de evento
            en flujo; ancho rellena el espacio; alto 28 px
          - Grupo En curso (`hg4`, instance) — instancia de Cabecera de grupo
            en flujo; ancho rellena el espacio; alto 24 px
          - En curso (`k-r9`, instance) — instancia de Fila de tarea en curso
            en flujo; ancho rellena el espacio; alto 28 px
          - Grupo Hechas (`hg5`, instance) — instancia de Cabecera de grupo
            en flujo; ancho rellena el espacio; alto 24 px
          - Hecha (`k-r10`, instance) — instancia de Fila de tarea hecha
            en flujo; ancho rellena el espacio; alto 28 px
      - Separador 2 (`k-d2`, container)
        en flujo; ancho 1 px; alto rellena el espacio
        distribución free, relleno 0
      - Panel derecho (`k-right`, container)
        en flujo; ancho 380 px; alto rellena el espacio
        distribución column, separación 0, alineación stretch, reparto start, relleno 0
        - Inspector de tarea (`k-det`, container)
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
          distribución column, separación 0, alineación stretch, reparto start, relleno {"top":0,"left":0,"right":0,"bottom":16}
          - Cabecera inspector (`k-dh`, container)
            en flujo; ancho rellena el espacio; alto 32 px
            distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
            - Texto (`k-dht`, text) — «Detalles»
              en flujo; ancho rellena el espacio; alto se ajusta al contenido
            - Atajo (`k-dhs`, text) — «Supr: borrar»
              en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
          - Título editable envoltorio (`k-dtw`, container)
            en flujo; ancho rellena el espacio; alto se ajusta al contenido
            distribución column, separación 0, alineación stretch, reparto start, relleno {"top":12,"left":12,"right":12,"bottom":8}
            - Título editable (`k-dt`, instance) — instancia de Campo de texto con foco
              en flujo; ancho rellena el espacio; alto 32 px
          - Estado (`k-dp1`, container)
            en flujo; ancho rellena el espacio; alto 26 px
            distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
            - Etiqueta (`k-dp1l`, text) — «Estado»
              en flujo; ancho 80 px; alto se ajusta al contenido
            - Valor (`k-dp1v`, text) — «pendiente ▾»
              en flujo; ancho rellena el espacio; alto se ajusta al contenido
          - Proyecto (`k-dp2`, container)
            en flujo; ancho rellena el espacio; alto 26 px
            distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
            - Etiqueta (`k-dp2l`, text) — «Proyecto»
              en flujo; ancho 80 px; alto se ajusta al contenido
            - Punto (`k-dp2d`, shape)
              en flujo; ancho 8 px; alto 8 px
            - Valor (`k-dp2v`, text) — «pidefacil ▾»
              en flujo; ancho rellena el espacio; alto se ajusta al contenido
          - Fecha (`k-dp3`, container)
            en flujo; ancho rellena el espacio; alto 26 px
            distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
            - Etiqueta (`k-dp3l`, text) — «Fecha»
              en flujo; ancho 80 px; alto se ajusta al contenido
            - Valor (`k-dp3v`, text) — «hoy»
              en flujo; ancho rellena el espacio; alto se ajusta al contenido
          - Origen (`k-dp4`, container)
            en flujo; ancho rellena el espacio; alto 26 px
            distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
            - Etiqueta (`k-dp4l`, text) — «Origen»
              en flujo; ancho 80 px; alto se ajusta al contenido
            - Valor (`k-dp4v`, text) — «a mano»
              en flujo; ancho rellena el espacio; alto se ajusta al contenido
          - Notas envoltorio (`k-dnw`, container)
            en flujo; ancho rellena el espacio; alto se ajusta al contenido
            distribución column, separación 0, alineación stretch, reparto start, relleno {"top":8,"left":12,"right":12,"bottom":0}
            - Notas (`k-dn`, container)
              en flujo; ancho rellena el espacio; alto 56 px
              distribución column, separación 0, alineación stretch, reparto start, relleno 8
              - Texto (`k-dnt`, text) — «Añade notas…»
                en flujo; ancho rellena el espacio; alto se ajusta al contenido
        - Panel del agente (`hchat`, instance) — instancia de Panel del agente
          en flujo; ancho rellena el espacio; alto rellena el espacio
    - Barra de estado (`h-st`, instance) — instancia de Barra de estado
      en flujo; ancho rellena el espacio; alto 24 px
  - Ventana de confirmación (velo) (`k-scrim`, container) [oculto al inicio]
    anclado top-left, desplazamiento (0, 0); ancho 1440 px; alto 900 px
    distribución free, relleno 0
    - Ventana de confirmación (`k-dlg`, instance) — instancia de Ventana de confirmación del agente
      anclado center, desplazamiento (0, 0); ancho 680 px; alto se ajusta al contenido
  - Menú contextual (capa) (`k-menuw`, container) [oculto al inicio]
    anclado top-left, desplazamiento (0, 0); ancho 1440 px; alto 900 px
    distribución free, relleno 0
    - Menú contextual de la tarea (`k-menu`, container, rol menu)
      anclado top-left, desplazamiento (520, 339); ancho 272 px; alto se ajusta al contenido
      distribución column, separación 0, alineación stretch, reparto start, relleno 4
      - Marcar como hecha (`km1`, instance) — instancia de Elemento de menú
        en flujo; ancho rellena el espacio; alto 28 px
      - Poner en curso (`km2`, instance) — instancia de Elemento de menú
        en flujo; ancho rellena el espacio; alto 28 px
      - Cambiar fecha (`km3`, instance) — instancia de Elemento de menú
        en flujo; ancho rellena el espacio; alto 28 px
      - Cambiar de proyecto (`km4`, instance) — instancia de Elemento de menú
        en flujo; ancho rellena el espacio; alto 28 px
      - Copiar título (`km5`, instance) — instancia de Elemento de menú
        en flujo; ancho rellena el espacio; alto 28 px
      - Separador (`k-menus`, container)
        en flujo; ancho rellena el espacio; alto 9 px
        distribución column, separación 0, alineación stretch, reparto start, relleno {"top":4,"left":8,"right":8,"bottom":4}
        - Línea (`k-menusl`, container)
          en flujo; ancho rellena el espacio; alto 1 px
          distribución free, relleno 0
      - Borrar (`km6`, instance) — instancia de Elemento de menú destructivo
        en flujo; ancho rellena el espacio; alto 28 px

### Ficha de proyecto (`cg23-cal`)

Viewports: Escritorio 1440×900 (referencia).

- Escritorio (`cg23-cal-root`, container)
  anclado top-left, desplazamiento (0, 0); ancho 1440 px; alto 900 px
  distribución free, relleno 0
  - Ventana (`cg23-cl-shell`, container)
    anclado top-left, desplazamiento (0, 0); ancho 1440 px; alto 900 px
    distribución column, separación 0, alineación stretch, reparto start, relleno 0
    - Barra de título (`cg23-cl-tb`, instance) — instancia de Barra de título de la ventana
      en flujo; ancho rellena el espacio; alto 36 px
    - Línea (`cg23-cl-tbl`, container)
      en flujo; ancho rellena el espacio; alto 1 px
      distribución free, relleno 0
    - Cuerpo (`cg23-cl-body`, container)
      en flujo; ancho rellena el espacio; alto rellena el espacio
      distribución row, separación 0, alineación stretch, reparto start, relleno 0
      - Árbol de proyectos (`cg23-cl-side`, container)
        en flujo; ancho 232 px; alto rellena el espacio
        distribución column, separación 0, alineación stretch, reparto start, relleno {"top":8,"left":0,"right":0,"bottom":8}
        - Cabecera Navegación (`cg23-cl-nh`, container)
          en flujo; ancho rellena el espacio; alto 24 px
          distribución row, separación 0, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
          - Texto (`cg23-cl-nht`, text) — «Navegación»
            en flujo; ancho rellena el espacio; alto se ajusta al contenido
        - Hoy (`cg23-cln1`, instance) — instancia de Elemento de navegación
          en flujo; ancho rellena el espacio; alto 26 px
        - Calendario (`cg23-cln2`, instance) — instancia de Elemento de navegación
          en flujo; ancho rellena el espacio; alto 26 px
        - Notas e ideas (`cg23-cln3`, instance) — instancia de Elemento de navegación
          en flujo; ancho rellena el espacio; alto 26 px
        - Bandeja (`cg23-cln4`, instance) — instancia de Elemento de navegación
          en flujo; ancho rellena el espacio; alto 26 px
        - Cabecera Proyectos (`cg23-cl-ph`, container)
          en flujo; ancho rellena el espacio; alto 36 px
          distribución row, separación 0, alineación center, reparto start, relleno {"top":12,"left":12,"right":12,"bottom":0}
          - Texto (`cg23-cl-pht`, text) — «Proyectos»
            en flujo; ancho rellena el espacio; alto se ajusta al contenido
        - pidefacil (`cg23-clp1`, instance) — instancia de Proyecto del árbol seleccionado
          en flujo; ancho rellena el espacio; alto 26 px
        - organizador (`cg23-clp2`, instance) — instancia de Proyecto del árbol
          en flujo; ancho rellena el espacio; alto 26 px
        - casa (`cg23-clp3`, instance) — instancia de Proyecto del árbol
          en flujo; ancho rellena el espacio; alto 26 px
        - web antigua (`cg23-clp4`, instance) — instancia de Proyecto del árbol
          en flujo; ancho rellena el espacio; alto 26 px
        - Hueco (`cg23-cl-sp`, container)
          en flujo; ancho rellena el espacio; alto rellena el espacio
          distribución free, relleno 0
        - Ajustes (`cg23-cln5`, instance) — instancia de Elemento de navegación
          en flujo; ancho rellena el espacio; alto 26 px
      - Separador 1 (`cg23-cl-d1`, container)
        en flujo; ancho 1 px; alto rellena el espacio
        distribución free, relleno 0
      - Centro (`cg23-cl-main`, container)
        en flujo; ancho rellena el espacio; alto rellena el espacio
        distribución column, separación 0, alineación stretch, reparto start, relleno 0
        - Pestañas (`cg23-cl-tabs`, container)
          en flujo; ancho rellena el espacio; alto 32 px
          distribución row, separación 0, alineación stretch, reparto start, relleno 0
          - Pestaña Hoy (`cg23-clt1`, instance) — instancia de Pestaña
            en flujo; ancho se ajusta al contenido; alto rellena el espacio
          - Pestaña Calendario (`cg23-clt2`, instance) — instancia de Pestaña
            en flujo; ancho se ajusta al contenido; alto rellena el espacio
          - Pestaña pidefacil (`cg23-clt3`, instance) — instancia de Pestaña activa
            en flujo; ancho se ajusta al contenido; alto rellena el espacio
        - Barra de herramientas (`cg23-cl-tool`, container)
          en flujo; ancho rellena el espacio; alto 36 px
          distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
          - Nueva tarea (`pf-b1`, instance) — instancia de Botón principal
            en flujo; ancho se ajusta al contenido; alto 24 px
          - Nueva nota (`pf-b2`, instance) — instancia de Botón secundario
            en flujo; ancho se ajusta al contenido; alto 24 px
          - Cambiar estado (`pf-b3`, instance) — instancia de Botón de barra
            en flujo; ancho se ajusta al contenido; alto 24 px
        - Cabecera del proyecto (`pf-head`, container)
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
          distribución column, separación 4, alineación stretch, reparto start, relleno {"top":24,"left":24,"right":24,"bottom":16}
          - Nombre (`pf-title`, text) — «pidefacil»
            en flujo; ancho rellena el espacio; alto se ajusta al contenido
          - Resumen (`pf-sub`, text) — «Activo · 5 tareas abiertas · 1 atrasada · última actividad hoy»
            en flujo; ancho rellena el espacio; alto se ajusta al contenido
        - Tareas (`pf-list`, container)
          en flujo; ancho rellena el espacio; alto rellena el espacio
          distribución column, separación 0, alineación stretch, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":12}
          - Atrasadas (`pf-g1`, instance) — instancia de Cabecera de grupo atrasadas
            en flujo; ancho rellena el espacio; alto 28 px
          - Presupuesto (`pf-r1`, instance) — instancia de Fila de tarea atrasada
            en flujo; ancho rellena el espacio; alto 28 px
          - Hoy (`pf-g2`, instance) — instancia de Cabecera de grupo
            en flujo; ancho rellena el espacio; alto 28 px
          - Pagos (`pf-r2`, instance) — instancia de Fila de tarea
            en flujo; ancho rellena el espacio; alto 28 px
          - Precios (`pf-r3`, instance) — instancia de Fila de tarea
            en flujo; ancho rellena el espacio; alto 28 px
          - Próximas (`pf-g3`, instance) — instancia de Cabecera de grupo
            en flujo; ancho rellena el espacio; alto 28 px
          - Error 500 (`pf-r4`, instance) — instancia de Fila de tarea
            en flujo; ancho rellena el espacio; alto 28 px
          - Juan (`pf-r5`, instance) — instancia de Fila de tarea
            en flujo; ancho rellena el espacio; alto 28 px
          - En curso (`pf-g4`, instance) — instancia de Cabecera de grupo
            en flujo; ancho rellena el espacio; alto 28 px
          - Despliegue (`pf-r6`, instance) — instancia de Fila de tarea en curso
            en flujo; ancho rellena el espacio; alto 28 px
      - Separador 2 (`cg23-cl-d2`, container)
        en flujo; ancho 1 px; alto rellena el espacio
        distribución free, relleno 0
      - Panel derecho (`cg23-cl-right`, container)
        en flujo; ancho 380 px; alto rellena el espacio
        distribución column, separación 0, alineación stretch, reparto start, relleno 0
        - Agenda del día (`cg23-cl-ag`, container)
          en flujo; ancho rellena el espacio; alto rellena el espacio
          distribución column, separación 4, alineación stretch, reparto start, relleno {"top":16,"left":16,"right":16,"bottom":16}
          - Título (`cg23-cl-agt`, text) — «Notas e ideas»
            en flujo; ancho rellena el espacio; alto se ajusta al contenido
          - Subtítulo (`cg23-cl-ags`, text) — «2 notas · 1 idea»
            en flujo; ancho rellena el espacio; alto se ajusta al contenido
          - Nota 1 (`pn-1`, container)
            en flujo; ancho rellena el espacio; alto se ajusta al contenido
            distribución column, separación 2, alineación stretch, reparto start, relleno {"top":12,"left":0,"right":0,"bottom":4}
            - Título (`pn-1t`, text) — «Acceso del cliente a la carta»
              en flujo; ancho rellena el espacio; alto se ajusta al contenido
            - Resumen (`pn-1s`, text) — «Editada hoy · enlace por QR en cada mesa, sin registro.»
              en flujo; ancho rellena el espacio; alto se ajusta al contenido
          - Nota 2 (`pn-2`, container)
            en flujo; ancho rellena el espacio; alto se ajusta al contenido
            distribución column, separación 2, alineación stretch, reparto start, relleno {"top":12,"left":0,"right":0,"bottom":4}
            - Título (`pn-2t`, text) — «Contrato con la gestoría»
              en flujo; ancho rellena el espacio; alto se ajusta al contenido
            - Resumen (`pn-2s`, text) — «Hace 3 días · pendiente de que Juan confirme las condiciones.»
              en flujo; ancho rellena el espacio; alto se ajusta al contenido
          - Idea 1 (`pn-3`, container)
            en flujo; ancho rellena el espacio; alto se ajusta al contenido
            distribución column, separación 2, alineación stretch, reparto start, relleno {"top":12,"left":0,"right":0,"bottom":4}
            - Título (`pn-3t`, text) — «Idea: avisar al cliente cuando el pago falla»
              en flujo; ancho rellena el espacio; alto se ajusta al contenido
            - Resumen (`pn-3s`, text) — «Idea · relacionada con el error 500 del pago con tarjeta.»
              en flujo; ancho rellena el espacio; alto se ajusta al contenido
        - Chat (`cg23-clchat`, instance) — instancia de Panel del agente
          en flujo; ancho rellena el espacio; alto 360 px
    - Barra de estado (`cg23-cl-st`, instance) — instancia de Barra de estado
      en flujo; ancho rellena el espacio; alto 24 px

### Ventanita de confirmación (`ventanita`)

Viewports: Ventanita 760×540 (referencia).

- Escritorio (`v-root`, container)
  anclado top-left, desplazamiento (0, 0); ancho 760 px; alto 540 px
  distribución free, relleno 0
  - Ventana de confirmación (`v-dlg`, instance) — instancia de Ventana de confirmación del agente
    anclado center, desplazamiento (0, 0); ancho 680 px; alto se ajusta al contenido

## Reglas visuales

- Usa los tokens de `design-tokens.json` en lugar de copiar valores sueltos.
- Los nodos con rol `button` son controles pulsables aunque se dibujen con texto o contenedores.
- Un nodo anclado mantiene su anclaje al cambiar de resolución; un hijo de flujo sigue el orden y la separación de su contenedor.

## Decisiones aprobadas

- **Dirección visual: C · Estación de trabajo, elegida**: Apuntada desde la conversación con el asistente. Intención: El usuario eligió la dirección C (estación de trabajo: árbol de proyectos, pestañas, lista agrupada, barra de estado) con la paleta clara de Windows 11 y acento gris oscuro #2b2b2b. No hay más direcciones pendientes.

## Pendientes

_Ninguno._

La comprobación automática revisa estructura, desbordes por tamaño fijo y contraste de colores planos. No certifica calidad estética ni accesibilidad completa: esas revisiones siguen siendo manuales.

## Explicaciones guardadas por el agente

_Texto redactado por el asistente durante el diseño; se incluye como contexto, no como requisito._

### Organizador: tres direcciones para «Hoy»

A · Cuaderno: papel cálido, serif Fraunces y fechas en mono. Lo hecho lleva círculo negro con check y texto apagado, lo atrasado va en rojo de tinta, lo en curso con rotulador amarillo y lo del agente en tinta azul sobre una nota amarilla. Es la más cálida y la que menos parece una aplicación, pero tiene más líneas y texto fino. B · Terminal cálido: oscura, mono IBM Plex y títulos Space Grotesk. Cada tarea es una línea con [ ] [~] [x] [!]; el agente se ve como líneas «+» verdosas tipo diff, así que lo propuesto se distingue al instante. Es la más densa y rápida de escanear, pero la más fría para quien no sea programador. C · Portada del día: editorial blanco/negro con un solo rojo bermellón. Cifras grandes arriba (1 atrasada, 3 vencen hoy…) y una franja roja con la propuesta del agente y «Revisar y guardar»; es la que más rápido responde a la prioridad 1 y 2, con el riesgo de que el rojo pierda fuerza si hay muchas propuestas. Recomiendo C como base, tomando de B el marcador de agente con «+» y la densidad. En las tres, el escenario «Confirmando propuestas» muestra la ventanita (también se abre pulsando «Revisar propuestas»/«Revisar y guardar»). Corregí en las revisiones contrastes bajos, la retícula de 4 px y un texto que se partía. Dejé a propósito: colores y fuentes directos (se pasan a tokens al elegir), 2 familias por dirección y 4 pesos en A y C, y los check de lo hecho/marcado, que son estado y no adorno. Cada una es de un solo modo (A y C claras, B oscura); el modo contrario se resuelve con los tokens en la fase 2.

### Organizador: tres direcciones de aplicación de escritorio

He rehecho las tres pantallas opción (mismas dir-a, dir-b, dir-c) como ventanas de Windows de 1440×900, sin cabecera web ni tarjetas flotantes. Todas llevan barra de título integrada con búsqueda (Ctrl+K), Apuntar (Mayús+F2) y controles minimizar/maximizar/cerrar. Debajo hay tres paneles pegados con separadores de 1 px: navegación, lista de «Hoy» agrupada (Para revisar, Atrasadas, Hoy, En curso, Hechas; en A también Próximos 7 días) y, a la derecha, detalle editable de la tarea seleccionada con el chat del agente debajo. Cierra una barra de estado (PC conectado, agente Rápido · listo, 1 aviso, sincronizado). Filas de 28–32 px, texto de 13 px, selección sólida y atajos visibles (Ctrl+N, Ctrl+Intro, Supr). El escenario con la ventana «Revisa lo que ha preparado el agente» sigue abierto en cada una, con «Guardar las marcadas» a la derecha.

A · Windows 11 nativo (claro): Mica, barra lateral en árbol, acento azul de sistema y ContentDialog centrado. Es la que mejor encaja con el resto de Windows y la que menos riesgo tiene. Riesgo: es la más «de sistema» y la menos personal.

B · Autor, lista protagonista (claro cálido): casi sin cajas, un único acento coral, DM Sans y proyectos como puntos grises. La confirmación es una hoja que cae desde la barra de título. Es la más serena y legible para uso diario; el riesgo es que su carácter depende de cuidar el espacio y los pesos.

C · Estación de trabajo (oscuro): estilo IDE/cliente de correo, con pestañas, cabecera de columnas, menú Archivo/Edición/Ver, fechas y atajos en IBM Plex Mono y acento ámbar. Diálogo modal con su propia barra. Es la más densa y rápida con teclado; el riesgo es cierto cansancio si se usa mucho rato.

Recomiendo B si quieres una app tuya y tranquila, y A si priorizas que parezca de Windows.

Revisión: dos rondas con captura en normal y con la ventana de confirmación, y comprobar_diseno. Corregí la retícula de 4 px, la jerarquía del título del inspector en C y las rutas repetidas. Las casillas del diálogo y los campos de texto son controles reales, no adorno. Quedan a propósito: los colores sueltos, que pasan a tokens cuando elijas; tres familias entre opciones (Inter, DM Sans, IBM Plex Mono), una o dos por dirección; Inter y Lucide sustituyen a Segoe UI Variable e iconos Fluent, que no están disponibles aquí. Cada dirección está en su modo natural (A y B claros, C oscuro); el otro modo se deriva de los mismos tonos. El menú contextual con clic derecho aún no está dibujado.

### Estación de trabajo con la paleta de Windows 11 y acento gris oscuro

Mantengo toda la estructura de C (árbol de proyectos, pestañas, barra de herramientas, cabecera de columnas, menú Archivo/Edición/Ver, barra de estado, fechas y atajos en IBM Plex Mono, ventana modal con su barra) y cambio solo el color: fondos Mica claros y grises neutros de Windows 11 con separadores finos. El acento es gris oscuro #2b2b2b con texto blanco en fila seleccionada, botón principal, pestaña activa, foco y casillas marcadas. Los estados van aparte: rojo para atrasadas y errores, verde azulado discreto para lo que propone el agente, y los 8 colores de proyecto solo como punto. El modo oscuro queda derivado de los mismos tonos en la hoja de color. Como elegiste C, he quitado las direcciones A y B. Entrego Hoy (con la ventana de confirmación y el menú de clic derecho sobre una tarea, como escenarios), la Ventanita de confirmación a 760×540, Calendario (mes), Ficha de proyecto y la hoja «Componentes» con tokens, escala de letra y cada pieza en sus estados. En la revisión corregí filas que se desbordaban en el panel derecho, títulos de grupo que mostraban el valor por defecto y la retícula de 4 px. Las notas que quedan en «criterio» (recuadros e iconos en el diálogo, campos y casillas) son controles reales de una ventana de Windows, no adornos. Inter y Lucide sustituyen a Segoe UI Variable y Fluent, que no están disponibles aquí. Pendiente: estados vacío y «sin PC» como escenarios, y la versión oscura dibujada.

### Dirección C cerrada: «Hoy» es ya la pantalla definitiva

No he tocado colores, medidas ni textos. La pantalla «Dirección C — Estación de trabajo» ya no es una opción: se llama «Hoy», con ruta /hoy y sin grupo de direcciones pendiente, así que no queda nada por elegir. Las demás pantallas (Calendario, Ficha de proyecto, Ventanita y Componentes) siguen igual. Las decisiones del proyecto estaban vacías, es decir, no había ninguna «Dirección visual: falta elegir» registrada en el diseño; si el editor aún muestra una pendiente, debería desaparecer al refrescar. Te dejo propuesta la decisión «C elegida» para que la apruebes tú, porque aprobar es solo tuyo.
