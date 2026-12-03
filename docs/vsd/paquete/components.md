# Componentes

## Celda de día (`comp-dia`)

- Celda de día (`cd-c`, container)
  en flujo; ancho rellena el espacio; alto rellena el espacio
  distribución column, separación 4, alineación stretch, reparto start, relleno 8
  - Número (`cd-n`, text) — «3»
    en flujo; ancho rellena el espacio; alto 22 px
  - Evento 1 (`cd-e1`, text) — «»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Evento 2 (`cd-e2`, text) — «»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Evento 3 (`cd-e3`, text) — «»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `ev1` (string) → `cd-e1.content.text`
- `ev2` (string) → `cd-e2.content.text`
- `ev3` (string) → `cd-e3.content.text`
- `numero` (string) → `cd-n.content.text`

Instancias: `d-1`, `d-3`, `d-4`, `d-5`, `d-6`, `d-7`, `d-8`, `d-9`, `d-10`, `d-11`, `d-12`, `d-13`, `d-14`, `d-15`, `d-16`, `d-17`, `d-18`, `d-19`, `d-20`, `d-21`, `d-22`, `d-23`, `d-24`, `d-25`, `d-26`, `d-27`, `d-28`, `d-29`, `d-30`, `d-31`, `i-d1`.

## Elemento de navegación (`comp-nav`)

- Elemento de navegación (`cp-nv`, container)
  en flujo; ancho rellena el espacio; alto 26 px
  distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":16,"right":12,"bottom":0}
  - Icono (`cp-nv-i`, icon) — icono calendar
    en flujo; ancho 14 px; alto 14 px
  - Etiqueta (`cp-nv-t`, text) — «Calendario»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Cuenta (`cp-nv-c`, text) — «»
    en flujo; ancho 24 px; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `icono` (string) → `cp-nv-i.icon`
- `cuenta` (string) → `cp-nv-c.content.text`
- `etiqueta` (string) → `cp-nv-t.content.text`

Instancias: `hn2`, `hn3`, `hn4`, `hn5`, `cln1`, `cln3`, `cln4`, `cln5`, `i-n1`, `cg23-cln1`, `cg23-cln2`, `cg23-cln3`, `cg23-cln4`, `cg23-cln5`.

## Pestaña (`comp-tab`)

- Pestaña (`cp-tb`, container, rol button)
  en flujo; ancho se ajusta al contenido; alto rellena el espacio
  distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":16,"right":12,"bottom":0}
  - Etiqueta (`cp-tb-t`, text) — «Calendario»
    en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
  - Cerrar (`cp-tb-x`, icon) — icono x
    en flujo; ancho 12 px; alto 12 px

Propiedades que cada instancia puede cambiar:
- `etiqueta` (string) → `cp-tb-t.content.text`

Instancias: `ht2`, `ht3`, `clt1`, `clt3`, `i-t1`, `cg23-clt1`, `cg23-clt2`.

## Panel del agente (`comp-chat`)

- Panel del agente (`cc-p`, container)
  en flujo; ancho rellena el espacio; alto rellena el espacio
  distribución column, separación 0, alineación stretch, reparto start, relleno 0
  - Cabecera del chat (`cc-h`, container)
    en flujo; ancho rellena el espacio; alto 32 px
    distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
    - Título (`cc-ht`, text) — «Agente»
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
    - Modelo (`cc-hm`, text) — «Rápido ▾»
      en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
  - Mensajes (`cc-m`, container)
    en flujo; ancho rellena el espacio; alto rellena el espacio
    distribución column, separación 12, alineación stretch, reparto start, relleno 12
    - Fila usuario 1 (`cc-u1r`, container)
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
      distribución row, separación 0, alineación center, reparto end, relleno 0
      - Burbuja usuario 1 (`cc-u1`, container)
        en flujo; ancho se ajusta al contenido (máx 290); alto se ajusta al contenido
        distribución column, separación 0, alineación stretch, reparto start, relleno {"top":8,"left":12,"right":12,"bottom":8}
        - Texto (`cc-u1t`, text) — «¿qué tengo para hoy?»
          en flujo; ancho se ajusta al contenido (máx 266); alto se ajusta al contenido
    - Respuesta del agente 1 (`cc-a1`, text) — «Reunión con Marta a las 10:00 y dentista a las 17:30. Atrasada: Enviar presupuesto a la gestoría. Vencen hoy: Revisar pagos de noviembre, Pagar la luz y Subir precios de la carta.»
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
    - Fila usuario 2 (`cc-u2r`, container)
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
      distribución row, separación 0, alineación center, reparto end, relleno 0
      - Burbuja usuario 2 (`cc-u2`, container)
        en flujo; ancho se ajusta al contenido (máx 290); alto se ajusta al contenido
        distribución column, separación 0, alineación stretch, reparto start, relleno {"top":8,"left":12,"right":12,"bottom":8}
        - Texto (`cc-u2t`, text) — «pidefacil: revisar facturas de diciembre, llamar a Pepe el viernes»
          en flujo; ancho se ajusta al contenido (máx 266); alto se ajusta al contenido
    - Respuesta del agente 2 (`cc-a2`, text) — «He propuesto dos tareas en pidefacil: revisar facturas de diciembre y llamar a Pepe el viernes 4.»
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
    - Revisar propuestas (`cc-bt`, container, rol button)
      en flujo; ancho se ajusta al contenido; alto 24 px
      distribución row, separación 0, alineación center, reparto center, relleno {"top":0,"left":12,"right":12,"bottom":0}
      - Texto (`cc-btt`, text) — «Revisar 2 propuestas»
        en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
  - Zona de entrada (`cc-in`, container)
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
    distribución column, separación 0, alineación stretch, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":12}
    - Campo del chat (`cc-inb`, container)
      en flujo; ancho rellena el espacio; alto 72 px
      distribución column, separación 0, alineación stretch, reparto start, relleno 8
      - Marcador de texto (`cc-inp`, text) — «Escribe lo que quieras apuntar o preguntar»
        en flujo; ancho rellena el espacio; alto rellena el espacio
      - Ayuda (`cc-inh`, text) — «Intro envía · Mayús+Intro, salto de línea»
        en flujo; ancho rellena el espacio; alto se ajusta al contenido

