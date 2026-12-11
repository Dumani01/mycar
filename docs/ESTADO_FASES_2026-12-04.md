# Estado de fases MyCar

## Corte posterior - 9 de diciembre de 2026

2.6 Migracion MySQL a Supabase: terminada en local. API PostgreSQL 17.12 con rol limitado y TLS; 36 tablas/310 columnas/62 FK/83 CHECK (60 de origen y 23 limites de tipos), RLS 36/36. Los 1.482 registros coincidieron campo a campo antes del cambio. MySQL permanece intacto, sin replica automatica posterior. Nueve recorridos API, 67 pruebas y build PASS; login, recarga, temas y marketplace revisados en Chrome. Ver [procedimiento y limites](MIGRACION_SUPABASE_2026-12-09.md). No cierra pendientes funcionales, academicos o de despliegue de otras fases. El corte historico inferior conserva contexto MySQL.


Actualizado el 7 de diciembre de 2026 (se conserva el nombre de archivo del corte inicial). Corte de sincronización entre repositorio, MySQL local y Trello.

| Fase | Estado | Evidencia y pendiente principal |
| --- | --- | --- |
| 0.1 Inventario | En revisión | 34 requisitos; trazabilidad actual enlazada |
| 0.2 Decisiones | En curso | CRC por defecto/USD, IVA 13%, un puesto, reserva 24 h, presupuesto 15 días, adicionales con aprobación, retención 12 meses. Inicio: cierre del último servicio confirmado el 7/12; faltan métricas, excepciones y manuales por versión |
| 0.3 Línea de base local | Hecho histórico | No acredita cierre de funciones posteriores |
| 1.1 Identidad | Parcial | Logo actual, tema claro/oscuro y notificaciones; revisión visual integral pendiente |
| 1.2 Propietario | Parcial | Garaje API y registro por placa de la cuenta; consulta registral externa no integrada; prevención documentada pendiente |
| Garaje UI | Verificado en alcance parcial | Sesión real, foto y km desde la página, recarga, 390/1440, claro/oscuro. Evidencia en VERIFICACION_GARAJE_UI_2026-12-04.md; no cierra todo 1.2/2.2/2.3 |
| RF-05 Kilometraje | API/SQL implementado | Garaje autenticado registra lecturas declaradas; rechaza retroceso y acceso ajeno. Prueba real qa1796407716538 PASS; edición y recarga del garaje verificadas en UI |
| 1.3 Taller | Parcial | Paneles API de equipo, catálogo, presupuesto y órdenes; recorrido funcional completo verificado en 2.3. Auditoría integral de interfaz pendiente |
| 1.4 Chat | Parcial | Dominio automotriz y correcciones de foco/móvil; auditoría integral pendiente |
| 2.1 Modelo | Hecho (alcance del modelo 001–004) | MySQL real: 24 tablas, 35 relaciones, 22 CHECK. Instalación aislada 001–004, respaldo/restauración, comparación de filas y arranque API restaurada PASS; diccionario de 169 campos y revisión 3FN documentados. Evidencia en database/evidence/recovery-2026-12-04.json |
| 2.2 Identidad | En curso | Recuperación implementada y verificada con MySQL y correo de memoria: hash, 20 minutos, uso único, sesiones revocadas y UI en ambos temas/anchos. Outlook OAuth preparado; falta autorización del remitente, entrega externa y cobertura restante de identidad. Ver RECUPERACION_ACCESO_2026-12-06.md |
| 2.3 Flujo | Hecho en local (alcance funcional) | Flujo completo UI/API/SQL PASS en 390/1440, claro/oscuro y CRC/USD: registro, cita, confirmación, propuestas, rechazo/aprobación, asignación, ejecución, cierre e historial tras nuevo login. Agenda y adicionales también verificados. Ver FLUJO_COMPLETO_UI_2026-12-06.md |
| 2.4 Privacidad/reportes | Parcial | Solicitudes de acceso/rectificación/baja con revisión, respuesta, auditoría y contadores SQL; UI de propietario/administrador verificada. Reportes de problemas también implementados. Consentimiento, retención y operaciones efectivas sobre datos pendientes. Ver PRIVACIDAD_2026-12-06.md |
| 2.5 CRM (nuevo alcance) | Implementado en local | Directorio, prospectos, vínculos, vehículos/servicios, notas y tareas. API/MySQL y UI 390/1440, claro/oscuro PASS; sin mensajería automática |
| 3.1 VIN | Hecho en local (alcance vPIC) | Consulta real HTTP 200 y cuatro recorridos UI con sugerencias, fallos, correcciones y persistencia SQL; se corrigen respuestas tardías. No incluye consulta registral por placa ni manuales. Ver VIN_UI_2026-12-06.md |
| 3.2 Agentes y RAG | En curso | 011 y biblioteca autenticada: fuentes revisadas, páginas, checksum, recuperación FULLTEXT por cobertura y permisos. Faltan manuales reales aprobados, PDF, generación y evaluación real. Ver RAG_BASE_2026-12-07.md |
| 3.3 Chat generativo | Parcial | Gateway; proveedor real sin configurar/verificar |
| 3.4 n8n | Pendiente | Tres workflows sin ejecución verificada |
| 3.5 OBD-II | Beta visual | Vista inicial de solo lectura y sin mediciones; hardware pendiente |
| 4.1 Calidad | Parcial | 57 pruebas/build; restauración 001–011, UI del flujo original, adicionales, recuperación y solicitudes de privacidad PASS. Accesibilidad integral, contraste y dispositivo físico pendientes |
| 4.2 Documentación | Parcial | PDF/DOCX de anteproyecto histórico, mockups y libro de marca; cotejo FWD y actualización del anteproyecto pendientes |
| 4.3 Despliegue | Pendiente | Sin operación pública, restauración ni rollback comprobados |
| 4.4 Migración | Parcial | ZIP de avance y ZIP de documentos; paquete final actualizado y arranque limpio pendientes |

