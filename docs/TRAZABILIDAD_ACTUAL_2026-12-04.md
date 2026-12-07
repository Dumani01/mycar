# Trazabilidad actual de MyCar

Actualizado el 7 de diciembre de 2026. Complementa los estados históricos de la matriz del 2/12; conserva sus fuentes y códigos. Existencia de código no equivale a cierre académico ni operación productiva.

| ID | Estado vigente / evidencia | Falta para cierre |
| --- | --- | --- |
| RF-01 | Registro/login/me/logout y sesiones SQL revocables; vencimiento, replay tras logout y límites de acceso probados | Auditoría visual completa del acceso/roles y recuperación |
| RF-02 | Perfil local | Recuperación y perfil persistente |
| RF-03 | Alta de mecánicos por administrador; prueba real | Gestión completa de personal y UI |
| RF-04 | Vehículos API; titularidad comprobada en MySQL | Edición y recorrido visual |
| RF-05 | Kilometraje declarado en API/SQL y garaje autenticado; prueba real rechaza retroceso y acceso ajeno | Garaje UI y recarga verificados; gestión de rectificaciones pendiente |
| RF-06 | VIN vPIC verificado API/UI/SQL; consulta externa y cuatro recorridos con fallos y correcciones manuales | Cobertura depende del proveedor; placa externa y manuales aplicables conservan su alcance separado |
| RF-07 | Reserva 24 h/un puesto; cancelación y reprogramación solicitadas por titular, decisión administrativa, conflictos e historial probados API/SQL/UI | Recorrido visual integral del flujo y notificaciones externas |
| RF-08 | Confirmación y cambios de agenda persistentes; fechas pasadas y reservas vencidas rechazadas | Auditoría integral de agenda y accesibilidad |
| RF-09 | Catálogo y precios CRC/USD por administrador | Edición/gestión completa y UI |
| RF-10 | Presupuesto versionado, IVA servidor y moneda; MySQL real | Suplementos de trabajo adicional |
| RF-11 | Decisión del titular comprobada; rechazo con nota | Recorrido visual |
| RF-12 | Asignación de aprobado a mecánico activo | Recorrido visual |
| RF-13 | Ejecución, checklist, observaciones y permisos en SQL | Recorrido visual y estados de error |
| RF-14 | Cierre administrativo idempotente, un registro SQL | Revisión de UI y eventos externos |
| RF-15 | Historial persistente por titular | Prevención por versión y manual verificable |
| RF-16 | Vistas por rol y autorización de servidor | Navegación completa por sesión |
| RF-17 | Biblioteca RAG con fuentes/páginas revisadas, recuperación FULLTEXT autorizada y trazas SQL en 011 | Manuales aplicables reales, PDF, generación con citas y agentes independientes |
| RF-18 | WF-01 identificado | Implementar n8n |
| RF-19 | WF-02 identificado | Implementar n8n |
| RF-20 | WF-03 identificado | Implementar n8n |
| RF-21 | Solicitudes privadas en SQL, revisión y respuesta administrativa; UI 390/1440 en ambos temas | Consentimiento, retención y aplicación efectiva de rectificación/baja; una resolución no borra datos |
| RF-22 | Contadores de privacidad por estado reproducibles en SQL; auditoría de ese flujo y otros módulos | Indicadores globales y auditoría transversal del taller |
| RF-23 | Vista OBD-II beta sin datos | Adaptador, conexión y lectura real |
| RNF-01 | bcrypt/JWT jti, sesión revocable SQL, cookie, CSRF, titularidad y límites por proceso probados | Recuperación por correo, limitador distribuido antes de varias instancias y revisión integral |
| RNF-02 | Configuración en .env excluida de Git; usuario DB limitado | Revisión de seguridad y paquete final |
| RNF-03 | 24 tablas, 35 relaciones y transacciones reales | Instalación/restauración aislada y comparación de datos PASS; 169 campos y revisión 3FN documentados para 001–004 |
| RNF-04 | CSS responsive y revisiones anteriores | Capturas nuevas de todas las vistas |
| RNF-05 | Foco/teclado y movimiento reducido parciales | Auditoría integral |
| RNF-06 | VIN con timeout y entrada manual; chat con errores | Revisión integral de integraciones |
| RNF-07 | Frontend, backend y SQL conectados | Completar capas y módulos pendientes |
| RNF-08 | 43 pruebas y build; cinco recorridos API/MySQL y restauración 001–008 PASS; agenda UI ambos temas/anchos | Recorrido visual integral y matriz completa por rol |
| RNF-09 | Entorno local | HTTPS público, backups y restauración |
| RNF-10 | Sin medición operativa concluida | Umbrales y rendimiento |
| RNF-11 | Retención de 12 meses desde el cierre del último servicio, confirmada el 7/12 | Excepciones, alcance del procedimiento y ejecución; borrado automático desactivado |

Evidencia principal: `database/VERIFICACION_LOCAL_2026-12-04.md`, `database/tests/api_real_mysql.mjs`, `tests/`, componentes `ServerGarage`, `ServerRequests`, `ServerWorkOrders`, `ServerTeam` y `ServerCatalog`. La prueba real conserva registros QA y no debe ejecutarse en producción.

## Requisitos adicionales aprobados el 5/12/2026

Por solicitud expresa se añade RF-CRM (directorio administrativo, prospectos, historial de vehículos/servicios, notas y tareas) y RF-REPORTES (formulario autenticado de problemas y bandeja administrativa privada). Implementación y evidencia: docs/CRM_Y_REPORTES_2026-12-05.md. Los 34 requisitos iniciales conservan su numeración; estas ampliaciones no se consideran cierres automáticos de privacidad, integraciones o del flujo de agenda.

Incremento 007–008: cambios de agenda y sesiones SQL, alcance y evidencia en `docs/AGENDA_Y_SESIONES_2026-12-05.md`. El modelo ampliado tiene 29 tablas, 215 campos, 46 relaciones y 35 CHECK; RNF-03 conserva arriba el corte histórico 001–004. La restauración vigente compara todas las filas y vuelve a iniciar la API sobre la base restaurada.

## Cierre funcional del flujo 2.3 (6/12)

RF-03–04 y RF-07–14: altas de equipo/catálogo/vehículo, citas, presupuestos, aprobación/asignación y ejecución/cierre comprobados desde UI en cuatro configuraciones. RF-15: historial persistente tras salir y entrar; prevención por manual continúa pendiente. RF-16: navegación y acciones del flujo probadas por rol, sin convertir los resúmenes locales en datos SQL. Evidencia: FLUJO_COMPLETO_UI_2026-12-06.md y workshop1796607142384. Los pendientes transversales de la matriz no se cierran automáticamente.
