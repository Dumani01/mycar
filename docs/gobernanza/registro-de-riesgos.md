# MyCar — registro de riesgos de IA y datos

**Corte:** 13 de diciembre de 2026. Este registro separa controles visibles en código de trabajo pendiente; no certifica cumplimiento legal ni seguridad total. **Alto** indica posible exposición de datos o trabajo/cobro sin aprobación; **medio**, una corrección operativa. Administrador del taller: responsable operativo propuesto. Responsable legal del tratamiento: por designar antes de publicar.

| ID / nivel | Escenario | Control verificable hoy | Brecha y siguiente prueba |
| --- | --- | --- | --- |
| G-01 / alto | Texto de usuario, manual o web intenta ordenar a la IA que cambie su rol o revele datos | `BASE_INSTRUCTIONS` separa evidencia de instrucciones; chat sin herramientas de escritura; RAG solo fuentes aprobadas | **Abierto.** Mantenedor: pruebas adversariales con documentos, webs y turnos hostiles; comprobar no divulgación. |
| G-02 / alto | IA inventa kilometraje, compatibilidad, precio o diagnóstico | AG-09 exige fuentes e incertidumbre; AG-01 pide cobertura | **Abierto.** Administrador: validar manual por mercado/versión y banco de preguntas; medir exactitud y abstención. |
| G-03 / alto | Un usuario ve vehículo, historial o foto de otra cuenta | `backend/server.mjs` busca vehículo por `owner_id`; rutas por rol; esquema privado y RLS habilitada | **Parcial.** Mantenedor: pruebas negativas por ruta con PostgreSQL real; RLS del rol backend no sustituye autorización Express. |
| G-04 / alto | Consulta de placa divulga titulares de terceros sin finalidad o permiso | Ruta autenticada, 10/h y `no-store`; sin tabla identificada de titulares | **Abierto.** Responsable del tratamiento: validar contrato/fuente/campos/finalidad; no prometer historial real con sandbox. |
| G-05 / alto | Anuncio revela VIN, placa, historial, GPS o contacto no elegido | Listado público selecciona campos; fotos WebP sin EXIF/GPS | **Parcial.** Administrador: revisar texto libre, moderación, contacto voluntario y retiro; probar imágenes adversariales. |
| G-06 / alto | Datos se conservan indefinidamente o una baja se marca resuelta sin ejecutarla | `backend/privacy.mjs` registra solicitud, revisión y actor; purga apagada | **Abierto.** Responsable del tratamiento: excepciones al plazo de 12 meses, proceso de acceso/rectificación/baja y prueba de ejecución. |
| G-07 / medio | Proveedor de IA conserva contenido sensible o recibe demasiados datos | Prompt omite placa/VIN; OpenAI recibe `store:false`; `ai_executions` guarda metadatos | **Abierto.** Mantenedor: términos, residencia, retención, aviso y minimización de turnos/documentos. |
| G-08 / medio | Identificación enviada a Hacienda aparece en logs o caché más tiempo del previsto | Solo administrador; caché en memoria con TTL 24 h y sin tabla SQL | **Parcial.** Mantenedor: probar expiración y redacción de logs en despliegue. |
| G-09 / medio | Abuso de IA o consulta registral causa costo excesivo | Chat limita por IP/cuenta; AG-09 8/h; placa 10/h | **Abierto.** Mantenedor: cuotas compartidas entre instancias, alertas y presupuesto antes de escalar. |
| G-10 / alto | Restauración posterior a migración pierde escrituras nuevas | Comparación campo a campo; MySQL histórico; TLS y rol limitado | **Abierto.** Mantenedor: respaldo alojado, restauración ensayada y RPO/RTO; no tratar MySQL como réplica actual. |

Actualizar al cambiar proveedor, permiso, dato, API externa o uso público. Un riesgo se cierra solo con prueba y responsable. Prioridad para clientes reales: G-03, G-04, G-06 y G-10. El [inventario](inventario-de-datos.md) describe los datos afectados.
