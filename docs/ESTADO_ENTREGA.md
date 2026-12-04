# MyCar estado de la primera interfaz

> Registro histórico del 27/11. Para el estado actual consultar [fases al 4/12](ESTADO_FASES_2026-12-04.md).

Fecha de revisión: 27 de noviembre de 2026.

## Estado actual en versión 0.3

La interfaz mantiene negro/dorado, el saludo Dumani y el panel de propietario sencillo. MyCar AI abre un chat con historial de sesión y consultas limitadas a carros. HandoffBeam se aplica al campo de escritura y Ruixen al fondo inferior del chat. El fondo de página utiliza el shader suministrado con tonos dorados y negros, movimiento lento y alternativa sin WebGL.

El footer conserva la estructura original Ruixen y la altura compacta. Las vetas marmoleadas se retiraron tras el rechazo del usuario. Para atender la observación sobre el desenfoque, la instancia de página utiliza más columnas y menos blur, sin añadir formas ni colores ajenos.

Se añadió un gateway Express para el chat, con configuración Gemini en entorno. La clave no está configurada: la interfaz funciona en demostración local. La conexión real a Gemini no se ha probado; los contratos REST se comprobaron con respuestas simuladas y documentación oficial. El resto del backend del taller, SQL, autenticación y los ocho agentes continúan pendientes.

La foto del Corolla 2022 está incluida y tiene créditos. El buscador consulta Wikimedia Commons y permite cualquier marca/modelo, con 42 marcas en sugerencias. Se verificó una búsqueda de Nissan Versa; la cobertura no es exhaustiva y los resultados son candidatos que el usuario debe revisar.

La compilación pasó y hay 17 pruebas aprobadas, incluyendo restricción temática, contrato de respuesta del proveedor, validación de API y flujo del taller. Se verificaron en navegador el envío de mensajes, el rechazo de un tema ajeno y la conservación del chat al cerrarse. La revisión de Impeccable y sus límites están en `REVISION_IMPECCABLE.md`.

## Actualización del tema en versión 0.2

Por solicitud posterior del usuario se implementó su tema global negro/dorado. La definición `:root` y `.dark` se conserva en `frontend/src/theme.css`, con `.dark` activo por defecto en HTML. El color principal efectivo es `#e3af35`, el fondo `#09090b` y el radio 6 px. Las pantallas de todos los roles y las de acceso comparten los tokens; se incluyen formularios, notificaciones, modales, tablas, gráficos, asistencia y OBD-II. Los colores anteriores de los estilos se sustituyeron por variables. El registro azul/cian de los documentos de continuidad se mantiene como contexto histórico.

Se comprobó en navegador la aplicación de los tokens en el panel de propietario, el formulario de citas y su diálogo, la administración, el panel mecánico, el centro de IA y el acceso. Los valores computados confirmaron botón `rgb(227, 175, 53)`, texto `rgb(9, 9, 11)`, fondo de diálogo `rgb(23, 23, 27)`, borde de entrada `rgba(255, 255, 255, 0.14)`, radio `6px` y tipografía del sistema. La compilación pasó después de corregir un error transitorio al retirar la importación de fuentes. Esta modificación no añade funcionalidades de backend.

## Alcance verificado

| Área | Estado |
| --- | --- |
| React, Vite y TypeScript | Interfaz creada y compilación inicial correcta |
| Diseño | Interpretación de las decisiones dark navy glass azul/cian; propietario simple y vistas técnicas por rol |
| Flujo local | Presupuesto, aprobación, asignación, checklist, cierre e historial comprobados en navegador |
| Dominio | 10 pruebas automatizadas aprobadas |
| Persistencia | Almacenamiento local del navegador; no SQL |
| Formularios de acceso | Vistas sin autenticación ni envío de correos |
| IA | Ocho agentes descritos; respuestas locales de ejemplo, sin proveedor |
| n8n | Tres workflows identificados, pendientes de creación y conexión |
| VIN | Campo manual opcional con formato de 17 caracteres; API NHTSA pendiente |
| OBD-II | Simulación explícita, sin lecturas reales |
| Despliegue | Entrega local; sin URL pública de producción |

## Trazabilidad inicial

- RF-04 y RF-05: formularios de vehículos y kilometraje en la demostración.
- RF-07 a RF-15: recorrido de servicio en el navegador y pruebas de transiciones locales.
- RF-16: paneles y navegación por los tres roles.
- RF-01 a RF-03, RF-06, RF-09 administrativo persistente, RF-17 a RF-23: pantallas, propuestas o simulaciones; las integraciones y la seguridad reales continúan pendientes.
- RNF-01 a RNF-03 y RNF-09: no satisfechos con una interfaz local. Requieren backend, SQL, autenticación y operación pública verificable.
- RNF-04 y RNF-05: CSS responsive, etiquetas de formularios, foco visible, diálogo nativo y reducción de movimiento. No se ha realizado una auditoría integral de accesibilidad.

## Evidencia del recorrido de navegador

Se utilizó la orden de ejemplo MC-1003, inicialmente confirmada. El administrador agregó una partida y envió el presupuesto; el propietario lo aprobó; el administrador lo asignó al mecánico de ejemplo; el mecánico inició el servicio, completó las tres comprobaciones y las observaciones; el administrador cerró la orden. El propietario encontró la orden como Finalizada en el historial.

Se revisaron los breakpoints de escritorio de 1440 px y móvil de 390 px mediante el navegador. La captura de escritorio de la herramienta presentó recorte y un fallo de captura de página completa; no se afirma una inspección visual completa de escritorio a partir de esa captura. El DOM fue verificable. Se detectó un desbordamiento provocado por el texto accesible de una cabecera de tabla y se corrigió su contenedor; se debe conservar la tabla con desplazamiento horizontal interno en móvil.

Después de corregirlo, se comprobó una anchura de documento de 390 px para un viewport de 390 px. La tabla conservó 561 px de contenido dentro de un contenedor desplazable de 358 px, sin ensanchar la página. Una nueva solicitud creada desde el formulario móvil apareció con estado «Por confirmar». No hubo errores de consola en la revisión. Los cambios de QA se reiniciaron para dejar disponibles los ejemplos iniciales.

La versión portable se generó integrando el compilado en un único HTML. La política de seguridad del navegador de revisión bloqueó la navegación con protocolo `file:`; por ello no se verificó su apertura directa mediante doble clic. La aplicación equivalente sí se comprobó por HTTP local. No se intentó eludir esa restricción.

## Pendientes de contexto

El video anunciado por el usuario, las guías FWD DOCX, los mockups PNG y los componentes TSX originales no se recibieron en esta entrega. No se incluyen ni se declara fidelidad exacta a esos materiales. Los dos documentos de continuidad y el levantamiento de requisitos sí se incluyen en `docs/`.

## Siguiente implementación

Conectar la interfaz al backend Express y una base SQL, comenzando por identidad, autorización por titularidad y el ciclo de servicio. Implementar después NHTSA, los ocho agentes y los tres workflows. Las pantallas de demostración de acceso y el selector de rol deben reemplazarse por sesiones reales antes de utilizar datos personales.
