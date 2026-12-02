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
| Cambios descubiertos durante el trabajo | Avisar al propietario al detectarlos, con desglose de gastos, precios y mano de obra. Pueden surgir defectos que no se conocían antes de empezar. | Bernny, 2/12/2026 | Conservar el presupuesto aprobado; emitir una propuesta adicional versionada y pedir decisión antes de ejecutar el trabajo adicional. Esta última condición es una regla conservadora de implementación, pendiente de confirmación explícita. |
| Reserva de cita | La solicitud del propietario bloquea el horario. El administrador confirma la cita. | Bernny, 2/12/2026 | Crear una reserva provisional y evitar doble ocupación; definir caducidad, duración y capacidad antes de activar agenda productiva. |
| Disponibilidad y duración | Duración y capacidad del taller pendientes | Catálogo local contiene duraciones ilustrativas | No prometer calendario libre de conflictos hasta definir capacidad |
| Notificaciones | Internas y por correo | Bernny, 2/12/2026 | Registrar envíos, errores y deduplicación; correo requiere proveedor configurado |
| Privacidad y retención | Política de retención por definir; el curso exige consentimiento, rectificación y supresión | Bernny, 2/12/2026 y enunciado FWD | Separar solicitudes de baja del borrado; no automatizar eliminación antes de acordar plazos y excepciones |
| OBD-II | Extensión experimental, solo lectura | Contexto y conversación | Una simulación se etiqueta; lecturas reales requieren adaptador compatible |
| Referencia visual | La página actual; los mockups originales no se usarán | Bernny, 2/12/2026 | No bloquear la interfaz por archivos históricos |
| Cobertura preventiva por modelo | Empezar por modelos populares es una propuesta del video, sin lista aprobada | `VIDEO_JEFE_CURSO_2026-12-02.md` | Mostrar cobertura explícita y permitir datos manuales |
| Repuestos recomendados | Idea del video, sin proveedores ni compatibilidad aprobados | `VIDEO_JEFE_CURSO_2026-12-02.md` | Registrar fuentes; revisión humana antes de recomendar una compra |
| Reconocimiento de piezas por foto | Exploración futura por costo y dificultad | `VIDEO_JEFE_CURSO_2026-12-02.md` | No tratarlo como requisito P1 |
| Cobertura inicial de fichas preventivas | Toyota Corolla 2022 y Mitsubishi Mirage 2014 | Bernny, 2/12/2026 | Identificar ambos modelos por marca, modelo y año; no asignar intervalos hasta verificar manuales y mercado de la versión |

## Reglas de trabajo para el siguiente incremento

El esquema SQL usará `DECIMAL` para dinero y códigos `CRC`/`USD`, sin conversión implícita. Las partidas guardarán la tasa de IVA que se aplicó al emitir el presupuesto. Los totales se recalcularán en el servidor, no se aceptarán de la petición del cliente. La presencia de una tabla o un botón no acredita implementación del flujo completo.

Quedan por confirmar vigencia del presupuesto, moneda por defecto, duración/capacidad y vencimiento de la reserva provisional, retención y métricas. La cita solicitada bloquea un horario según Bernny, pero la implementación productiva necesita definir cómo se libera una reserva sin confirmar. La regla de autorización de trabajos adicionales requiere confirmación explícita. Estas incógnitas no bloquean un modelo relacional con versiones y trazabilidad; sí impiden cerrar la lógica de producción de esos casos.

## Transiciones y casos límite

| Caso | Quién inicia | Quién decide | Resultado confirmado o pendiente |
| --- | --- | --- | --- |
| Solicitud de cita para un horario libre | Propietario | Administrador confirma | El horario queda bloqueado desde la solicitud. Falta definir duración, capacidad y vencimiento de la reserva. |
| Solicitud de cita para un horario ocupado | Propietario | Administrador | Debe rechazarse el conflicto antes de prometer el horario. La alternativa exacta requiere regla de disponibilidad. |
| Cancelación o reprogramación antes de confirmar | Propietario solicita | Administrador confirma | Registrar ambos eventos; liberar o cambiar la reserva solo tras la decisión administrativa. |
| Presupuesto rechazado con cambios propuestos | Propietario | Administrador redacta y envía nueva versión | La versión anterior queda trazable y no habilita asignación. La nueva vuelve a esperar decisión del propietario. |
| Defecto adicional durante el trabajo | Taller avisa | Propietario recibe desglose y decide según regla pendiente | No cambiar el presupuesto original aprobado. Propuesta adicional con piezas, mano de obra y precios; falta confirmar si exige aceptación explícita antes de ejecutar. |
| Presupuesto en CRC o USD | Administrador prepara | Propietario acepta o rechaza | Una moneda por presupuesto, precios independientes e IVA 13 % calculado en servidor; no convertir sin tasa aprobada. |

Ejemplo de conflicto: si ya hay una reserva activa para las 09:00, una segunda solicitud que ocupe el mismo puesto no debe aparecer como confirmada ni garantizar ese horario. Ejemplo de costo adicional: una inspección descubre otra pieza dañada; el administrador conserva el presupuesto aprobado y envía un desglose nuevo con la pieza y la mano de obra, sin inventar el precio antes de consultarlo.
