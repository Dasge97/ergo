# Organizador — guía de construcción

Este paquete describe el sistema de diseño de un proyecto de tipo web (sus tokens y sus componentes) y las vistas que se han diseñado con él. Está pensado para que una persona o un modelo de programación (Claude u otro) lo construya en el producto real sin reinterpretarlo: primero las piezas, después las vistas.

## Reglas para quien construye

1. Sigue el diseño: las capturas de `screens/` son la referencia visual y `design.document.json` la fuente de verdad de medidas, colores y textos.
2. No inventes pantallas, secciones ni elementos que no estén en el paquete. Si algo falta, pregúntalo o déjalo indicado como pendiente.
3. Usa los tokens de `design-tokens.json` como variables del sistema de diseño. No copies colores sueltos.
4. Construye primero las piezas comunes y luego las vistas, en el orden de esta guía.
5. Conserva la intención de distribución (filas, columnas, anclajes, ancho máximo) en lugar de copiar coordenadas.
6. Cada vista está terminada cuando cumple sus criterios de `acceptance.md` en todos sus tamaños y estados.
7. Respeta la elección de tecnología del proyecto que recibe este paquete; el diseño no la impone.

## Objetivo

Aplicación personal para el día a día de una sola persona, un programador que lleva varios proyectos a la vez. Reúne tareas, notas, ideas y calendario ordenados por proyecto, y se usa sobre todo en el PC, dentro de una aplicación de escritorio para Windows que tiene siempre a la vista un chat con un agente. Se escribe en lenguaje libre ("pidefacil: revisar pagos, llamar a Juan el viernes"), el agente lo convierte en tareas o eventos y el usuario lo confirma en una ventana pequeña. Se abre muchas veces al día para ver qué toca hoy y apuntar rápido.

## Sistema de diseño

- **Tokens** (`design-tokens.json`): 28 colores, 6 medidas, 2 de texto. Crea una variable por token con su nombre de función; ningún color ni medida suelto en el código.
- **Componentes** (`components.md`): constrúyelos antes que las vistas, con sus propiedades y estados.
  - «Celda de día»: propiedades `ev1`, `ev2`, `ev3`, `numero` · 31 usos
  - «Elemento de navegación»: propiedades `icono`, `cuenta`, `etiqueta` · 14 usos
  - «Pestaña»: propiedades `etiqueta` · 7 usos
  - «Panel del agente» · 3 usos
  - «Fila de tarea»: propiedades `fecha`, `icono`, `estado`, `titulo`, `proyecto`, `colorProyecto` · 8 usos
  - «Proyecto del árbol»: propiedades `cuenta`, `nombre`, `colorPunto` · 12 usos
  - «Campo de texto»: propiedades `texto` · 1 uso
  - «Cabecera de grupo»: propiedades `titulo` · 7 usos
  - «Casilla marcada» · 1 uso
  - «Barra de estado»: propiedades `seleccion` · 4 usos
  - «Botón principal»: propiedades `atajo`, `etiqueta` · 5 usos
  - «Botón secundario»: propiedades `atajo`, `etiqueta` · 6 usos
  - «Botón de barra»: propiedades `atajo`, `etiqueta` · 6 usos
  - «Burbuja del usuario»: propiedades `texto` · 1 uso
  - «Casilla sin marcar» · 1 uso
  - «Celda de día (hoy)»: propiedades `ev1`, `ev2`, `ev3`, `numero` · 2 usos
  - «Ventana de confirmación del agente» · 3 usos
  - «Fila de propuesta del agente»: propiedades `boton`, `fecha`, `titulo`, `proyecto`, `colorProyecto` · 2 usos
  - «Fila de evento»: propiedades `hora`, `extra`, `titulo` · 3 usos
  - «Elemento de navegación seleccionado»: propiedades `icono`, `cuenta`, `etiqueta` · 3 usos
  - «Pestaña activa»: propiedades `etiqueta` · 4 usos
  - «Fila de tarea seleccionada»: propiedades `fecha`, `icono`, `estado`, `titulo`, `proyecto`, `colorProyecto` · 2 usos
  - «Cabecera de grupo del agente»: propiedades `titulo` · 2 usos
  - «Proyecto del árbol seleccionado»: propiedades `cuenta`, `nombre`, `colorPunto` · 2 usos
  - «Barra de título de la ventana» · 4 usos
  - «Celda de día (otro mes)»: propiedades `ev1`, `numero` · 5 usos
  - «Elemento de menú»: propiedades `atajo`, `etiqueta` · 6 usos
  - «Campo de texto con foco»: propiedades `texto` · 2 usos
  - «Fila de tarea atrasada»: propiedades `fecha`, `estado`, `titulo`, `proyecto`, `colorProyecto` · 3 usos
  - «Fila de tarea en curso»: propiedades `fecha`, `titulo`, `proyecto`, `colorProyecto` · 3 usos
  - «Fila de tarea hecha»: propiedades `fecha`, `titulo`, `proyecto`, `colorProyecto` · 2 usos
  - «Cabecera de grupo atrasadas»: propiedades `titulo` · 3 usos
  - «Elemento de menú destructivo»: propiedades `atajo`, `etiqueta` · 2 usos
