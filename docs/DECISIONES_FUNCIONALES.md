# MyCar — decisiones funcionales

Actualizado: 12 de diciembre de 2026. Una decisión solo se marca confirmada si procede de una indicación explícita de Bernny o de una regla oficial del curso.

| Tema | Decisión o estado | Procedencia | Consecuencia técnica |
| --- | --- | --- | --- |
| Alcance del taller | Un taller; roles propietario, mecánico y administrador | Contexto maestro y conversación | Agenda, catálogo, personal y órdenes pertenecen a un solo taller; no diseñar sucursales |
| Marketplace de vehículos | Apartado adicional para publicar y buscar vehículos; comparte los temas claro/oscuro de MyCar | Bernny, solicitud explícita posterior al alcance inicial | Mantener separados los anuncios públicos y los datos privados del taller; no presentar Marketplace como una sucursal ni exponer datos personales del historial |
| Monedas | Colones costarricenses (CRC) por defecto y dólares estadounidenses (USD) como opción | Bernny, 2/12/2026 | Catálogo con precio por moneda; cada presupuesto usa una sola moneda y el formulario inicia en CRC |
| IVA | 13 % | Bernny, 30/11/2026 | Guardar tasa en cada partida de presupuesto y calcular subtotal, IVA y total en servidor |
| Conversión CRC/USD | Sin regla confirmada | No se indicó fuente ni tasa | No convertir automáticamente; registrar precios independientes por moneda |
| Aprobación | Solo el propietario aprueba o rechaza su presupuesto | Contexto y flujo local | Validación de titularidad en backend |
| Asignación | Se realiza tras aprobar el presupuesto | Contexto y flujo local | Transición atómica con autorización de administrador |
| Ejecución | Mecánico asignado registra checklist y observaciones; administrador autoriza cierre | Contexto y flujo local; validar con docente | Permisos en backend y registro de eventos |
| Reprogramación y cancelación antes de confirmar cita | El propietario solicita; el administrador confirma la cancelación o nueva fecha | Bernny, 2/12/2026 | Registrar solicitud, decisión y responsable; no cambiar automáticamente la cita confirmada por el taller |
| Presupuesto rechazado | El propietario puede proponer cambios; el administrador puede emitir una propuesta nueva con gastos y precios desglosados | Bernny, 2/12/2026 | Conservar versiones y comentarios; la versión rechazada no habilita orden y la nueva requiere decisión del propietario |
| Cambios descubiertos durante el trabajo | Avisar al propietario con desglose de piezas, precios y mano de obra; esperar aprobación antes de ejecutar el trabajo adicional | Bernny, 2/12/2026 | Conservar presupuesto aprobado e ingresar propuesta adicional versionada; no ejecutar la ampliación sin decisión del titular |
| Reserva de cita | La solicitud del propietario bloquea el horario por 24 horas; el administrador confirma la cita | Bernny, 2/12/2026 | Reserva provisional con vencimiento, control de conflicto e historial de decisión |
| Disponibilidad y duración | Un puesto simultáneo; duración tomada del catálogo del servicio | Bernny, 2/12/2026 | Rechazar solapamientos de reservas vigentes y citas confirmadas; servicios sin duración no son reservables |
| Vigencia de presupuesto | 15 días desde su envío | Bernny, 2/12/2026 | Guardar `valid_until`; decisión posterior exige nueva versión |
| Notificaciones | Internas y por correo | Bernny, 2/12/2026 | Registrar envíos, errores y deduplicación; correo requiere proveedor configurado |
| Privacidad y retención | Conservación de 12 meses desde el cierre del último servicio; consentimiento, rectificación y supresión mantienen su alcance | Bernny, 2/12/2026 y enunciado FWD | Diseñar vencimiento, aviso y supresión de datos; inicio confirmado por Bernny el 7/12/2026; definir excepciones y procedimiento antes de activar una purga |
| OBD-II | Extensión experimental, solo lectura | Contexto y conversación | Una simulación se etiqueta; lecturas reales requieren adaptador compatible |
| Referencia visual | La página actual; los mockups originales no se usarán | Bernny, 2/12/2026 | No bloquear la interfaz por archivos históricos |
| Cobertura preventiva por modelo | Empezar por modelos populares es una propuesta del video, sin lista aprobada | `VIDEO_JEFE_CURSO_2026-12-02.md` | Mostrar cobertura explícita y permitir datos manuales |
| Repuestos recomendados | Idea del video, sin proveedores ni compatibilidad aprobados | `VIDEO_JEFE_CURSO_2026-12-02.md` | Registrar fuentes; revisión humana antes de recomendar una compra |
| Reconocimiento de piezas por foto | Exploración futura por costo y dificultad | `VIDEO_JEFE_CURSO_2026-12-02.md` | No tratarlo como requisito P1 |
| Cobertura inicial de fichas preventivas | Toyota Corolla 2022 y Mitsubishi Mirage 2014; administrador valida las fuentes | Bernny, 2/12/2026 | Identificar por marca, modelo, año, mercado y versión; no asignar intervalos hasta verificar manuales aplicables |
| Registro por placa | Iniciar la ficha por placa y mostrar los datos del vehículo cuando una fuente disponible los devuelva | Bernny, 2/12/2026 | Buscar primero en los vehículos de la cuenta; registrar la categoría de placa. El endpoint protegido local aún usa sandbox con datos DEMO: no acredita consulta real para toda placa ni devuelve de forma verificada el historial registral |
| Datos personales del titular registral | No hay fuente ni permiso de uso verificados para publicar nombre del titular o dueños anteriores | Solicitud de Bernny y estado comprobado de la integración 3.1.1 al 12/12/2026 | No extraer datos de PlacaCR ni inventarlos. Solo mostrar datos personales si se valida un proveedor autorizado, finalidad, contrato y campos permitidos; por defecto la titularidad MyCar procede de la cuenta autenticada |