Sin propiedades expuestas.

Instancias: `hchat`, `clchat`, `cg23-clchat`.

## Fila de tarea (`comp-fila`)

- Fila de tarea (`cp-fl`, container)
  en flujo; ancho rellena el espacio; alto 28 px
  distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
  - Marcador (`cp-fl-m`, icon) — icono circle
    en flujo; ancho 14 px; alto 14 px
  - Título (`cp-fl-t`, text) — «Pagar la luz»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Proyecto (`cp-fl-pc`, container)
    en flujo; ancho 108 px; alto se ajusta al contenido
    distribución row, separación 8, alineación center, reparto start, relleno 0
    - Punto de proyecto (`cp-fl-pd`, shape)
      en flujo; ancho 8 px; alto 8 px
    - Nombre de proyecto (`cp-fl-pt`, text) — «casa»
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Fecha (`cp-fl-d`, text) — «hoy»
    en flujo; ancho 92 px; alto se ajusta al contenido
  - Estado (`cp-fl-x`, text) — «pendiente»
    en flujo; ancho 116 px; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `fecha` (string) → `cp-fl-d.content.text`
- `icono` (string) → `cp-fl-m.icon`
- `estado` (string) → `cp-fl-x.content.text`
- `titulo` (string) → `cp-fl-t.content.text`
- `proyecto` (string) → `cp-fl-pt.content.text`
- `colorProyecto` (string) → `cp-fl-pd.appearance.fill`

Instancias: `k-r2`, `k-r6`, `k-r7`, `l-r1`, `pf-r2`, `pf-r3`, `pf-r4`, `pf-r5`.

## Proyecto del árbol (`comp-proy`)

- Proyecto del árbol (`cp-pr`, container)
  en flujo; ancho rellena el espacio; alto 26 px
  distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
  - Plegar (`cp-pr-a`, icon) — icono chevron-right
    en flujo; ancho 12 px; alto 12 px
  - Punto de proyecto (`cp-pr-d`, shape)
    en flujo; ancho 8 px; alto 8 px
  - Nombre (`cp-pr-t`, text) — «pidefacil»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Cuenta (`cp-pr-c`, text) — «5»
    en flujo; ancho 24 px; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `cuenta` (string) → `cp-pr-c.content.text`
- `nombre` (string) → `cp-pr-t.content.text`
- `colorPunto` (string) → `cp-pr-d.appearance.fill`

Instancias: `hp1`, `hp2`, `hp3`, `hp4`, `clp1`, `clp2`, `clp3`, `clp4`, `i-p1`, `cg23-clp2`, `cg23-clp3`, `cg23-clp4`.

## Campo de texto (`comp-campo`)

- Campo de texto (`cp-cm`, container)
  en flujo; ancho rellena el espacio; alto 26 px
  distribución row, separación 0, alineación center, reparto start, relleno {"top":0,"left":8,"right":8,"bottom":0}
  - Texto (`cp-cm-t`, text) — «Revisar facturas de diciembre»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `texto` (string) → `cp-cm-t.content.text`

Instancias: `i-k3`.

## Cabecera de grupo (`comp-grupo`)

- Cabecera de grupo (`cp-gr`, container)
  en flujo; ancho rellena el espacio; alto 24 px
  distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
  - Plegar (`cp-gr-a`, icon) — icono chevron-down
    en flujo; ancho 12 px; alto 12 px
  - Título (`cp-gr-t`, text) — «Hoy (5)»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `titulo` (string) → `cp-gr-t.content.text`

Instancias: `hg3`, `hg4`, `hg5`, `l-g1`, `pf-g2`, `pf-g3`, `pf-g4`.

## Casilla marcada (`comp-chk-on`)

- Casilla marcada (`cp-co`, container, rol checkbox)
  en flujo; ancho 16 px; alto 16 px
  distribución column, separación 0, alineación center, reparto center, relleno 0
  - Marca (`cp-co-k`, icon) — icono check
    en flujo; ancho 12 px; alto 12 px

