# MyCar — inventario de datos

**Corte:** 13 de diciembre de 2026. Inventario técnico inicial basado en el código y el esquema PostgreSQL del repositorio. No equivale a una evaluación legal ni confirma un despliegue público. Alimenta los ADR [0001](../adr/0001-modelo-y-proveedor-de-ia.md), [0002](../adr/0002-que-decide-la-ia.md) y [0003](../adr/0003-donde-viven-los-datos.md).

MyCar usa el esquema privado `mycar` en Supabase PostgreSQL a través de Express y una cuenta limitada. Conserva identidad propia, sin Supabase Auth. El aislamiento entre propietarios depende de la autorización del servidor; RLS habilitada no la sustituye. Ver [migración](../MIGRACION_SUPABASE_2026-12-09.md) y [diccionario](../DER_DICCIONARIO_POSTGRESQL_2026-12-12.md).

| Grupo y ubicación | Datos / procedencia | Uso y acceso | Salida o exposición | Conservación y estado |
| --- | --- | --- | --- | --- |
| `users`, `user_roles`, `auth_sessions` | Nombre, correo, teléfono, hash de contraseña, roles y sesiones; registro y administración | Autenticar y autorizar propietario, mecánico y administrador | La API consulta PostgreSQL; el navegador recibe datos de sesión autorizados | Sin purga por edad documentada; tokens de recuperación separados y con caducidad. |
| `policy_versions`, `consents` | Texto/versiones de términos y privacidad, usuario y fecha de aceptación | Probar qué aceptó la cuenta | Base privada | Plazo por definir; no hay purga automática. Ver `backend/auth.mjs`. |
| `vehicles`, `mileage_readings` | Placa, marca, modelo, año, VIN, mercado, versión, kilometraje y titular interno; declaración/consultas | Garaje, citas e historial autorizados | VIN a vPIC si se solicita; placa a proveedor configurado si se solicita | Regla de 12 meses desde último servicio cerrado, sin excepciones ni borrado activo. |
| `/api/plates/lookup` | Datos del vehículo y, si el proveedor los entrega, titulares e historial | Revisar la ficha, no verificar la titularidad del consultante | Placa a proveedor externo; respuesta al usuario autenticado | `no-store`; no se identificó tabla de nombres registrales. Permiso y disponibilidad real sin acreditar. |
| Taller: solicitudes, citas, presupuestos, órdenes, historial, notificaciones | Síntomas, horario, costos, trabajos, observaciones; usuarios/taller | Servicio con permisos por rol | API y base privadas; historial autorizado puede entrar al contexto de IA | Mismo plazo de negocio; no hay purga implementada. |
| CRM y reportes | Contactos, notas, tareas, descripciones de fallos | Administración y soporte | Personal autorizado | Texto libre puede contener datos incidentales; plazo y minimización pendientes. |
| `marketplace_listings`, `marketplace_photos` | Descripción, ubicación, precio, contacto elegido y fotos del vendedor | Publicar anuncios | Anuncios publicados, foto y contacto elegido visibles al público | Fotos reencodeadas a WebP sin EXIF/XMP/GPS; vencimiento y retiro por antigüedad pendientes. |
| `ai_executions`; contexto de llamada | Agente, usuario, proveedor, modelo, estado/error; mensaje, hasta ocho turnos, vehículo y fragmentos autorizados | Asistencia automotriz y control de uso | Contenido necesario a OpenAI o Gemini si hay clave; OpenAI recibe `store:false` | La tabla guarda metadatos, no texto del chat. Sin purga de metadatos; `store:false` no demuestra conservación nula del proveedor. |
| `rag_documents`, `rag_chunks`, `rag_retrievals` | Fuentes administradas, fragmentos, hash SHA-256 de consulta e IDs | Evidencia aprobada de cobertura exacta | Fragmentos pueden entrar al prompt AG-01/AG-09 | Hash no anonimiza preguntas previsibles; purga pendiente. |
| `privacy_requests`, `audit_events`, `integration_logs` | Solicitudes, decisiones, actor, fecha, resultado de integración | Revisión humana y trazabilidad | Administración autorizada | Resolver una solicitud no exporta, rectifica ni borra; falta procedimiento operativo. |
| Caché de Hacienda | Identificación tributaria, ficha y tasa USD/CRC | Consulta administrativa y orientación cambiaria | Identificación a `api.hacienda.go.cr` solo por solicitud | Ficha hasta 24 h; 404 hasta 1 h; tasa hasta 6 h; no se escribe en SQL. Ver [integración](../HACIENDA_API.md). |

## Regla y vacíos

Bernny fijó **12 meses desde el cierre del último servicio** para datos personales e historial. No se ha definido qué ocurre con cuentas sin servicios, anuncios, consentimientos, auditoría, copias ni obligaciones que justifiquen excepciones. No activar borrado automático con esta sola regla. El administrador atiende solicitudes en la aplicación; la persona legalmente responsable del tratamiento debe identificarse antes del uso público. El material del curso menciona Ley 8968 como referencia para revisión, sin que este inventario afirme cumplimiento.

Actualizar este inventario ante cambios de proveedor, campos, finalidad, destinatario, permiso, almacenamiento o plazo; anotar responsable y evidencia de la revisión.
