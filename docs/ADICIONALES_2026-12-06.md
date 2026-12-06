# Trabajos adicionales: contrato de dominio

6 de diciembre de 2026. Subfase 2.3.2 en curso. Reglas puras, migración 009 y API implementadas y verificadas en MySQL aislado. **La migración no está aplicada a la base habitual ni hay controles visibles conectados**. El presupuesto original no cambia. El módulo se mantiene desactivado por defecto; no se considera terminado el flujo de adicionales en la página.

## Reglas implementadas

El administrador emite una propuesta separada en una orden asignada o en ejecución. Conserva la moneda del acuerdo original y explica el defecto encontrado. Entre una y treinta partidas, con categorías servicio, repuesto y mano de obra, cantidades enteras y precio decimal verificado por el servidor. Se reutiliza el cálculo exacto en céntimos e IVA 13 % del presupuesto. Vigencia de quince días. No hay conversión de moneda ni precios enviados por el propietario.

Solo el propietario titular aprueba o rechaza. La aprobación vencida se rechaza; el rechazo puede resolver una propuesta vencida. La misma decisión es idempotente y no puede invertirse. Los comentarios se conservan. Una nueva propuesta después del rechazo deberá ser otro registro; el adaptador no debe sobrescribir la anterior.

Solo el mecánico asignado puede documentar la realización, con observaciones y orden en ejecución. Requiere aprobación previa. El cierre debe bloquearse mientras haya propuestas pendientes o trabajos aprobados sin completar. Se permiten adicionales rechazados, completados o sustituidos con trazabilidad.

## Secuencia de integración y validación

1. Migración independiente para propuestas y partidas históricas, llaves foráneas, claves de reintento, restricciones de estado y actor/fechas UTC. No ejecutar DDL sobre la base actual hasta revisar la migración.
2. Endpoints autenticados de listado, emisión, decisión y realización. Cargar identidad/roles y relación de orden desde SQL. Obtener precios del catálogo en servidor; nunca pasar precios del cuerpo HTTP directamente a la política.
3. Bloquear la orden en una transacción antes de cada transición y usar el mismo bloqueo al pasar a listo/cerrar. Revalidar vencimiento inmediatamente antes de escribir. Un índice único debe evitar duplicados concurrentes. Persistir decisión, partidas y auditoría atómicamente.
4. UI para propietario, mecánico y administrador, conservando negro/dorado y ambos temas. Mostrar presupuesto original y adicional por separado; errores con reintento y recarga sin afirmar éxito anticipadamente.
5. API/MySQL aislado: acceso cruzado, decisiones y cierres concurrentes, precios alterados, caducidad e idempotencia; después UI real por rol y respaldo/restauración. Solo entonces marcar el flujo completo terminado.

Las funciones puras no sustituyen autenticación, autorización HTTP, bloqueo SQL o auditoría persistente. El adaptador descrito debajo construye sus entradas desde datos del servidor. Se devuelven copias sin mutar el acuerdo ni el catálogo originales. Los pasos 1–3 de esta secuencia están implementados y probados en QA; la aplicación a la base habitual, el paso 4 y parte del 5 siguen pendientes.

## Adaptador SQL/API implementado

`backend/supplements.mjs` carga la orden, identidad del titular y mecánico desde SQL bajo bloqueo transaccional. Precios y moneda proceden del catálogo y presupuesto original; ignora precios enviados por el cliente. Guarda partidas históricas y auditoría UTC. El mismo bloqueo de orden serializa emisión, decisión, realización, paso a listo y cierre.

- `GET/POST /api/work-orders/:id/supplements`: consulta autorizada y emisión administrativa; clave UUID de reintento obligatoria.
- `POST /api/work-orders/:id/supplements/:supplementId/decision`: aprobación/rechazo del titular.
- `POST /api/work-orders/:id/supplements/:supplementId/complete`: realización por mecánico asignado, después de aprobación.

Migración 009: dos tablas con 25 campos, siete relaciones y nueve CHECK nuevos. Contrato ampliado QA: 31 tablas, 240 campos, 53 relaciones y 44 CHECK. La base habitual conserva el contrato 001–008: 29/215/46/35.

Activación pendiente: aplicar 009 con el usuario de migración, verificar esquema con `MYCAR_SUPPLEMENTS_ENABLED=true` y solo entonces iniciar la API con esa variable. Sin ella, las rutas y guardas nuevas no se instalan, preservando compatibilidad con la base 001–008. Si se habilita sin migrar, el módulo falla; no activar a medias. No se han cambiado credenciales ni variables locales.

El verificador acepta 001–008 por defecto y 001–009 al habilitar esa variable. `verify:recovery` ahora ensaya 001–009 aislado y habilita el módulo allí; no migra MYSQL80.

## Evidencia MySQL

`recovery1796597349542` PASS: instalación 001–009, flujo API con adicional, restauración y comparación de todas las filas (incluidas cuatro propuestas y sus partidas). Precios adulterados ignorados, titular ajeno rechazado, administrador no puede aprobar, ejecución anticipada y paso a listo bloqueados, dos aprobaciones simultáneas con una sola transición, dos realizaciones simultáneas idempotentes, rechazo, caducidad y renovación versionada. Presupuesto original conserva su total. CRM/reportes/agenda/sesiones también pasan. [Informe](../database/evidence/recovery-supplements-2026-12-06.json).

Pendiente para cerrar 2.3.2: aplicar/verificar 009 en la base habitual, interfaz de tres roles, pruebas visuales y de carreras entre emisión/cierre. El código de API y el ensayo aislado no acreditan esos pendientes.

## Verificación del incremento

`node --experimental-strip-types --test tests/supplement-policy.test.ts`: cuatro pruebas PASS con casos de titular ajeno, administrador intentando aprobar, mecánico ajeno, ejecución anticipada, orden cerrada/asignada, moneda distinta, precios/cantidades inválidos, partidas duplicadas, IVA, vencimiento e idempotencia. Compilación PASS. Estas pruebas no acreditan persistencia ni funcionamiento visual.
