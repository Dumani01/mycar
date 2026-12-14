# Despliegue persistente de los workflows MyCar

Los tres JSON de esta carpeta son el paquete de automatización. La instancia local ya está validada; para operación continua se necesita una instancia n8n persistente con HTTPS.

## Variables privadas

Configura estas variables en el proveedor de n8n, nunca en Git:

```text
MYCAR_API_BASE_URL=https://api.example.com
MYCAR_AUTOMATION_SECRET=<la misma clave privada del backend, mínimo 32 caracteres>
N8N_HOST=n8n.example.com
N8N_PROTOCOL=https
WEBHOOK_URL=https://n8n.example.com/
```

Importa los tres archivos JSON, publica cada workflow y confirma que los disparadores aparecen activos. La instancia debe usar almacenamiento persistente para conservar ejecuciones y evitar duplicados tras un reinicio.

## Verificación posterior

1. Comprueba `/healthz` de n8n y `/api/health` del backend.
2. Ejecuta cada workflow manualmente y verifica `scanned`, `created` y `duplicates`.
3. Carga primero un plan preventivo validado por el administrador o un evento de prueba posterior a `MYCAR_AUTOMATION_STARTED_AT`.
4. Confirma un aviso interno y repite la ejecución para verificar que `duplicates` no aumenta.
5. Activa el horario de cinco minutos de WF-02 y WF-03 y el horario diario de WF-01.

No se deben activar notificaciones reales hasta verificar la fuente preventiva, el vehículo y el destinatario. La clave de automatización no es un JWT de usuario y no debe exponerse al navegador.