Sin propiedades expuestas.

Instancias: `i-k1`.

## Barra de estado (`comp-status`)

- Barra de estado (`cs-st`, container)
  en flujo; ancho rellena el espacio; alto 24 px
  distribución row, separación 24, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
  - PC conectado (`cs-pc`, text) — «● PC conectado»
    en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
  - Estado del agente (`cs-ag`, text) — «Agente: Rápido · listo»
    en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
  - Avisos pendientes (`cs-av`, text) — «1 aviso pendiente»
    en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
  - Hueco (`cs-sp`, container)
    en flujo; ancho rellena el espacio; alto 4 px
    distribución free, relleno 0
  - Selección (`cs-sel`, text) — «1 de 11 seleccionada»
    en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
  - Sincronizado (`cs-sy`, text) — «Sincronizado hace 5 min»
    en flujo; ancho se ajusta al contenido; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `seleccion` (string) → `cs-sel.content.text`

Instancias: `h-st`, `i-w2`, `cl-st`, `cg23-cl-st`.

## Botón principal (`comp-btn-pri`)

- Botón principal (`cp-bp`, container, rol button)
  en flujo; ancho se ajusta al contenido; alto 24 px
  distribución row, separación 8, alineación center, reparto center, relleno {"top":0,"left":12,"right":12,"bottom":0}
  - Etiqueta (`cp-bp-t`, text) — «Nueva tarea»
    en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
  - Atajo (`cp-bp-k`, text) — «Ctrl+N»
    en flujo; ancho se ajusta al contenido; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `atajo` (string) → `cp-bp-k.content.text`
- `etiqueta` (string) → `cp-bp-t.content.text`

Instancias: `hb1`, `clb4`, `i-bp`, `i-bpd`, `pf-b1`.

## Botón secundario (`comp-btn-sec`)

- Botón secundario (`cp-bs`, container, rol button)
  en flujo; ancho se ajusta al contenido; alto 24 px
  distribución row, separación 8, alineación center, reparto center, relleno {"top":0,"left":12,"right":12,"bottom":0}
  - Etiqueta (`cp-bs-t`, text) — «Decidir después»
    en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
  - Atajo (`cp-bs-k`, text) — «»
    en flujo; ancho se ajusta al contenido; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `atajo` (string) → `cp-bs-k.content.text`
- `etiqueta` (string) → `cp-bs-t.content.text`

Instancias: `clb1`, `clb2`, `clb3`, `i-bs`, `i-bsd`, `pf-b2`.

## Botón de barra (`comp-btn-txt`)

- Botón de barra (`cp-bt`, container, rol button)
  en flujo; ancho se ajusta al contenido; alto 24 px
  distribución row, separación 8, alineación center, reparto center, relleno {"top":0,"left":8,"right":8,"bottom":0}
  - Etiqueta (`cp-bt-t`, text) — «Marcar hecha»
    en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
  - Atajo (`cp-bt-k`, text) — «Ctrl+Intro»
    en flujo; ancho se ajusta al contenido; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `atajo` (string) → `cp-bt-k.content.text`
- `etiqueta` (string) → `cp-bt-t.content.text`

Instancias: `hb2`, `hb3`, `clb5`, `clb6`, `i-bt`, `pf-b3`.

## Burbuja del usuario (`comp-burbuja`)

- Burbuja del usuario (`cp-bu`, container)
  en flujo; ancho se ajusta al contenido (máx 290); alto se ajusta al contenido
  distribución column, separación 0, alineación stretch, reparto start, relleno {"top":8,"left":12,"right":12,"bottom":8}
  - Texto (`cp-bu-t`, text) — «¿qué tengo para hoy?»
    en flujo; ancho se ajusta al contenido (máx 266); alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `texto` (string) → `cp-bu-t.content.text`

Instancias: `i-k7`.

## Casilla sin marcar (`comp-chk-off`)

- Casilla sin marcar (`cp-cf`, container, rol checkbox)
  en flujo; ancho 16 px; alto 16 px
  distribución free, relleno 0

Sin propiedades expuestas.

Instancias: `i-k2`.

## Celda de día (hoy) (`comp-dia-hoy`)

- Celda de día (hoy) (`ch-c`, container)
  en flujo; ancho rellena el espacio; alto rellena el espacio
  distribución column, separación 4, alineación stretch, reparto start, relleno 8
  - Marca de hoy (`ch-nw`, container)
    en flujo; ancho 22 px; alto 22 px
    distribución column, separación 0, alineación center, reparto center, relleno 0
    - Número (`ch-n`, text) — «2»
      en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
  - Evento 1 (`ch-e1`, text) — «»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Evento 2 (`ch-e2`, text) — «»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Evento 3 (`ch-e3`, text) — «»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `ev1` (string) → `ch-e1.content.text`
- `ev2` (string) → `ch-e2.content.text`
- `ev3` (string) → `ch-e3.content.text`
- `numero` (string) → `ch-n.content.text`

