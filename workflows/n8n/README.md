# n8n para MyCar

## Estado al 14/12/2026

- `WF-02-solicitudes.json` y `WF-03-servicios-cerrados.json` son exportaciones importables de n8n 2.44.6. Incluyen disparador periódico y disparador para ejecución CLI.
- `node scripts/verify-n8n-exports.mjs` las importó y ejecutó en una instancia local aislada; ambas hicieron la solicitud HTTP protegida a una API simulada. Evidencia: `docs/evidence/n8n-workflows-local-2026-12-14.json`.
- La API de MyCar consulta solicitudes pendientes y órdenes cerradas, escribe avisos internos con `event_key` único y registra el evento en `workflow_executions`. La clave debe tener 32 caracteres o más. Una ejecución repetida no duplica el aviso.
- No se activaron workflows en producción ni se enviaron notificaciones a usuarios reales. WF-01 de mantenimiento preventivo sigue pendiente hasta disponer de intervalos validados por vehículo, mercado y versión.

## Configuración en una instancia n8n dedicada

1. Configurar `MYCAR_API_BASE_URL` con el origen HTTPS del backend y `MYCAR_AUTOMATION_SECRET` con la misma clave privada guardada en el backend.
2. Estas exportaciones usan `$env` en el nodo HTTP. n8n 2.44.6 bloquea ese acceso por defecto; para una instancia **dedicada exclusivamente a workflows confiables de MyCar**, definir `N8N_BLOCK_ENV_ACCESS_IN_NODE=false`. Si la instancia es compartida, reemplazar la expresión del secreto por una credencial Header Auth de n8n y mantener el bloqueo activo.
3. Importar ambos JSON, ejecutar manualmente y confirmar los contadores `scanned`, `created` y `duplicates`. Revisar `notifications` y `workflow_executions` antes de activar el horario.
4. Activar el disparador de cinco minutos solo después de comprobar que la clave, el backend y los permisos de la base funcionan. Conservar la política de guardar ejecuciones exitosas y fallidas.

`/api/automation/run` no acepta un JWT de usuario como sustituto de la clave de automatización. Responde 401 ante clave incorrecta, 400 ante flujo desconocido y 503 si el servicio o la base no están disponibles. Las exportaciones no contienen credenciales.
