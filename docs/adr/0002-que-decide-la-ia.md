# ADR 0002 — Qué decide la IA y quién responde

**Estado:** decisión vigente. **Fecha:** 13 de diciembre de 2026. **Responsable operativo:** administrador del taller; el propietario decide sobre sus presupuestos. El responsable legal del tratamiento está por designar.

## Contexto

El asistente puede equivocarse, extrapolar un manual o recibir instrucciones hostiles en texto ajeno. Una respuesta no puede ejecutar cambios del taller ni presentar orientación general como instrucción específica del fabricante.

## Límite de decisión

| Caso | Puede hacer la IA | Decide / ejecuta |
| --- | --- | --- |
| Mantenimiento y fallas por kilometraje | Explicar patrones documentados, fuentes e incertidumbre; pedir mercado y versión | Mecánico inspecciona; administrador valida manual y cobertura antes de publicar intervalos. |
| Solicitudes y prioridades | Sugerir categoría y prioridad tentativas | Administrador clasifica y confirma. |
| Presupuestos y adicionales | Resumir partidas y explicar mano de obra, sin inventar importes | Administrador emite desglose; propietario aprueba o rechaza; trabajo adicional espera su aprobación. |
| Agenda | Orientar según datos de disponibilidad | Backend bloquea puesto; administrador confirma cambios. La IA no reserva. |
| Historial y checklist | Resumir registros autorizados y separar hechos de consejos | Mecánico registra; administrador cierra orden. |
| Placa e identidad | Explicar procedencia y límites del dato consultado | MyCar no acredita titularidad real solo por placa; no publicar titulares sin fuente y permiso verificados. |
| Marketplace | Aconsejar al vendedor | Vendedor decide publicar; IA no revela placa, VIN, historial o contacto privado ni publica. |
| Privacidad | Indicar el canal de solicitud | Otro administrador revisa la solicitud; resolverla en UI no exporta, corrige ni borra. |

`backend/server.mjs` valida rol y titularidad antes de adjuntar contexto. `backend/chat-service.mjs` trata historial, documentos y páginas como datos no confiables, pero eso es una defensa parcial que necesita pruebas adversariales. AG-09 debe citar fuentes para kilometrajes y abstenerse si no hay evidencia aplicable.

## Corrección y reclamo

El usuario puede enviar un reporte en **Asistencia → Reportar un problema** o pedir acceso, rectificación o baja en **Mi cuenta → Solicitudes de privacidad**. El administrador revisa y registra respuesta; la aplicación aún no ejecuta automáticamente rectificación, exportación o supresión. Una indicación de IA peligrosa o sin fuente requiere manual aplicable e inspección profesional antes de actuar. La fuente RAG errónea se retira o corrige bajo revisión administrativa.

Una herramienta futura que escriba datos, reserve, apruebe precios o publique anuncios requiere nuevo ADR, autorización por rol, pruebas y auditoría antes de activarse. Ver [riesgos](../gobernanza/registro-de-riesgos.md).