Instancias: `d-2`, `i-d2`.

## Ventana de confirmación del agente (`comp-dialogo`)

- Ventana de confirmación del agente (`cg`, container)
  anclado top-left, desplazamiento (0, 0); ancho 680 px; alto se ajusta al contenido
  distribución column, separación 0, alineación stretch, reparto start, relleno 0
  - Barra de título del diálogo (`cg-tb`, container)
    en flujo; ancho rellena el espacio; alto 32 px
    distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
    - Icono (`cg-tbi`, icon) — icono circle-check
      en flujo; ancho 14 px; alto 14 px
    - Título de la ventana (`cg-tbt`, text) — «Organizador»
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
    - Cerrar (`cg-tbx`, icon) — icono x
      en flujo; ancho 14 px; alto 14 px
  - Cuerpo (`cg-bd`, container)
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
    distribución column, separación 8, alineación stretch, reparto start, relleno 24
    - Título (`cg-h`, text) — «Revisa lo que ha preparado el agente»
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
    - Subtítulo (`cg-s`, text) — «Corrige lo que haga falta. Solo se guarda lo que dejes marcado.»
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
    - Cabecera de columnas (`cg-th`, container)
      en flujo; ancho rellena el espacio; alto 28 px
      distribución row, separación 8, alineación end, reparto start, relleno 0
      - Hueco casilla (`cg-th0`, container)
        en flujo; ancho 16 px; alto 4 px
        distribución free, relleno 0
      - Columna Tipo (`cg-th1`, text) — «Tipo»
        en flujo; ancho 56 px; alto se ajusta al contenido
      - Columna Título (`cg-th2`, text) — «Qué se guardará»
        en flujo; ancho rellena el espacio; alto se ajusta al contenido
      - Columna Proyecto (`cg-th3`, text) — «Proyecto»
        en flujo; ancho 116 px; alto se ajusta al contenido
      - Columna Fecha (`cg-th4`, text) — «Fecha»
        en flujo; ancho 84 px; alto se ajusta al contenido
    - Propuesta 1 (`cg-r1`, container)
      en flujo; ancho rellena el espacio; alto 32 px
      distribución row, separación 8, alineación center, reparto start, relleno 0
      - Casilla marcada (`cg-r1c`, container)
        en flujo; ancho 16 px; alto 16 px
        distribución column, separación 0, alineación center, reparto center, relleno 0
        - Marca (`cg-r1ck`, icon) — icono check
          en flujo; ancho 12 px; alto 12 px
      - Tipo (`cg-r1k`, text) — «tarea»
        en flujo; ancho 56 px; alto se ajusta al contenido
      - Campo editable (`cg-r1i`, container)
        en flujo; ancho rellena el espacio; alto 26 px
        distribución row, separación 0, alineación center, reparto start, relleno {"top":0,"left":8,"right":8,"bottom":0}
        - Texto (`cg-r1t`, text) — «Revisar facturas de diciembre»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
      - Selector de proyecto (`cg-r1p`, container)
        en flujo; ancho 116 px; alto 26 px
        distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":8,"right":8,"bottom":0}
        - Punto (`cg-r1pd`, shape)
          en flujo; ancho 8 px; alto 8 px
        - Proyecto (`cg-r1pt`, text) — «pidefacil ▾»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
      - Fecha (`cg-r1d`, text) — «sin fecha»
        en flujo; ancho 84 px; alto se ajusta al contenido
    - Propuesta 2 (`cg-r2`, container)
      en flujo; ancho rellena el espacio; alto 32 px
      distribución row, separación 8, alineación center, reparto start, relleno 0
      - Casilla marcada (`cg-r2c`, container)
        en flujo; ancho 16 px; alto 16 px
        distribución column, separación 0, alineación center, reparto center, relleno 0
        - Marca (`cg-r2ck`, icon) — icono check
          en flujo; ancho 12 px; alto 12 px
      - Tipo (`cg-r2k`, text) — «tarea»
        en flujo; ancho 56 px; alto se ajusta al contenido
      - Campo editable (`cg-r2i`, container)
        en flujo; ancho rellena el espacio; alto 26 px
        distribución row, separación 0, alineación center, reparto start, relleno {"top":0,"left":8,"right":8,"bottom":0}
        - Texto (`cg-r2t`, text) — «Llamar a Pepe»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
      - Selector de proyecto (`cg-r2p`, container)
        en flujo; ancho 116 px; alto 26 px
        distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":8,"right":8,"bottom":0}
        - Punto (`cg-r2pd`, shape)
          en flujo; ancho 8 px; alto 8 px
        - Proyecto (`cg-r2pt`, text) — «pidefacil ▾»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
      - Fecha (`cg-r2d`, text) — «viernes 4»
        en flujo; ancho 84 px; alto se ajusta al contenido
    - Propuesta 3 cambio (`cg-r3`, container)
      en flujo; ancho rellena el espacio; alto 32 px
      distribución row, separación 8, alineación center, reparto start, relleno 0
      - Casilla marcada (`cg-r3c`, container)
        en flujo; ancho 16 px; alto 16 px
        distribución column, separación 0, alineación center, reparto center, relleno 0
        - Marca (`cg-r3ck`, icon) — icono check
          en flujo; ancho 12 px; alto 12 px
      - Tipo (`cg-r3k`, text) — «cambiar»
        en flujo; ancho 56 px; alto se ajusta al contenido
      - Campo editable (`cg-r3i`, container)
        en flujo; ancho rellena el espacio; alto 26 px
        distribución row, separación 0, alineación center, reparto start, relleno {"top":0,"left":8,"right":8,"bottom":0}
        - Texto (`cg-r3t`, text) — «“Revisar pagos”: estado → hecha»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
      - Selector de proyecto (`cg-r3p`, container)
        en flujo; ancho 116 px; alto 26 px
        distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":8,"right":8,"bottom":0}
        - Punto (`cg-r3pd`, shape)
          en flujo; ancho 8 px; alto 8 px
        - Proyecto (`cg-r3pt`, text) — «pidefacil ▾»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
      - Fecha (`cg-r3d`, text) — «»
        en flujo; ancho 84 px; alto se ajusta al contenido
    - Propuesta 4 sin marcar (`cg-r4`, container)
      en flujo; ancho rellena el espacio; alto 32 px
      distribución row, separación 8, alineación center, reparto start, relleno 0
      - Casilla sin marcar (`cg-r4c`, container)
        en flujo; ancho 16 px; alto 16 px
        distribución free, relleno 0
      - Tipo (`cg-r4k`, text) — «nota»
        en flujo; ancho 56 px; alto se ajusta al contenido
      - Campo editable (`cg-r4i`, container)
        en flujo; ancho rellena el espacio; alto 26 px
        distribución row, separación 0, alineación center, reparto start, relleno {"top":0,"left":8,"right":8,"bottom":0}
        - Texto (`cg-r4t`, text) — «Comprar pilas»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
      - Selector de proyecto (`cg-r4p`, container)
        en flujo; ancho 116 px; alto 26 px
        distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":8,"right":8,"bottom":0}
        - Punto (`cg-r4pd`, shape)
          en flujo; ancho 8 px; alto 8 px
        - Proyecto (`cg-r4pt`, text) — «casa ▾»
          en flujo; ancho rellena el espacio; alto se ajusta al contenido
      - Fecha (`cg-r4d`, text) — «mañana»
        en flujo; ancho 84 px; alto se ajusta al contenido
  - Pie con botones (`cg-ft`, container)
    en flujo; ancho rellena el espacio; alto 56 px
    distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":24,"right":24,"bottom":0}
    - Descartar todo (`cg-f1`, text, rol button) — «Descartar todo»
      en flujo; ancho rellena el espacio; alto 28 px
    - Decidir después (`cg-f2`, text, rol button) — «Decidir después»
      en flujo; ancho 124 px; alto 28 px
    - Guardar las marcadas (`cg-f3`, text, rol button) — «Guardar las marcadas (3)»
      en flujo; ancho 188 px; alto 28 px

