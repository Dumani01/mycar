# Agenda y sesiones de MyCar

Incremento local de las fases 2.2 y 2.3, verificado el **5 de diciembre de 2026, Costa Rica**. Las marcas ISO de evidencia están en UTC y pueden mostrar 6/12. Ambas fases siguen abiertas: recuperación por correo, suplementos de trabajo adicional y recorrido visual completo del taller siguen pendientes.

## Cambios de cita

En Mi taller → Citas y solicitudes, el propietario solicita cancelar o reprogramar su cita e indica el motivo. El administrador revisa la petición en Solicitudes y agenda y la aprueba o rechaza. El horario original permanece hasta la aprobación. La fecha propuesta no reserva otro espacio mientras espera decisión; al aprobar se vuelve a comprobar la capacidad del único puesto.

- Una petición pendiente por solicitud; repetir la misma operación no duplica registros.
- Rechazar conserva el horario; aprobar cancelación libera el espacio. Reprogramar crea la siguiente versión de cita, sin destruir las anteriores.
- Una reserva propuesta vuelve a disponer de 24 h desde el cambio aprobado. Una cita confirmada conserva su confirmación y no se le impone vencimiento de reserva.
- Se rechazan citas pasadas, reservas vencidas, versiones sustituidas y horarios ocupados. El rechazo administrativo sigue disponible para resolver una petición que ya no admite aprobación.
- Presupuesto enviado/aprobado u orden de trabajo bloquean esta modificación de agenda. Los trabajos ya acordados requieren otro flujo; esta función no cambia el presupuesto.
- Cada propietario accede solo a lo suyo; el mecánico no decide cambios. Motivos y comentarios se muestran como texto escapado, con límites de longitud.
- Si fallan presupuestos o la recarga de agenda, se informa y se permite reintentar. Las acciones dependientes quedan bloqueadas hasta obtener los datos vigentes.

Endpoints: `GET/POST /api/requests/:id/changes` y `POST /api/request-changes/:id/decision`. La decisión transaccional bloquea la solicitud y usa el mismo bloqueo de capacidad que las reservas y confirmaciones. El índice único de pendiente protege también contra solicitudes concurrentes. Los eventos se registran en UTC. No se ha añadido envío de correo.

## Sesiones y límites de acceso

Cada login crea una fila `auth_sessions` y un JWT con `jti`. El servidor exige firma, emisor, audiencia, huella de credencial, cuenta activa y sesión SQL vigente. Una cookie copiada antes del logout ya no permite entrar después. Salir revoca solo esa sesión; cambiar contraseña revoca todas y consume tokens de recuperación previos. Logout es idempotente y exige la cabecera de protección para escrituras por cookie.

Límites por proceso: login 60 intentos por IP/minuto y 10 por IP/correo normalizado cada 15 minutos; registro 10 por IP/hora. Tanto éxitos como errores consumen cuota. Respuestas genéricas `429` con `Retry-After`, máximo de 10.000 claves en memoria y vencimiento de cuotas. Estos límites no se comparten entre instancias: antes de desplegar varias se necesita un limitador común y configuración verificada del proxy. La limpieza/retención de filas de sesión queda dentro del trabajo de retención pendiente.

Los tokens previos a 008 no tienen `jti` y requieren iniciar sesión nuevamente. La migración no cambia contraseñas. El usuario SQL de la aplicación conserva únicamente permisos de datos; las tablas se crearon con la conexión administrativa de Workbench.

## Verificación y evidencia

- `npm test`: **43/43 PASS**; `npm run build`: PASS. Incluye tres pruebas temporales deterministas: si inicio, destino o reserva vencen esperando el bloqueo o las consultas, se revierte sin modificar la cita.
- `npm run verify:schema`: **29 tablas, 215 campos, 46 relaciones, 35 CHECK**, índices y unicidad comprobados; solo lectura.
- `npm run verify:recovery`: `recovery1796517892389` PASS. Instalación limpia 001–008, cinco recorridos API/MySQL, respaldo/restauración y todas las filas comparadas; arranque de la API restaurada y garaje correctos. [Informe](../database/evidence/recovery-agenda-sessions-2026-12-05.json).
- `appointment_changes_real_mysql.mjs`: titularidad, permisos, historia/versiones, destino no reservado, conflicto, liberación, caducidad, presupuesto posterior, base sustituida, UTC, idempotencia y concurrencia de dos decisiones sobre un puesto.
- `auth_sessions_real_mysql.mjs`: cookie/bearer revocados tras logout, otra sesión conservada, revocación de todas al cambiar contraseña, sesión SQL vencida y JWT sin jti rechazados, CSRF y recuperación de cuotas con reloj inyectado.
- `npm run verify:agenda-ui`: `agenda1796517974668` PASS; solicitud, rechazo, aprobación, cancelación, recarga y captura de ocho combinaciones propietario/administrador, 390/1440 px, claro/oscuro. Fallos controlados de presupuestos y agenda comprueban bloqueo, rechazo permitido y reintento; confirmación vencida deshabilitada. [Resultado y capturas](evidence/agenda-2026-12-05/).

Las pruebas crean datos QA identificables y no operan sobre citas de clientes. Los ensayos MySQL de concurrencia y sesiones se ejecutaron en una instancia aislada; el recorrido UI usa la base de desarrollo local. Chrome headless no sustituye un teléfono físico ni acredita accesibilidad WCAG integral. Revisión de interfaz con Impeccable y dos revisores independientes sobre los cambios de este incremento.

Código: seguridad `b6971f4`, agenda `f3b55b0`. Seguimiento: [2.2.1 Sesiones](https://trello.com/c/GepgORzR) y [2.3.1 Agenda](https://trello.com/c/NcEiNBIp); las tarjetas padre conservan los criterios pendientes sin marcar.
