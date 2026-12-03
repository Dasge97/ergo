# Frases de prueba del agente

Modelo: haiku. Fecha: 2026-12-02. Resultado: 10 de 10 bien.
Cada frase va en la misma conversación, como en el chat. Las propuestas se descartan después de comprobarlas.

| Frase | Propuestas | Respuesta del agente | Tiempo | Resultado |
|---|---|---|---|---|
| pidefacil: revisar pagos, llamar a Juan el viernes | tarea: Revisar pagos (pidefacil)<br>tarea: Llamar a Juan (pidefacil) 2026-12-04 | Propuesto en pidefacil: revisar pagos (sin fecha) y llamar a Juan el viernes 4 de diciembre. Falta que lo confirmes. | 4.1 s | ✓ |
| reunión: jueves a las 10 con Marta | evento: Reunión con Marta 2026-12-03 10:00 | Propuesto un evento: reunión con Marta el jueves 3 de diciembre a las 10:00. Falta que lo confirmes. | 2.2 s | ✓ |
| idea: modo oscuro automático para el organizador | idea: Modo oscuro automático (organizador) | Propuesta una idea en el proyecto organizador: modo oscuro automático. Falta que la confirmes. | 1.9 s | ✓ |
| idea: proyecto nuevo app de recetas | proyecto: App de recetas | Propuesto un proyecto nuevo: App de recetas. Falta que lo confirmes. | 2.3 s | ✓ |
| nota: la clave del wifi está debajo del router | nota: La clave del wifi está debajo del router | Propuesta una nota suelta: la clave del wifi está debajo del router. Falta que la confirmes. | 2.0 s | ✓ |
| pf: subir precios mañana | tarea: Subir precios (pidefacil) 2026-12-03 | Propuesta una tarea en pidefacil: subir precios para mañana, jueves 3 de diciembre. Falta que la confirmes. | 2.1 s | ✓ |
| ¿qué tengo esta semana? | — | Esta semana (hasta el domingo 6): **Tareas** - Preparar el despliegue (organizador), en curso, vence hoy - Revisar pagos de noviembre (pidefacil), vence hoy - P | 3.9 s | ✓ |
| comprar: leche, huevos y pan | crear_tipo: compra<br>compra: Leche<br>compra: Huevos<br>compra: Pan | Propuesto un tipo nuevo "compra" y tres compras: leche, huevos y pan. Faltan tu confirmación del tipo y de los apuntes. | 4.4 s | ✓ |
| casa: pagar la comunidad el día 5 y llamar al fontanero | tarea: Pagar la comunidad (casa) 2026-12-05<br>tarea: Llamar al fontanero (casa) | Propuestas en casa: pagar la comunidad el sábado 5 de diciembre y llamar al fontanero, sin fecha. Falta que las confirmes. | 2.3 s | ✓ |
| marca como hecha la tarea de revisar pagos de noviembre | cambiar: Revisar pagos de noviembre | Propuesto marcar como hecha la tarea "Revisar pagos de noviembre". Falta que lo confirmes. | 2.0 s | ✓ |
