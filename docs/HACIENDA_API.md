# Integración de la API de Hacienda

MyCar consume dos endpoints públicos del Ministerio de Hacienda:

- `GET https://api.hacienda.go.cr/fe/ae?identificacion=...` para datos del contribuyente.
- `GET https://api.hacienda.go.cr/indicadores/tc/dolar` para compra y venta USD/CRC.

Las consultas salen exclusivamente desde `backend/hacienda.mjs`; el navegador solo llama a la API local de MyCar. Las rutas requieren sesión y rol de administrador. La identificación se valida con 9–12 dígitos, se transmite solo al solicitar una consulta y se conserva junto con la ficha en una caché en memoria por hasta 24 horas. No se escribe en la base de datos ni en la bitácora. Las respuestas 404 también se almacenan por una hora para reducir consultas repetidas. El tipo de cambio se conserva en caché por seis horas; si Hacienda falla tras una consulta exitosa, se muestra como dato antiguo. MyCar controla el ritmo global de consultas externas a un máximo aproximado de cuatro por segundo por instancia, agrupa solicitudes simultáneas y no reintenta automáticamente los 429.

El panel de Integraciones muestra por separado compra y venta. Su calculadora USD → CRC usa la tasa de compra para estimar cuántos colones corresponderían a un monto digitado; redondea a dos decimales y no modifica presupuestos ni guarda ese monto. La tasa es orientativa y puede diferir de la que aplique la entidad financiera.

El texto de privacidad v2 informa el envío de identificación a Hacienda; se incluye en las migraciones `20261210110000_hacienda_privacy_v2.sql` y `014_hacienda_privacy_v2.sql` para Supabase y MySQL, respectivamente.

## Rutas de MyCar

- `GET /api/integrations/hacienda/exchange-rate`
- `POST /api/integrations/hacienda/contributors/lookup` con `{ "identification": "..." }`

La documentación oficial de parámetros, límites y recomendaciones está en [api.hacienda.go.cr/docs](https://api.hacienda.go.cr/docs).