Sin propiedades expuestas.

Instancias: `i-w3`, `k-dlg`, `v-dlg`.

## Fila de propuesta del agente (`comp-fila-ag`)

- Fila de propuesta del agente (`cp-fa`, container)
  en flujo; ancho rellena el espacio; alto 28 px
  distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
  - Marcador del agente (`cp-fa-m`, icon) — icono sparkles
    en flujo; ancho 14 px; alto 14 px
  - Título (`cp-fa-t`, text) — «tarea: Cambiar el filtro de la caldera»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Proyecto (`cp-fa-pc`, container)
    en flujo; ancho 108 px; alto se ajusta al contenido
    distribución row, separación 8, alineación center, reparto start, relleno 0
    - Punto de proyecto (`cp-fa-pd`, shape)
      en flujo; ancho 8 px; alto 8 px
    - Nombre de proyecto (`cp-fa-pt`, text) — «casa»
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Fecha (`cp-fa-d`, text) — «sábado 5»
    en flujo; ancho 92 px; alto se ajusta al contenido
  - Revisar y guardar (`cp-fa-x`, text, rol button) — «Revisar y guardar»
    en flujo; ancho 116 px; alto 20 px

Propiedades que cada instancia puede cambiar:
- `boton` (string) → `cp-fa-x.content.text`
- `fecha` (string) → `cp-fa-d.content.text`
- `titulo` (string) → `cp-fa-t.content.text`
- `proyecto` (string) → `cp-fa-pt.content.text`
- `colorProyecto` (string) → `cp-fa-pd.appearance.fill`

Instancias: `k-r1`, `l-r6`.

## Fila de evento (`comp-fila-ev`)

