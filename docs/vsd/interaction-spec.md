# Interacción y estados

## Variables de ejemplo

_Ninguna._

## Escenarios

- **Hoy · Menú contextual (clic derecho)** (`sc-c-menu`), pantalla Dirección C — Estación de trabajo: valores por defecto; Menú contextual (capa) visible.
- **Hoy · Ventana de confirmación abierta** (`sc-c-confirmar`), pantalla Dirección C — Estación de trabajo: valores por defecto; Ventana de confirmación (velo) visible.

## Interacciones

- Al pulsar «Propuesta del agente»: mostrar «Ventana de confirmación (velo)».
- Al pulsar «Ventana de confirmación (velo)»: ocultar «Ventana de confirmación (velo)».
- Al pulsar «Tarea seleccionada»: mostrar «Menú contextual (capa)».
- Al pulsar «Menú contextual (capa)»: ocultar «Menú contextual (capa)».

Un elemento deshabilitado no ejecuta sus interacciones.

## Reglas de estado

_Ninguna._

## Estilos de hover, selección y deshabilitado

- «Celda de día»: {"hover":{"fill":{"tokenId":"t-cabecera"}}}
- «Revisar propuestas»: {"hover":{"fill":"#c9e5e1"}}
- «Decidir después»: {"hover":{"fill":{"tokenId":"t-hover"}}}
- «Guardar las marcadas»: {"hover":{"fill":{"tokenId":"t-acento-hover"}}}
- «Botón principal»: {"hover":{"fill":{"tokenId":"t-acento-hover"}},"disabled":{"fill":"#d3d9df"}}
- «Botón secundario»: {"hover":{"fill":{"tokenId":"t-hover"}},"disabled":{"fill":"#eef1f5"}}
- «Botón de barra»: {"hover":{"fill":{"tokenId":"t-hover"}}}
- «Casilla sin marcar»: {"hover":{"borderColor":{"tokenId":"t-acento"}}}
- «Campo de texto»: {"hover":{"borderColor":"#8a929c"},"disabled":{"fill":{"tokenId":"t-cabecera"}}}
- «Fila de propuesta del agente»: {"hover":{"fill":{"tokenId":"t-hover"}}}
- «Fila de tarea en curso»: {"hover":{"fill":{"tokenId":"t-hover"}}}
- «Fila de tarea hecha»: {"hover":{"fill":{"tokenId":"t-hover"}}}
- «Fila de tarea»: {"hover":{"fill":{"tokenId":"t-hover"}}}
- «Fila de tarea atrasada»: {"hover":{"fill":{"tokenId":"t-hover"}}}
- «Fila de evento»: {"hover":{"fill":{"tokenId":"t-hover"}}}
- «Cabecera de grupo del agente»: {"hover":{"fill":{"tokenId":"t-hover"}}}
- «Cabecera de grupo»: {"hover":{"fill":{"tokenId":"t-hover"}}}
- «Cabecera de grupo atrasadas»: {"hover":{"fill":{"tokenId":"t-hover"}}}
- «Elemento de menú»: {"hover":{"fill":{"tokenId":"t-hover"}}}
- «Elemento de menú destructivo»: {"hover":{"fill":{"tokenId":"t-hover"}}}
- «Elemento de navegación»: {"hover":{"fill":{"tokenId":"t-hover"}}}
- «Proyecto del árbol»: {"hover":{"fill":{"tokenId":"t-hover"}}}
- «Pestaña»: {"hover":{"fill":"#d3dbe5"}}
- «Apuntar»: {"hover":{"fill":{"tokenId":"t-hover"}}}
- «Búsqueda»: {"hover":{"borderColor":"#8a929c"}}
- «Minimizar»: {"hover":{"fill":{"tokenId":"t-hover"}}}
- «Maximizar»: {"hover":{"fill":{"tokenId":"t-hover"}}}
- «Cerrar»: {"hover":{"fill":"#c42b1c"}}
- «Atajo»: {"disabled":{"textColor":"#6b7380"}}
- «Etiqueta»: {"disabled":{"textColor":"#6b7380"}}
- «Etiqueta»: {"disabled":{"textColor":"#7b828a"}}
- «Texto»: {"disabled":{"textColor":"#7b828a"}}
- «Revisar y guardar»: {"hover":{"fill":"#c9e5e1"}}
