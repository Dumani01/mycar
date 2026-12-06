# Trabajos adicionales: contrato de dominio

6 de diciembre de 2026. Subfase 2.3.2 en curso. Este incremento implementa y prueba las reglas puras en `backend/supplement-policy.mjs`; **no instala endpoints, tablas ni controles visibles**. El presupuesto original no se cambia. No se considera implementado todavía el flujo de adicionales en la aplicación.

## Reglas implementadas

El administrador emite una propuesta separada en una orden asignada o en ejecución. Conserva la moneda del acuerdo original y explica el defecto encontrado. Entre una y treinta partidas, con categorías servicio, repuesto y mano de obra, cantidades enteras y precio decimal verificado por el servidor. Se reutiliza el cálculo exacto en céntimos e IVA 13 % del presupuesto. Vigencia de quince días. No hay conversión de moneda ni precios enviados por el propietario.

Solo el propietario titular aprueba o rechaza. La aprobación vencida se rechaza; el rechazo puede resolver una propuesta vencida. La misma decisión es idempotente y no puede invertirse. Los comentarios se conservan. Una nueva propuesta después del rechazo deberá ser otro registro; el adaptador no debe sobrescribir la anterior.

Solo el mecánico asignado puede documentar la realización, con observaciones y orden en ejecución. Requiere aprobación previa. El cierre debe bloquearse mientras haya propuestas pendientes o trabajos aprobados sin completar. Se permiten adicionales rechazados, completados o sustituidos con trazabilidad.

## Integración pendiente, en orden

1. Migración independiente para propuestas y partidas históricas, llaves foráneas, claves de reintento, restricciones de estado y actor/fechas UTC. No ejecutar DDL sobre la base actual hasta revisar la migración.
2. Endpoints autenticados de listado, emisión, decisión y realización. Cargar identidad/roles y relación de orden desde SQL. Obtener precios del catálogo en servidor; nunca pasar precios del cuerpo HTTP directamente a la política.
3. Bloquear la orden en una transacción antes de cada transición y usar el mismo bloqueo al pasar a listo/cerrar. Revalidar vencimiento inmediatamente antes de escribir. Un índice único debe evitar duplicados concurrentes. Persistir decisión, partidas y auditoría atómicamente.
4. UI para propietario, mecánico y administrador, conservando negro/dorado y ambos temas. Mostrar presupuesto original y adicional por separado; errores con reintento y recarga sin afirmar éxito anticipadamente.
5. API/MySQL aislado: acceso cruzado, decisiones y cierres concurrentes, precios alterados, caducidad e idempotencia; después UI real por rol y respaldo/restauración. Solo entonces marcar el flujo completo terminado.

Las funciones son puras: no sustituyen autenticación ni autorización HTTP, bloqueo SQL o auditoría persistente. Las identidades, estado de orden y partidas son entradas de confianza que el futuro adaptador debe construir. Se devuelven copias sin mutar el acuerdo ni el catálogo originales.

## Verificación del incremento

`node --experimental-strip-types --test tests/supplement-policy.test.ts`: cuatro pruebas PASS con casos de titular ajeno, administrador intentando aprobar, mecánico ajeno, ejecución anticipada, orden cerrada/asignada, moneda distinta, precios/cantidades inválidos, partidas duplicadas, IVA, vencimiento e idempotencia. Compilación PASS. Estas pruebas no acreditan persistencia ni funcionamiento visual.
