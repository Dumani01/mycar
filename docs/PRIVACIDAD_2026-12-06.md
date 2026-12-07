# Solicitudes de privacidad persistentes

6 de diciembre de 2026, Costa Rica. Incremento de la fase 2.4, que **permanece parcial** por consentimiento, conservación e indicadores globales pendientes.

## Flujo disponible

En una cuenta autenticada, Mi cuenta incluye Solicitudes de privacidad: acceso a datos, rectificación y solicitud de baja. La descripción y referencia se guardan en MySQL; el usuario ve sus propias solicitudes después de recargar. El administrador tiene una bandeja con filtros, revisión y respuesta. El mecánico solo puede consultar y crear solicitudes propias; no puede gestionar las ajenas. Otro administrador debe revisar la solicitud de un administrador.

El flujo es recibida → en revisión → resuelta/rechazada. No se permite saltar la revisión ni sobrescribir un resultado final. Se registra actor, fecha UTC, respuesta final y eventos de auditoría. Los textos se conservan como texto literal con consultas parametrizadas y React escapando su representación; no se interpretan como HTML, SQL ni instrucciones de agentes.

Hay una clave de reintento única por usuario; dos envíos simultáneos crean una sola solicitud y un solo evento. Reutilizarla con otros datos se rechaza. Solo se admite una pendiente de cada tipo y hasta tres solicitudes por cuenta/24 horas. Los límites se consultan en SQL bajo bloqueo del usuario. La revisión repetida con los mismos datos no duplica eventos. Se requiere la sesión SQL vigente y la protección de escritura del resto de la API.

Si falla el envío, el formulario conserva el detalle. Si falla la consulta, la lista no se presenta como vacía ni permite acciones sobre datos antiguos; ofrece reintento. Los contadores administrativos agrupan solicitudes persistidas por estado, de todas las fechas. No son ingresos ni indicadores completos del taller.

**Resolver una solicitud registra una respuesta humana; no modifica un perfil ni elimina una cuenta, un vehículo o su historial.** No hay exportación automática de información ni purga por antigüedad. Las solicitudes locales anteriores permanecen en el navegador y no se transfieren sin intervención del usuario.

## Base habitual y restauración

La migración `010_privacy_requests.sql` añade `client_key`, `request_note` y `updated_at`, una clave única y un CHECK a la tabla existente. Fue instalada primero en MySQL aislado, probada con la API y restaurada. Después se aplicó desde Workbench a `mycar`; la cuenta limitada de la app conserva sus permisos DML sin recibir ALTER.

Configuración local ignorada por Git: `MYCAR_PRIVACY_ENABLED=true`, activada después de comprobar 010. La API fue reiniciada. En otra instalación se debe aplicar una sola vez después de 009 y luego habilitar la variable; si falta configuración o esquema, las rutas informan indisponibilidad.

`npm run verify:schema` PASS en la base habitual: **31 tablas, 243 campos, 53 relaciones y 45 CHECK**. [Restauración 001–010](../database/evidence/recovery-privacy-2026-12-06.json): **recovery1796610706222 PASS**, todas las tablas y cantidades de filas comparadas, API restaurada con login y garaje. También se ejecutaron los flujos anteriores de taller, CRM, reportes, agenda, sesiones y recuperación de contraseña.

## Pruebas

- `npm test`: **51/51 PASS**. `npm run build`: PASS, con aviso de tamaño del bundle pendiente de optimización.
- API/MySQL: **privacy1796610751102 PASS** en la instancia aislada. Aislamiento por propietario, rechazo de gestión por mecánico, creación concurrente, cuotas, saltos de estado, revisión repetida y tres eventos de auditoría. Contadores coinciden con consultas SQL.
- `npm run verify:privacy-ui`: **privacyui1796611476169 PASS** en la base habitual. Cuatro recorridos propietario/administrador, 390/1440 px y claro/oscuro. Registro, recarga, revisión, respuesta visible al titular, reintentos y bloqueo tras fallo de consulta. Un script citado se muestra literalmente y no se ejecuta.
- [Resultado y ocho capturas](evidence/privacy-2026-12-06/result.json), solo cuentas QA nuevas. Sin desbordamientos ni errores de JavaScript. Inspección visual e Impeccable estático sin hallazgos; no acredita teléfono físico ni accesibilidad integral.

## Pendiente antes de cerrar 2.4

- Texto y versiones de políticas, aceptación y revocación de consentimientos.
- Excepciones y procedimiento de retención, incluida la revisión de obligaciones aplicables. Actualización del 7/12: Bernny confirmó que los 12 meses comienzan al cerrar el último servicio. La purga continúa desactivada.
- Procedimiento real para aplicar rectificaciones, entregar datos o ejecutar una baja después de revisión, sin borrar obligaciones o historial por registrar un estado.
- Auditoría transversal e indicadores del taller sobre datos persistentes; los contadores de este incremento cubren solo privacidad.

La recuperación de acceso de 2.2 conserva por separado su pendiente de SMTP externo. RAG, n8n y despliegue mantienen sus fases.
