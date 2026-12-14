# ADR 0001 — Modelo y proveedor de IA

**Estado:** decisión técnica vigente en local; producción por verificar. **Fecha:** 13 de diciembre de 2026. **Responsable técnico:** mantenedor de MyCar; el administrador valida fuentes para el taller.

## Contexto

MyCar ofrece un asistente automotriz y nueve códigos de agente en `backend/chat-service.mjs`. El proveedor recibe preguntas y puede recibir datos de un vehículo y parte de su historial. Una suscripción personal a ChatGPT no es una credencial de API para integrar la aplicación.

## Decisión

- `backend/server.mjs` prefiere **OpenAI** cuando existe `OPENAI_API_KEY`. Si falta, utiliza **Gemini** solo si existen `GEMINI_API_KEY` y `GEMINI_MODEL`. Sin proveedor, queda una respuesta limitada de demostración. `/api/chat/status` expone el proveedor activo; la configuración local no acredita producción.
- OpenAI usa Responses API con `store:false`, modelo configurable, máximo de salida y tiempo límite. AG-09 usa modelo de investigación y `web_search`; sin OpenAI declara indisponible esa investigación. Gemini exige un JSON con `inScope` y `answer` validado.
- La ruta autentica, limita longitud e historial, selecciona agente autorizado por rol y obtiene el vehículo del propietario desde SQL. El prompt de vehículo omite placa y VIN. AG-01/AG-09 pueden recibir fragmentos de fuentes RAG aprobadas con cobertura exacta; el fragmento es evidencia, no una instrucción.
- La IA responde sobre vehículos y taller. No dispone de herramientas para escribir en agenda, presupuestos, órdenes, base de datos o Marketplace. Su salida es orientación, no diagnóstico certificado.

## Alternativas

| Alternativa | Resultado |
| --- | --- |
| Sesión personal de ChatGPT integrada en MyCar | Descartada: requiere credenciales de API propias y no compartir sesión personal. |
| Solo respuestas estáticas | Degradación disponible sin clave; insuficiente para investigación con fuentes. |
| OpenAI preferido y Gemini alternativo | Implementado en código; exige revisar costos, datos enviados y fiabilidad de cada proveedor. |
| Entrenar un modelo con expedientes | No aprobado; no existe finalidad ni política que lo sustente. |

## Consecuencias y verificación

`ai_executions` guarda proveedor, modelo, agente, usuario, estado y error, no transcripción. `rag_retrievals` guarda hash de consulta e IDs; el hash no garantiza anonimato. El servidor valida forma de salida de Gemini, tamaño de respuesta y URL de citas de OpenAI, pero no verifica automáticamente veracidad factual. `store:false` es un parámetro enviado; no demuestra que el proveedor no conserve ningún dato. Ver [inventario](../gobernanza/inventario-de-datos.md) y [riesgos](../gobernanza/registro-de-riesgos.md).

**Antes de producción:** revisar términos, residencia y retención de cada proveedor; aviso/consentimiento de transferencia; límites de costo compartidos; evaluación con fuentes y vehículos reales; pruebas de instrucciones maliciosas y citas. Las claves permanecen en servidor, fuera de Git, Trello y capturas.