## Evidencia

- `database/VERIFICACION_LOCAL_2026-12-04.md` y `database/tests/api_real_mysql.mjs`.
- `docs/TRAZABILIDAD_ACTUAL_2026-12-04.md`: 23 RF y 11 RNF.
- `docs/entregables/`: documentos de diseño; el anteproyecto mantiene su fecha original y no afirma el estado nuevo.
- Trello: https://trello.com/b/SjD3GAOY/mycar. 2.1 cierra el alcance del modelo 001–004. El 6/12, 2.3 pasó a Hecho con sus dos checklists al 100%, evidencia enlazada y guardado comprobado tras recargar Chrome. 2.2 sigue abierta; cerrar el flujo no acredita recuperación por correo.

Los secretos locales de conexión y JWT se excluyen de Git. Los registros de QA permanecen en MySQL para inspección y no se confunden con datos de clientes. El código versionado permite reconstruir la estructura; no incluye una exportación de credenciales o de datos personales.

Histórico del 5/12, ampliaciones 005–008: 29 tablas, 215 campos, 46 relaciones y 35 CHECK. Ver `docs/CRM_Y_REPORTES_2026-12-05.md`, `docs/AGENDA_Y_SESIONES_2026-12-05.md` y evidencia de restauración del 5/12. La fila 2.1 conserva el alcance histórico 001–004. En ese corte, el siguiente incremento era el desglose adicional; el cierre funcional del 6/12 se registra abajo.

Primer corte del 6/12, superado por la integración posterior: política, migración 009 y API de adicionales probadas en MySQL aislado, con bloqueo de cierre, decisiones concurrentes, partidas y auditoría. Recovery1796597349542 PASS: 31 tablas/240 campos/53 relaciones/44 CHECK en QA. En ese momento faltaban migración habitual e interfaz. Contrato en `docs/ADICIONALES_2026-12-06.md`.

Integración local del 6/12: migración 009 aplicada, adicionales activados y pantallas de tres roles conectadas. Recorrido UI de propuesta, aprobación, realización y cierre probado en 390/1440 y ambos temas. 2.3 sigue abierta por recorrido visual completo del flujo original y otros criterios globales, no por el módulo de adicionales. Ver ADICIONALES_2026-12-06.md.

Cierre funcional 2.3, 6/12: workshop1796607142384 PASS. Cuatro recorridos desde página hasta SQL, con dos versiones por propuesta, recarga y nuevo login; un historial por orden. Se corrigió recuperación de consultas de órdenes. 2.2, 2.4 e integraciones conservan sus pendientes. Ver FLUJO_COMPLETO_UI_2026-12-06.md.

Incremento del 7/12: base documental RAG activa en la app y esquema habitual 001–011: 34 tablas/280 campos/58 relaciones/52 CHECK. No cierra RAG generativo ni acredita manuales reales. Marketplace de vehículos solicitado para el siguiente incremento, tras terminar la base RAG; debe publicarse únicamente información elegida por el titular, separada del historial privado.

Marketplace 5.1, 7/12: m�dulo local implementado y probado en ambos temas/anchos. 012 aplicada; 36 tablas/310 campos/62 FK/60 CHECK. Ver MARKETPLACE_2026-12-07.md. Moderaci�n, pol�ticas y despliegue p�blico permanecen abiertos.
