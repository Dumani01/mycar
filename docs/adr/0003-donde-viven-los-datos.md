# ADR 0003 — Dónde viven los datos

**Estado:** aceptada para el entorno local; operación pública pendiente. **Fecha:** 13 de diciembre de 2026. **Responsable técnico:** mantenedor de MyCar. **Responsable del tratamiento en producción:** por designar.

## Decisión

La fuente activa es **Supabase PostgreSQL, esquema privado `mycar`**, al que accede la API Express por TLS verificado con el rol limitado `mycar_backend`. MyCar mantiene usuarios y sesiones propios, sin Supabase Auth. Las 36 tablas tienen RLS activada, pero el rol servidor puede operar filas del taller: el aislamiento por propietario depende de las comprobaciones de Express. En la migración se compararon 1.482 filas; MySQL quedó como copia histórica sin sincronización bidireccional. Ver [migración](../MIGRACION_SUPABASE_2026-12-09.md).

Los secretos se guardan en archivos `.env` locales ignorados por Git o en variables privadas del host cuando exista despliegue. Los exportes de migración están en `.migration-private/`, ignorado. No enviar secretos al navegador, repositorio, Trello o evidencias.

| Flujo | Ubicación o destinatario | Límite conocido |
| --- | --- | --- |
| Perfil, vehículos, taller, consentimientos, reportes, auditoría | Tablas privadas `mycar` | El servidor aplica rol/titularidad; revisar cada ruta al modificar permisos. |
| Fotos de anuncios | `marketplace_photos`; API sirve fotos de anuncios publicados | Reencodeadas sin EXIF/GPS; contacto y descripción elegidos por vendedor son públicos. |
| Consulta VIN | vPIC cuando se solicita | No acredita identidad registral ni versión exacta. |
| Consulta placa | Proveedor configurado cuando se solicita | Ruta protegida, 10 intentos/hora/cuenta y `no-store`; datos reales de titulares y permiso sin acreditar. |
| Hacienda | API pública de Hacienda | Ficha/identificación en caché de proceso hasta 24 h; tipo de cambio hasta 6 h; no SQL. |
| Chat | OpenAI preferido, Gemini alternativo, si hay credenciales | Mensaje, hasta ocho turnos y contexto autorizado; `store:false` no garantiza ausencia total de retención externa. |
| Biblioteca RAG | `rag_documents`, `rag_chunks`, `rag_retrievals` | Fuentes aprobadas y cobertura exacta; consulta registrada por hash, usuario, vehículo e IDs. |
| Recuperación de cuenta | Hash de token en `password_reset_tokens`; Microsoft 365 previsto | Token de un uso/20 min; entrega externa aún por verificar. |

## Conservación y recuperación

La regla de negocio es **12 meses desde el cierre del último servicio**. No hay purga automática ni excepciones aprobadas. Resolver una solicitud de baja no borra filas. Antes de implementar supresión hay que decidir sobre cuentas sin servicios, obligaciones de historial/facturación, consentimientos, auditoría, copias, anuncios y trazas de proveedores; luego probar exportación, rectificación, borrado selectivo y restauración.

MySQL histórico no refleja escrituras posteriores. Respaldo alojado, objetivos RPO/RTO y restauración de la base viva no están acreditados. Tampoco se debe asumir que Vercel proteja automáticamente base o secretos: revisar configuración, dominio, variables y logs. Ver [inventario](../gobernanza/inventario-de-datos.md) y [riesgos](../gobernanza/registro-de-riesgos.md).