- **Hoja de componentes**: la pantalla «Componentes» muestra cada pieza en todos sus estados (`screens/comps/desktop/base.png`). Es la referencia visual de las piezas, no una vista del producto.

## Orden de construcción

1. Tokens y fuentes (`design-tokens.json`).
2. Componentes, con sus estados (`components.md` y la hoja de componentes).
3. Vistas, en este orden:
   1. Calendario (mes) (`/calendario`)
   2. Hoy (`/hoy`)
   3. Ficha de proyecto (`/proyectos/pidefacil`)
   4. Ventanita de confirmación (`/confirmar`)
4. Navegación y estados (`interaction-spec.md`).

## Mapa de vistas

| Vista | Ruta | Acceso | Para qué sirve | Lleva a |
| --- | --- | --- | --- | --- |
| Calendario (mes) | `/calendario` | con sesión | El mes de un vistazo: eventos y tareas con fecha, con la agenda del día seleccionado y el chat del agente a la derecha. | — |
| Hoy | `/hoy` | con sesión | Qué toca hoy: lo que propone el agente, lo atrasado, lo de hoy y lo que está en curso, con el detalle editable de la tarea seleccionada y el chat del agente siempre a la vista. | — |
| Ficha de proyecto | `/proyectos/pidefacil` | con sesión | Todo lo de un proyecto en un sitio: tareas por estado, notas e ideas, y el chat del agente con el contexto del proyecto. | — |
| Ventanita de confirmación | `/confirmar` | con sesión | Ventana pequeña donde se revisa, corrige y confirma lo que el agente ha convertido en tareas o eventos antes de guardarlo. | — |

`sitemap.json` contiene el mismo mapa en formato legible por programas.

## Vistas

### Calendario (mes)

- Ruta: `/calendario`
- Acceso: solo con sesión iniciada
- Para qué sirve: El mes de un vistazo: eventos y tareas con fecha, con la agenda del día seleccionado y el chat del agente a la derecha.
- Datos que necesita: Eventos (hora, aviso, todo el día) y tareas con fecha del mes, día seleccionado
- Tamaños: Escritorio 1440×900. Ocupa exactamente la pantalla, sin scroll de página.
- Usa las piezas comunes: «Barra de título de la ventana», «Elemento de navegación», «Elemento de navegación seleccionado», «Proyecto del árbol», «Pestaña», «Pestaña activa», «Botón secundario», «Botón principal», «Botón de barra», «Celda de día (otro mes)», «Celda de día», «Celda de día (hoy)», «Panel del agente», «Barra de estado».
- Capturas: `screens/cal/desktop/base.png`.

