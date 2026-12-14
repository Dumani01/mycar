# MyCar AI · configuración del proveedor

MyCar AI usa el endpoint **Responses API** desde el backend. La clave no llega al navegador. El mismo asistente enruta a los agentes autorizados para el rol; para propietarios aparecen cuatro: mantenimiento, historial, consultas automotrices e investigación de fallas por kilometraje.

## Activar OpenAI

1. Crea una clave de API en [OpenAI API keys](https://platform.openai.com/api-keys) y revisa la facturación de API de la organización.
2. En desarrollo, guarda la clave en `backend/.env` (no en un archivo `VITE_*`):

```dotenv
OPENAI_API_KEY=tu_clave
OPENAI_MODEL=gpt-6.2-sol
OPENAI_RESEARCH_MODEL=gpt-6.2-astra
```

3. Reinicia `npm run api` y abre el chat. `/api/chat/status` debe indicar `provider: "openai"`.
4. En Vercel, añade las variables necesarias en **Project Settings → Environment Variables** para cada entorno y vuelve a desplegar. La función `api/index.mjs` recibe las rutas Express `/api/*` mediante el rewrite de `vercel.json`.

**Verificación del 14/12/2026:** la Preview de `feat/supabase-migration` (commit `1b70c0b`) devolvió SQL conectado en `/api/health` y `provider: "openai"` en `/api/chat/status`. Una llamada mínima a Responses API desde el backend local con `gpt-6.2-sol` respondió HTTP 200. Esto no acredita aún una conversación autenticada completa en la Preview ni la configuración de Production.

Los modelos tienen nombres configurables por si la organización no tiene acceso a alguno. La investigación web usa GPT-6.2 Astra y el servicio debe poder completar la función de Vercel configurada (60 segundos).

## Qué hace cada agente

| Código | Agente | Función |
| --- | --- | --- |
| AG-01 | Asesor de mantenimiento | Orienta sobre cuidado e intervalos; puede recuperar documentos RAG aprobados para la cobertura exacta. |
| AG-04 | Resumidor de historial | Resume los servicios cerrados que el backend encuentra para el vehículo propio. |
| AG-05 | Asistente automotriz | Contesta dudas generales automotrices. Es el agente predeterminado. |
| AG-09 | Investigador de fallas por kilometraje | Busca fuentes web, distingue campañas y boletines de reportes anecdóticos y muestra enlaces citados. Se activa al escoger el agente o detectar una pregunta de kilometraje/fallas. |

Los perfiles administrativos y mecánicos (AG-02, AG-03, AG-06, AG-07 y AG-08) también pasan por el mismo asistente, con instrucciones y validación de rol propias. Los agentes no ejecutan cambios en solicitudes, presupuestos ni órdenes.

## Privacidad, alcance y límites

- Las respuestas quedan limitadas a vehículos. Un filtro local previo bloquea consultas fuera del ámbito y el servidor repite la validación.
- Para solicitudes autenticadas, el backend vuelve a consultar la propiedad del vehículo. Solo transmite marca, modelo, año, mercado, versión, kilometraje y, para el agente de historial, resúmenes de servicios cerrados. No transmite placa ni VIN.
- El chat advierte que el contexto técnico sale hacia el proveedor configurado. OpenAI recibe también la consulta e historial reciente del chat.
- La generación usa `store: false`. RAG recupera solo fragmentos con revisión administrativa y cobertura exacta del vehículo; las búsquedas quedan registradas con un hash de la consulta y los IDs de fragmentos.
- El chat requiere una sesión autenticada y limita el uso a 20 solicitudes por minuto por cuenta; la investigación web tiene un máximo de 8 consultas por hora por cuenta. Los límites se cuentan con `ai_executions` para compartirse entre instancias; además hay un límite auxiliar por IP en cada proceso.
- Si no hay clave OpenAI, Gemini sigue disponible para los agentes generales. El investigador por kilometraje no improvisa una respuesta sin búsqueda web; devuelve una explicación de la configuración pendiente.

## Conectar un plan de ChatGPT

OpenAI ofrece **Sign in with ChatGPT**, la ruta oficial para que cada usuario autorice solicitudes elegibles con su propio plan. No reutiliza cookies, conversaciones ni credenciales de la sesión de ChatGPT. Cada usuario concede permisos mediante OAuth y puede administrar o revocar ese acceso desde ChatGPT.

Para productos comerciales, OpenAI mantiene esta función en una prueba limitada para socios seleccionados. El formulario de interés solo solicita consideración; no entrega automáticamente un client ID ni activa el acceso. La integración de MyCar con el plan de ChatGPT requiere que OpenAI apruebe la solicitud y habilite **OAuth apps** para la organización. Si esa sección no aparece en el panel de OpenAI Platform, el acceso todavía no está habilitado.

Después de recibir acceso, hay que registrar el cliente OAuth de MyCar y su callback HTTPS, implementar Authorization Code con PKCE en el backend, validar el ID token, pedir consentimiento separado para uso del plan y ejecutar las solicitudes con el token autorizado por cada usuario. No se deben compartir tokens entre usuarios ni guardarlos en el navegador. La guía oficial está en [Sign in with ChatGPT](https://developers.openai.com/siwc/quickstart) y [solicitar un client ID](https://developers.openai.com/siwc/request-client-id).

Mientras OpenAI revisa la solicitud, la alternativa técnica de MyCar sigue siendo OpenAI Responses API con una clave de servidor y facturación API independiente. Un plan de ChatGPT no incluye saldo API. Mantén la clave solo en el servidor; nunca la guardes en el frontend ni la compartas por el chat.