- Fila de evento (`cp-fv`, container)
  en flujo; ancho rellena el espacio; alto 28 px
  distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
  - Marcador (`cp-fv-m`, icon) — icono calendar-clock
    en flujo; ancho 14 px; alto 14 px
  - Título (`cp-fv-t`, text) — «Reunión con Marta»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Tipo (`cp-fv-p`, text) — «evento»
    en flujo; ancho 108 px; alto se ajusta al contenido
  - Hora (`cp-fv-d`, text) — «10:00–11:00»
    en flujo; ancho 92 px; alto se ajusta al contenido
  - Extra (`cp-fv-x`, text) — «aviso 15 min antes»
    en flujo; ancho 116 px; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `hora` (string) → `cp-fv-d.content.text`
- `extra` (string) → `cp-fv-x.content.text`
- `titulo` (string) → `cp-fv-t.content.text`

Instancias: `k-r4`, `k-r8`, `l-r7`.

## Elemento de navegación seleccionado (`comp-nav-sel`)

- Elemento de navegación seleccionado (`cp-ns`, container)
  en flujo; ancho rellena el espacio; alto 26 px
  distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":16,"right":12,"bottom":0}
  - Icono (`cp-ns-i`, icon) — icono sun
    en flujo; ancho 14 px; alto 14 px
  - Etiqueta (`cp-ns-t`, text) — «Hoy»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Cuenta (`cp-ns-c`, text) — «5»
    en flujo; ancho 24 px; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `icono` (string) → `cp-ns-i.icon`
- `cuenta` (string) → `cp-ns-c.content.text`
- `etiqueta` (string) → `cp-ns-t.content.text`

Instancias: `hn1`, `cln2`, `i-n2`.

## Pestaña activa (`comp-tab-act`)

- Pestaña activa (`cp-ta`, container)
  en flujo; ancho se ajusta al contenido; alto rellena el espacio
  distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":16,"right":12,"bottom":0}
  - Etiqueta (`cp-ta-t`, text) — «Hoy»
    en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
  - Cerrar (`cp-ta-x`, icon) — icono x
    en flujo; ancho 12 px; alto 12 px

Propiedades que cada instancia puede cambiar:
- `etiqueta` (string) → `cp-ta-t.content.text`

Instancias: `ht1`, `clt2`, `i-t2`, `cg23-clt3`.

## Fila de tarea seleccionada (`comp-fila-sel`)

- Fila de tarea seleccionada (`cp-fs`, container)
  en flujo; ancho rellena el espacio; alto 28 px
  distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
  - Marcador (`cp-fs-m`, icon) — icono circle
    en flujo; ancho 14 px; alto 14 px
  - Título (`cp-fs-t`, text) — «Revisar pagos de noviembre»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Proyecto (`cp-fs-pc`, container)
    en flujo; ancho 108 px; alto se ajusta al contenido
    distribución row, separación 8, alineación center, reparto start, relleno 0
    - Punto de proyecto (`cp-fs-pd`, shape)
      en flujo; ancho 8 px; alto 8 px
    - Nombre de proyecto (`cp-fs-pt`, text) — «pidefacil»
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Fecha (`cp-fs-d`, text) — «hoy»
    en flujo; ancho 92 px; alto se ajusta al contenido
  - Estado (`cp-fs-x`, text) — «pendiente»
    en flujo; ancho 116 px; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `fecha` (string) → `cp-fs-d.content.text`
- `icono` (string) → `cp-fs-m.icon`
- `estado` (string) → `cp-fs-x.content.text`
- `titulo` (string) → `cp-fs-t.content.text`
- `proyecto` (string) → `cp-fs-pt.content.text`
- `colorProyecto` (string) → `cp-fs-pd.appearance.fill`

Instancias: `k-r5`, `l-r2`.

## Cabecera de grupo del agente (`comp-grupo-ag`)

- Cabecera de grupo del agente (`cp-gg`, container)
  en flujo; ancho rellena el espacio; alto 24 px
  distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
  - Plegar (`cp-gg-a`, icon) — icono chevron-down
    en flujo; ancho 12 px; alto 12 px
  - Título (`cp-gg-t`, text) — «Para revisar (2)»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `titulo` (string) → `cp-gg-t.content.text`

Instancias: `hg1`, `l-g3`.

## Proyecto del árbol seleccionado (`comp-proy-sel`)

- Proyecto del árbol seleccionado (`cp-ps`, container)
  en flujo; ancho rellena el espacio; alto 26 px
  distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
  - Plegar (`cp-ps-a`, icon) — icono chevron-down
    en flujo; ancho 12 px; alto 12 px
  - Punto de proyecto (`cp-ps-d`, shape)
    en flujo; ancho 8 px; alto 8 px
  - Nombre (`cp-ps-t`, text) — «pidefacil»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Cuenta (`cp-ps-c`, text) — «5»
    en flujo; ancho 24 px; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `cuenta` (string) → `cp-ps-c.content.text`
- `nombre` (string) → `cp-ps-t.content.text`
- `colorPunto` (string) → `cp-ps-d.appearance.fill`

Instancias: `i-p2`, `cg23-clp1`.

## Barra de título de la ventana (`comp-titlebar`)

