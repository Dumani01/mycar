# MyCar — trazabilidad individual de requisitos

> Documento histórico. Los estados vigentes al 4/12 están en [trazabilidad actual](TRAZABILIDAD_ACTUAL_2026-12-04.md).

Fecha: 2 de diciembre de 2026. Los criterios completos están en `MYCAR_REQUISITOS.md`. **Local** significa interfaz o lógica en navegador; **backend inicial** significa endpoint existente sin conexión a la página; **pendiente** significa que no hay implementación probada. S1/S2 son continuidad MyCar, FWD es la guía del curso, V es `IMG_3312.mov`, B es una decisión explícita de Bernny. La fuente de cada RF/RNF se amplía en la matriz original.

| ID | Fuente | Estado comprobado | Evidencia / falta para cierre |
| --- | --- | --- | --- |
| RF-01 | S1, FWD | Backend inicial; UI local | `backend/auth.mjs`, `tests/auth-api.test.ts`; falta conectar login |
| RF-02 | S1 | Local parcial | Formulario de perfil; recuperación real pendiente |
| RF-03 | S1, FWD | Pendiente | Selector local de rol; alta de empleado y permiso servidor pendientes |
| RF-04 | S1 | Backend inicial + local | `backend/vehicles.mjs`; frontend no conectado |
| RF-05 | S1 | Local | `frontend/src/domain.ts`; persistencia/validación servidor pendiente |
| RF-06 | S1, FWD | Pendiente | VIN manual; vPIC no conectado |
| RF-07 | S1 | Local | Solicitud en `main.tsx`/`domain.ts`; API pendiente |
| RF-08 | S1 | Local | Confirmación en `domain.ts`; API/agenda pendiente |
| RF-09 | S1 | Local ilustrativo | Catálogo fijo en `domain.ts`; precios autorizados pendientes |
| RF-10 | S1 | Local ilustrativo | Partidas en `main.tsx`; moneda, IVA y totales servidor pendientes |
| RF-11 | S1 | Local | Decisión en `domain.ts`; titularidad servidor pendiente |
| RF-12 | S1 | Local | Transición local; asignación SQL pendiente |
| RF-13 | S1 | Local | Checklist/observaciones locales; permisos servidor pendientes |
| RF-14 | S1 | Local | Test de cierre repetido local; transacción SQL pendiente |
| RF-15 | S1, V | Local | Historial visible; prevención por modelo con fuente y backend pendientes |
| RF-16 | S1, V | Interfaz local | Tres vistas; acceso real y recorrido por rol pendientes |
| RF-17 | S1, FWD, V | Presentación parcial | Ocho tarjetas con respuestas fijas; servicios independientes pendientes |
| RF-18 | S1, FWD | Pendiente | WF-01 n8n no ejecutado |
| RF-19 | S1, FWD | Pendiente | WF-02 n8n no ejecutado |
| RF-20 | S1, FWD | Pendiente | WF-03 n8n no ejecutado |
| RF-21 | S1, FWD | Local parcial | Solicitudes locales; política/gestión persistente pendiente |
| RF-22 | S1 | Local parcial | Indicadores/logs locales; cálculo sobre SQL pendiente |
| RF-23 | S1 | Pendiente experimental | Vista «sin conexión»; hardware real pendiente |
| RNF-01 | S1, FWD | Backend inicial | bcrypt/JWT y titularidad de vehículos probados; flujo integral pendiente |
| RNF-02 | S1 | Parcial | Secreto del chat en backend; revisión integral/ZIP pendiente |
| RNF-03 | S1, FWD | Parcial | DER y migración MySQL; transacciones de negocio pendientes |
| RNF-04 | S1, B | Interfaz local | Capturas 390/1440; defectos móviles en auditoría |
| RNF-05 | S1 | Parcial | Foco y movimiento reducido; chat/modalidad y tacto pendientes |
| RNF-06 | S1 | Parcial | Chat con timeout; VIN sin fallback de API porque no está conectado |
| RNF-07 | S1, FWD | Parcial | React/Express/SQL inicial; integración completa pendiente |
| RNF-08 | S1, FWD | Parcial | 19 pruebas pasan; falta recorrido UI–SQL y matriz por rol |
| RNF-09 | S1, FWD | Pendiente | Sin URL pública ni restauración probada |
| RNF-10 | S1 | Pendiente | Umbrales y medición de rendimiento por definir |
| RNF-11 | S1, FWD | Pendiente | Retención y tratamiento de datos por aprobar/implementar |

## Discrepancias y decisiones de fuente

1. La auditoría del 30/11 describía ausencia de SQL/auth; se implementaron después. El estado de esta matriz usa el código actual y 19 pruebas aprobadas, no esa frase histórica.
2. El video correcto se recibió el 2/12. Su transcripción imperfecta aporta orientación para mantenimiento y fuentes, sin aprobar reglas de compra o proveedores.
3. Bernny descartó los mockups originales: la página actual es referencia visual. Los entregables FWD deben mostrar capturas vigentes en vez de reclamar archivos inexistentes.
4. CRC/USD e IVA 13 % están aprobados, pero la página aún usa importes ilustrativos sin moneda ni impuesto. No marcar RF-10 completo.
5. El Corolla 2022 y el Mirage 2014 son cobertura preventiva inicial aprobada; no se ha confirmado versión/mercado/manual ni intervalos.

Inventario: 23 RF y 11 RNF, 34 filas. Las incógnitas funcionales pasan a 0.2; este inventario no las da por resueltas.