## Reglas de trabajo para el siguiente incremento

El esquema SQL usará `DECIMAL` para dinero y códigos `CRC`/`USD`, sin conversión implícita. Las partidas guardarán la tasa de IVA que se aplicó al emitir el presupuesto. Los totales se recalcularán en el servidor, no se aceptarán de la petición del cliente. La presencia de una tabla o un botón no acredita implementación del flujo completo.

Quedan por confirmar métricas y excepciones del plazo de retención, además de los manuales, mercados y versiones aplicables a cada ficha preventiva. La reserva sin confirmar vence a las 24 horas; al vencer debe dejar de bloquear el puesto. Las fichas preventivas no deben atribuir intervalos a un vehículo sin verificar su versión.

## Reconciliación del alcance al 12/12/2026

- MyCar conserva un solo taller para agenda, catálogo, mecánicos y órdenes. El Marketplace vehicular es un apartado adicional solicitado después: permite anuncios de vehículos y comparte el cambio de tema de la página. Esto no crea sucursales ni autoriza publicar datos privados del CRM o del historial del taller.
- La interfaz de registro por placa puede guardar y buscar datos del vehículo, y existe un endpoint protegido para consulta. El estado de fase 3.1.1 indica que las respuestas disponibles en local son de sandbox/DEMO; por tanto la función no se describe como una consulta registral real comparable a PlacaCR.
- No se completará la ficha con nombres del titular registral o propietarios anteriores a partir de scraping, una placa de ejemplo ni inferencias. La cuenta autenticada define el propietario dentro de MyCar; cualquier consulta futura de identidad registral requiere proveedor y permiso verificados, y controles de acceso y propósito.
- La cobertura preventiva para Corolla 2022 y Mirage 2014 sigue siendo una meta inicial, no una tabla de intervalos ya aprobada. Se debe verificar mercado, versión y manual aplicable a partir de datos reales del vehículo antes de publicar recomendaciones.
- La política de 12 meses se cuenta desde el cierre del último servicio, según Bernny. Las excepciones, métricas, avisos y procedimiento de supresión aún no están definidos; no activar borrado automático.

Estas precisiones actualizan la evidencia y resuelven inconsistencias documentales. No cambian por sí solas el estado de las fases ni habilitan datos registrales, envíos de correo o purgas en producción.

## Transiciones y casos límite

| Caso | Quién inicia | Quién decide | Resultado confirmado o pendiente |
| --- | --- | --- | --- |
| Solicitud de cita para un horario libre | Propietario | Administrador confirma | El único puesto queda bloqueado por la duración del catálogo durante 24 horas. |
| Solicitud de cita para un horario ocupado | Propietario | Administrador | Rechazar el solapamiento con una reserva vigente o cita confirmada; ofrecer otro horario. |
| Cancelación o reprogramación antes de confirmar | Propietario solicita | Administrador confirma | Registrar ambos eventos; liberar o cambiar la reserva solo tras la decisión administrativa. |
| Presupuesto rechazado con cambios propuestos | Propietario | Administrador redacta y envía nueva versión | La versión anterior queda trazable y no habilita asignación. La nueva vuelve a esperar decisión del propietario. |
| Defecto adicional durante el trabajo | Taller avisa | Propietario aprueba o rechaza el desglose | No cambiar el presupuesto original aprobado. Propuesta adicional con piezas, mano de obra y precios; no ejecutar la ampliación sin aprobación. |
| Presupuesto en CRC o USD | Administrador prepara | Propietario acepta o rechaza | Una moneda por presupuesto, precios independientes e IVA 13 % calculado en servidor; no convertir sin tasa aprobada. |

Ejemplo de conflicto: si ya hay una reserva activa para las 09:00, una segunda solicitud que ocupe el mismo puesto no debe aparecer como confirmada ni garantizar ese horario. Ejemplo de costo adicional: una inspección descubre otra pieza dañada; el administrador conserva el presupuesto aprobado y envía un desglose nuevo con la pieza y la mano de obra, sin inventar el precio antes de consultarlo.

## Confirmaciones del 7/12/2026

- Bernny confirmó: los 12 meses se cuentan desde el cierre del último servicio. No se deducen excepciones ni autorización de borrado automático de esta respuesta.
- Correo elegido: Outlook / Microsoft 365. Preparación mediante OAuth delegado y SMTP con TLS; cuenta corporativa del taller confirmada; falta autorizar al remitente y verificar entrega externa. Ver MICROSOFT_CORREO_2026-12-07.md.