- Barra de título de la ventana (`ct-tb`, container)
  en flujo; ancho rellena el espacio; alto 36 px
  distribución row, separación 16, alineación center, reparto start, relleno {"top":0,"left":12,"right":0,"bottom":0}
  - Icono de la app (`ct-i`, icon) — icono circle-check
    en flujo; ancho 16 px; alto 16 px
  - Menú Archivo (`ct-m1`, text) — «Archivo»
    en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
  - Menú Edición (`ct-m2`, text) — «Edición»
    en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
  - Menú Ver (`ct-m3`, text) — «Ver»
    en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
  - Menú Agente (`ct-m4`, text) — «Agente»
    en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
  - Hueco arrastrable (`ct-s1`, container)
    en flujo; ancho rellena el espacio; alto 8 px
    distribución free, relleno 0
  - Búsqueda (`ct-se`, container, rol search)
    en flujo; ancho 340 px; alto 24 px
    distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":8,"right":8,"bottom":0}
    - Lupa (`ct-se-i`, icon) — icono search
      en flujo; ancho 14 px; alto 14 px
    - Marcador de texto (`ct-se-t`, text) — «Buscar en todo»
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
    - Atajo (`ct-se-k`, text) — «Ctrl+K»
      en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
  - Hueco arrastrable 2 (`ct-s2`, container)
    en flujo; ancho rellena el espacio; alto 8 px
    distribución free, relleno 0
  - Apuntar (`ct-ap`, container, rol button)
    en flujo; ancho se ajusta al contenido; alto 24 px
    distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":8,"right":8,"bottom":0}
    - Texto (`ct-ap-t`, text) — «Apuntar»
      en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
    - Atajo (`ct-ap-k`, text) — «Mayús+F2»
      en flujo; ancho se ajusta al contenido; alto se ajusta al contenido
  - Controles de ventana (`ct-wc`, container)
    en flujo; ancho se ajusta al contenido; alto rellena el espacio
    distribución row, separación 0, alineación stretch, reparto start, relleno 0
    - Minimizar (`ct-w1`, container, rol button)
      en flujo; ancho 46 px; alto rellena el espacio
      distribución column, separación 0, alineación center, reparto center, relleno 0
      - Icono (`ct-w1i`, icon) — icono minus
        en flujo; ancho 14 px; alto 14 px
    - Maximizar (`ct-w2`, container, rol button)
      en flujo; ancho 46 px; alto rellena el espacio
      distribución column, separación 0, alineación center, reparto center, relleno 0
      - Icono (`ct-w2i`, icon) — icono square
        en flujo; ancho 12 px; alto 12 px
    - Cerrar (`ct-w3`, container, rol button)
      en flujo; ancho 46 px; alto rellena el espacio
      distribución column, separación 0, alineación center, reparto center, relleno 0
      - Icono (`ct-w3i`, icon) — icono x
        en flujo; ancho 14 px; alto 14 px

Sin propiedades expuestas.

Instancias: `h-tb`, `i-w1`, `cl-tb`, `cg23-cl-tb`.

## Celda de día (otro mes) (`comp-dia-fuera`)

- Celda de día (otro mes) (`cf-c`, container)
  en flujo; ancho rellena el espacio; alto rellena el espacio
  distribución column, separación 4, alineación stretch, reparto start, relleno 8
  - Número (`cf-n`, text) — «30»
    en flujo; ancho rellena el espacio; alto 22 px
  - Evento 1 (`cf-e1`, text) — «»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `ev1` (string) → `cf-e1.content.text`
- `numero` (string) → `cf-n.content.text`

Instancias: `d-j1`, `d-j2`, `d-j3`, `i-d3`, `d-30n`.

## Elemento de menú (`comp-menu-item`)

- Elemento de menú (`cp-mi`, container, rol menuitem)
  en flujo; ancho rellena el espacio; alto 28 px
  distribución row, separación 16, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
  - Etiqueta (`cp-mi-t`, text) — «Marcar como hecha»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Atajo (`cp-mi-k`, text) — «Ctrl+Intro»
    en flujo; ancho se ajusta al contenido; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `atajo` (string) → `cp-mi-k.content.text`
- `etiqueta` (string) → `cp-mi-t.content.text`

Instancias: `km1`, `km2`, `km3`, `km4`, `km5`, `i-k5`.

## Campo de texto con foco (`comp-campo-foco`)

- Campo de texto con foco (`cp-cx`, container)
  en flujo; ancho rellena el espacio; alto 26 px
  distribución row, separación 0, alineación center, reparto start, relleno {"top":0,"left":8,"right":8,"bottom":0}
  - Texto (`cp-cx-t`, text) — «Revisar pagos de noviembre»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `texto` (string) → `cp-cx-t.content.text`

Instancias: `i-k4`, `k-dt`.

## Fila de tarea atrasada (`comp-fila-atras`)

