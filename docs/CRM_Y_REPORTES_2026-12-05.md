# CRM y reportes de problemas de MyCar

Implementado y verificado el 5 de diciembre de 2026 (Costa Rica). Amplía el alcance del proyecto por solicitud expresa del propietario. Conserva las fases previas: el CRM y los reportes no cierran recuperación por correo, suplementos, cambios de agenda, privacidad integral, RAG ni despliegue.

## Acceso y alcance

- Administrador autenticado: **Mi taller → CRM · Clientes**. Directorio de propietarios ya registrados, búsqueda por nombre/correo/placa, filtro de etapa y paginación de 50 contactos. Ficha con vehículos, últimos 30 servicios/órdenes y hasta 100 actividades internas.
- Prospectos: crear y editar nombre, correo y teléfono; no crea una cuenta ni contraseña. El administrador puede vincular por correo a una cuenta de propietario ya registrada, conservando actividades. Se rechaza vincular si la cuenta ya tiene otra ficha CRM: no se fusionan historiales automáticamente.
- Seguimiento: etapas Nuevo, En seguimiento, Habitual e Inactivo; notas y tareas con vencimiento, cola de hasta 100 tareas y cierre idempotente. Son estados de relación manuales, no estados de presupuesto ni ingresos. No hay campañas o avisos automáticos.
- Cualquier cuenta autenticada: **Asistencia → Reportar un problema**. Formulario de título, categoría y descripción; lista privada de sus reportes. El administrador ve la bandeja y actualiza Recibido/En revisión/Resuelto. No se adjuntan archivos ni capturas ni se recopilan logs automáticamente.

## Seguridad aplicada y comprobada

Las entradas se tratan como datos: React las muestra mediante nodos de texto; no se usa HTML sin escapar, eval, renderizado Markdown ni enlaces automáticos para el contenido de reportes. Las consultas usan parámetros SQL. La prueba almacena texto con script, eventos HTML y una instrucción SQL y comprueba que no se ejecutan ni generan elementos script/img/iframe.

La API deriva identidad y permisos de la sesión del servidor; el CRM exige administrador. Los reportes ajenos no se devuelven al usuario y solo el administrador cambia estados. Cookie HttpOnly/SameSite y cabecera de escritura del mismo origen se conservan. Las respuestas de reportes usan no-store y nosniff. Se validan tipos, categorías, estados, UUID, título de 5–120 y descripción de 20–4000 caracteres, máximo 16000 bytes, sin controles no imprimibles salvo tabulación/saltos.

El límite persistente es de cinco reportes por cuenta por hora: transacción y bloqueo de fila de usuario. Se probó con seis envíos concurrentes: cinco aceptados y uno 429. Clave de reintento por usuario evita duplicados y el evento de auditoría se crea una sola vez. La fecha se escribe explícitamente en UTC para evitar diferencias con la zona del servidor MySQL. No representa protección total contra abuso mediante múltiples cuentas ni una auditoría de penetración completa.

Las notas CRM y reportes son contenido no confiable: no deben alimentar herramientas o agentes como instrucciones. Una integración futura de correo, exportación o RAG necesita mantener estas restricciones. Auditoría guarda actor/acción/entidad, sin copiar los textos completos.

## Modelo

Migraciones 005 (crm_contacts/crm_activities) y 006 (bug_reports), aplicadas en la base local desde Workbench. Esquema actual verificado: **27 tablas, 197 campos, 41 relaciones y 30 CHECK activos**. En una base existente aplicar cada migración pendiente una sola vez; nunca repetir el instalador inicial.

Las cuentas se consultan directamente desde users; la ficha CRM asociada guarda solo user_id y etapa, sin duplicar nombre/correo/teléfono. Los prospectos tienen identidad propia hasta la vinculación. Actividades referencian contacto y autor. Reportes referencian usuario y tienen clave única usuario/reintento. Las funciones SQL de los módulos escriben fechas UTC explícitas.

## Evidencia y reproducción

- `npm test`: 35 pruebas PASS. `npm run build`: PASS.
- `npm run verify:schema`: PASS contra la base habitual, solo lectura.
- `npm run verify:recovery`: recovery1796515324809 PASS; instalación aislada 001–006, flujo API/MySQL, CRM y seguridad de reportes; respaldo y restauración con todas las filas de 27 tablas comparadas por hash y login/garaje restaurados correctos. Informe: `database/evidence/recovery-crm-reports-2026-12-05.json`. Los tiempos observados corresponden a una base QA pequeña.
- `npm run verify:crm-reports-ui`: ui1796515332509 PASS. Crear/editar prospecto, cambiar etapa, nota/tarea, completar, recargar y conservar datos; cliente registrado con vehículo visible; envío por propietario, lectura/gestión por administrador y texto de prueba inerte tras recarga.
- Ocho capturas, 390/1440 px y claro/oscuro, sin desbordamiento horizontal ni errores JS: `docs/evidence/crm-reports-2026-12-05/`. Chrome headless; no equivale a prueba física en teléfono ni certificación WCAG. Impeccable detect: sin incidencias mecánicas; revisión visual del alcance realizada.

Los verificadores crean registros QA nuevos y los conservan para inspección. Ejecutar solo en desarrollo; no publican contraseñas. El ensayo de restauración usa una instancia aparte y apaga su proceso; dump y configuración permanecen en carpetas locales ignoradas por Git.

## Referencias consultadas

Se tomó como referencia funcional la gestión de contactos, historial y tareas de [HubSpot CRM](https://www.hubspot.com/products/crm) y la ficha unificada de [Salesforce](https://www.salesforce.com/crm/what-is-crm/). Se implementó un módulo propio, sin conectar esos servicios ni enviarles datos.

Seguridad: [OWASP XSS Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html) y [OWASP SQL Injection Prevention](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html).
