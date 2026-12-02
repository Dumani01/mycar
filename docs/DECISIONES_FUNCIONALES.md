# MyCar — decisiones funcionales

Actualizado: 2 de diciembre de 2026. Una decisión solo se marca confirmada si procede de una indicación explícita de Bernny o de una regla oficial del curso.

| Tema | Decisión o estado | Procedencia | Consecuencia técnica |
| --- | --- | --- | --- |
| Alcance | Un solo taller; roles propietario, mecánico y administrador | Contexto maestro y conversación | No diseñar marketplace ni sucursales |
| Monedas | Colones costarricenses (CRC) y dólares estadounidenses (USD) | Bernny, 30/11/2026 | Catálogo con precio por moneda; cada presupuesto usa una sola moneda |
| IVA | 13 % | Bernny, 30/11/2026 | Guardar tasa en cada partida de presupuesto y calcular subtotal, IVA y total en servidor |
| Conversión CRC/USD | Sin regla confirmada | No se indicó fuente ni tasa | No convertir automáticamente; registrar precios independientes por moneda |
| Aprobación | Solo el propietario aprueba o rechaza su presupuesto | Contexto y flujo local | Validación de titularidad en backend |
| Asignación | Se realiza tras aprobar el presupuesto | Contexto y flujo local | Transición atómica con autorización de administrador |
| Ejecución | Mecánico asignado registra checklist y observaciones; administrador autoriza cierre | Contexto y flujo local; validar con docente | Permisos en backend y registro de eventos |
| Reprogramación y cancelación antes de confirmar cita | El propietario solicita; el administrador confirma la cancelación o nueva fecha | Bernny, 2/12/2026 | Registrar solicitud, decisión y responsable; no cambiar automáticamente la cita confirmada por el taller |
| Presupuesto rechazado | El propietario puede proponer cambios; el administrador puede emitir una propuesta nueva con gastos y precios desglosados | Bernny, 2/12/2026 | Conservar versiones y comentarios; la versión rechazada no habilita orden y la nueva requiere decisión del propietario |
| Cambios después de aprobar presupuesto | Por cerrar | Sin decisión explícita | No modificar una versión aprobada hasta fijar regla |
| Disponibilidad y duración | Por cerrar | Catálogo local contiene duraciones ilustrativas | No prometer calendario libre de conflictos hasta definir capacidad |
| Notificaciones | Internas en primera versión | Contexto maestro | n8n debe registrar intentos y evitar duplicados; otros canales opcionales |
| Privacidad y retención | Por cerrar | Enunciado FWD exige consentimiento, rectificación y supresión | Separar solicitudes de baja del borrado; definir excepciones antes de procesar |
| OBD-II | Extensión experimental, solo lectura | Contexto y conversación | Una simulación se etiqueta; lecturas reales requieren adaptador compatible |
| Referencia visual | La página actual; los mockups originales no se usarán | Bernny, 2/12/2026 | No bloquear la interfaz por archivos históricos |
| Cobertura preventiva por modelo | Empezar por modelos populares es una propuesta del video, sin lista aprobada | `VIDEO_JEFE_CURSO_2026-12-02.md` | Mostrar cobertura explícita y permitir datos manuales |
| Repuestos recomendados | Idea del video, sin proveedores ni compatibilidad aprobados | `VIDEO_JEFE_CURSO_2026-12-02.md` | Registrar fuentes; revisión humana antes de recomendar una compra |
| Reconocimiento de piezas por foto | Exploración futura por costo y dificultad | `VIDEO_JEFE_CURSO_2026-12-02.md` | No tratarlo como requisito P1 |
| Cobertura inicial de fichas preventivas | Toyota Corolla 2022 y Mitsubishi Mirage 2014 | Bernny, 2/12/2026 | Identificar ambos modelos por marca, modelo y año; no asignar intervalos hasta verificar manuales y mercado de la versión |

## Reglas de trabajo para el siguiente incremento

El esquema SQL usará `DECIMAL` para dinero y códigos `CRC`/`USD`, sin conversión implícita. Las partidas guardarán la tasa de IVA que se aplicó al emitir el presupuesto. Los totales se recalcularán en el servidor, no se aceptarán de la petición del cliente. La presencia de una tabla o un botón no acredita implementación del flujo completo.

Quedan por confirmar duración/agenda, reprogramación, moneda por defecto, cambios tras rechazo, vigencia del presupuesto, retención y métricas. Estas decisiones no bloquean la creación de un modelo relacional que admita versiones y trazabilidad; sí bloquean cerrar la lógica de producción de esos casos.