### Hoy

- Ruta: `/hoy`
- Acceso: solo con sesión iniciada
- Para qué sirve: Qué toca hoy: lo que propone el agente, lo atrasado, lo de hoy y lo que está en curso, con el detalle editable de la tarea seleccionada y el chat del agente siempre a la vista.
- Datos que necesita: Tareas, eventos, bandeja y apuntes de agentes del día, con su proyecto, fecha y estado
- Tamaños: Escritorio 1440×900. Ocupa exactamente la pantalla, sin scroll de página.
- Estados que hay que construir: «Hoy · Menú contextual (clic derecho)», «Hoy · Ventana de confirmación abierta».
- Usa las piezas comunes: «Barra de título de la ventana», «Elemento de navegación», «Elemento de navegación seleccionado», «Proyecto del árbol», «Pestaña», «Pestaña activa», «Botón principal», «Botón de barra», «Panel del agente», «Barra de estado», «Cabecera de grupo», «Fila de tarea», «Fila de tarea seleccionada», «Fila de tarea en curso», «Fila de tarea hecha», «Cabecera de grupo atrasadas», «Fila de tarea atrasada», «Cabecera de grupo del agente», «Fila de propuesta del agente», «Fila de evento», «Campo de texto con foco», «Elemento de menú», «Elemento de menú destructivo», «Ventana de confirmación del agente».
- Capturas: `screens/dir-c/desktop/base.png`, `screens/dir-c/desktop/sc-c-menu.png`, `screens/dir-c/desktop/sc-c-confirmar.png`.

### Ficha de proyecto

- Ruta: `/proyectos/pidefacil`
- Acceso: solo con sesión iniciada
- Para qué sirve: Todo lo de un proyecto en un sitio: tareas por estado, notas e ideas, y el chat del agente con el contexto del proyecto.
- Datos que necesita: Proyecto (nombre, color, estado), sus tareas con fecha y estado, notas e ideas
- Tamaños: Escritorio 1440×900. Ocupa exactamente la pantalla, sin scroll de página.
- Usa las piezas comunes: «Barra de título de la ventana», «Elemento de navegación», «Proyecto del árbol», «Pestaña», «Pestaña activa», «Botón secundario», «Botón principal», «Botón de barra», «Panel del agente», «Barra de estado», «Proyecto del árbol seleccionado», «Cabecera de grupo», «Fila de tarea», «Fila de tarea en curso», «Cabecera de grupo atrasadas», «Fila de tarea atrasada».
- Capturas: `screens/cg23-cal/desktop/base.png`.

### Ventanita de confirmación

- Ruta: `/confirmar`
- Acceso: solo con sesión iniciada
- Para qué sirve: Ventana pequeña donde se revisa, corrige y confirma lo que el agente ha convertido en tareas o eventos antes de guardarlo.
- Datos que necesita: Propuestas del agente: tipo, texto, proyecto, fecha y si están marcadas
- Tamaños: Ventanita 760×540. Ocupa exactamente la pantalla, sin scroll de página.
- Usa las piezas comunes: «Ventana de confirmación del agente».
- Capturas: `screens/ventanita/ventanita/base.png`.

## Ficheros del paquete

| Fichero | Contenido |
| --- | --- |
| `BUILD.md` | Esta guía: orden, mapa de vistas y reglas |
| `sitemap.json` | Mapa de vistas, rutas, enlaces y estados |
| `DESIGN.md` | Árbol de cada pantalla con su distribución |
| `design.document.json` | Documento completo (fuente de verdad) |
| `design-tokens.json` | Colores, medidas y fuentes |
| `layout.json` | Cajas calculadas por pantalla y tamaño |
| `components.md` | Componentes reutilizables y sus propiedades |
| `interaction-spec.md` | Variables, estados, interacciones y reglas |
| `acceptance.md` | Criterios de aceptación comprobables |
| `screens/` | Capturas de cada vista, tamaño y estado |
