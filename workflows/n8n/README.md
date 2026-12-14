# n8n para MyCar

Guía de despliegue persistente: [DEPLOYMENT.md](DEPLOYMENT.md).

## Estado al 14/12/2026

- WF-01, WF-02 y WF-03 son exportaciones importables de n8n 2.44.6, con disparador periódico y disparador CLI.
- `node scripts/verify-n8n-exports.mjs` las importó y ejecutó en una instancia local aislada; las tres hicieron la solicitud HTTP protegida a una API simulada. Evidencia: `docs/evidence/n8n-workflows-local-2026-12-14.json`.
- WF-01 solo avisa sobre planes explícitos que un administrador haya validado con fuente HTTPS, mercado y versión. La migración PostgreSQL `20261214120000_preventive_plans.sql` se aplicó a MyCar; una ejecución real con cero planes devolvió cero avisos. No se infieren intervalos genéricos.
- WF-02 lee solicitudes pendientes creadas desde la activación; WF-03 lee órdenes cerradas desde esa fecha. La API escribe avisos internos con `event_key` único y registra `workflow_executions`. Una ejecución repetida no duplica el aviso.
- En la instancia local dedicada de n8n los tres workflows quedaron publicados y el programador está activo en `127.0.0.1:5678`. Las ejecuciones reales contra el backend y PostgreSQL terminaron correctamente con `scanned: 0`, `created: 0`, `duplicates: 0`; no se enviaron notificaciones porque no hay planes preventivos validados ni eventos nuevos.
- La instancia local debe permanecer encendida para ejecutar los horarios. Para producción hace falta desplegar n8n con HTTPS y un almacenamiento persistente, además de configurar las variables privadas en ese entorno.

## Configuración en una instancia n8n dedicada

1. Configurar `MYCAR_API_BASE_URL` con el origen HTTPS del backend y `MYCAR_AUTOMATION_SECRET` con la misma clave privada de al menos 32 caracteres guardada en el backend. Configurar `MYCAR_AUTOMATION_STARTED_AT` en el backend con la fecha UTC de activación (`2026-12-14T12:00:00Z` es solo un ejemplo), para no enviar avisos por solicitudes y cierres históricos.
2. Estas exportaciones usan `$env` en el nodo HTTP. n8n 2.44.6 bloquea ese acceso por defecto; para una instancia **dedicada exclusivamente a workflows confiables de MyCar**, definir `N8N_BLOCK_ENV_ACCESS_IN_NODE=false`. Si la instancia es compartida, reemplazar la expresión del secreto por una credencial Header Auth de n8n y mantener el bloqueo activo.
3. Importar los tres JSON. Registrar planes con `POST /api/preventive-plans` como administrador, usando un vehículo con mercado y versión confirmados, fecha o kilometraje objetivo y enlace HTTPS a la fuente validada. Ejecutar manualmente y confirmar `scanned`, `created` y `duplicates`. Revisar `notifications` y `workflow_executions` antes de activar el horario.
4. Activar el disparador de cinco minutos solo después de comprobar que la clave, el backend y los permisos de la base funcionan. En la instancia local esta comprobación ya se realizó y los tres workflows están publicados. Conservar la política de guardar ejecuciones exitosas y fallidas.

`/api/automation/run` no acepta un JWT de usuario como sustituto de la clave de automatización. Responde 401 ante clave incorrecta, 400 ante flujo desconocido y 503 si el servicio, la base o la fecha de activación de WF-02/03 no están configurados. Las exportaciones no contienen credenciales.