- Fila de tarea atrasada (`cp-fr`, container)
  en flujo; ancho rellena el espacio; alto 28 px
  distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
  - Marcador (`cp-fr-m`, icon) — icono circle
    en flujo; ancho 14 px; alto 14 px
  - Título (`cp-fr-t`, text) — «Enviar presupuesto a la gestoría»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Proyecto (`cp-fr-pc`, container)
    en flujo; ancho 108 px; alto se ajusta al contenido
    distribución row, separación 8, alineación center, reparto start, relleno 0
    - Punto de proyecto (`cp-fr-pd`, shape)
      en flujo; ancho 8 px; alto 8 px
    - Nombre de proyecto (`cp-fr-pt`, text) — «pidefacil»
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Fecha (`cp-fr-d`, text) — «30 nov»
    en flujo; ancho 92 px; alto se ajusta al contenido
  - Estado (`cp-fr-x`, text) — «atrasada»
    en flujo; ancho 116 px; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `fecha` (string) → `cp-fr-d.content.text`
- `estado` (string) → `cp-fr-x.content.text`
- `titulo` (string) → `cp-fr-t.content.text`
- `proyecto` (string) → `cp-fr-pt.content.text`
- `colorProyecto` (string) → `cp-fr-pd.appearance.fill`

Instancias: `k-r3`, `l-r5`, `pf-r1`.

## Fila de tarea en curso (`comp-fila-curso`)

- Fila de tarea en curso (`cp-fc`, container)
  en flujo; ancho rellena el espacio; alto 28 px
  distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
  - Marcador (`cp-fc-m`, icon) — icono circle-dot
    en flujo; ancho 14 px; alto 14 px
  - Título (`cp-fc-t`, text) — «Preparar el despliegue»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Proyecto (`cp-fc-pc`, container)
    en flujo; ancho 108 px; alto se ajusta al contenido
    distribución row, separación 8, alineación center, reparto start, relleno 0
    - Punto de proyecto (`cp-fc-pd`, shape)
      en flujo; ancho 8 px; alto 8 px
    - Nombre de proyecto (`cp-fc-pt`, text) — «organizador»
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Fecha (`cp-fc-d`, text) — «mañana»
    en flujo; ancho 92 px; alto se ajusta al contenido
  - Estado (`cp-fc-x`, text) — «en curso»
    en flujo; ancho 116 px; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `fecha` (string) → `cp-fc-d.content.text`
- `titulo` (string) → `cp-fc-t.content.text`
- `proyecto` (string) → `cp-fc-pt.content.text`
- `colorProyecto` (string) → `cp-fc-pd.appearance.fill`

Instancias: `k-r9`, `l-r3`, `pf-r6`.

## Fila de tarea hecha (`comp-fila-hecha`)

- Fila de tarea hecha (`cp-fh`, container)
  en flujo; ancho rellena el espacio; alto 28 px
  distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
  - Marcador (`cp-fh-m`, icon) — icono circle-check
    en flujo; ancho 14 px; alto 14 px
  - Título (`cp-fh-t`, text) — «Renovar el dominio»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Proyecto (`cp-fh-pc`, container)
    en flujo; ancho 108 px; alto se ajusta al contenido
    distribución row, separación 8, alineación center, reparto start, relleno 0
    - Punto de proyecto (`cp-fh-pd`, shape)
      en flujo; ancho 8 px; alto 8 px
    - Nombre de proyecto (`cp-fh-pt`, text) — «organizador»
      en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Fecha (`cp-fh-d`, text) — «hace 2 h»
    en flujo; ancho 92 px; alto se ajusta al contenido
  - Estado (`cp-fh-x`, text) — «hecha»
    en flujo; ancho 116 px; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `fecha` (string) → `cp-fh-d.content.text`
- `titulo` (string) → `cp-fh-t.content.text`
- `proyecto` (string) → `cp-fh-pt.content.text`
- `colorProyecto` (string) → `cp-fh-pd.appearance.fill`

Instancias: `l-r4`, `k-r10`.

## Cabecera de grupo atrasadas (`comp-grupo-atras`)

- Cabecera de grupo atrasadas (`cp-gx`, container)
  en flujo; ancho rellena el espacio; alto 24 px
  distribución row, separación 8, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
  - Plegar (`cp-gx-a`, icon) — icono chevron-down
    en flujo; ancho 12 px; alto 12 px
  - Título (`cp-gx-t`, text) — «Atrasadas (1)»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `titulo` (string) → `cp-gx-t.content.text`

Instancias: `hg2`, `l-g2`, `pf-g1`.

## Elemento de menú destructivo (`comp-menu-item-peligro`)

- Elemento de menú destructivo (`cp-mp`, container, rol menuitem)
  en flujo; ancho rellena el espacio; alto 28 px
  distribución row, separación 16, alineación center, reparto start, relleno {"top":0,"left":12,"right":12,"bottom":0}
  - Etiqueta (`cp-mp-t`, text) — «Borrar»
    en flujo; ancho rellena el espacio; alto se ajusta al contenido
  - Atajo (`cp-mp-k`, text) — «Supr»
    en flujo; ancho se ajusta al contenido; alto se ajusta al contenido

Propiedades que cada instancia puede cambiar:
- `atajo` (string) → `cp-mp-k.content.text`
- `etiqueta` (string) → `cp-mp-t.content.text`

Instancias: `km6`, `i-k6`.

