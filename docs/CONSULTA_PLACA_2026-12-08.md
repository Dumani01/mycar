# Consulta de placa y propietario registral

Implementación inicial: POST /api/plates/lookup, autenticación de propietario, encabezado de escritura, 10 intentos por cuenta/hora y respuesta no-store. El servidor consulta únicamente el endpoint fijo de Egobytes, proveedor independiente, con tiempo máximo de 7 segundos y sin seguir redirecciones.

Configurar MYCAR_PLATE_API_KEY en backend/.env (ignorado por Git) y reiniciar la API. La cuenta contratada debe habilitar nombres de propietarios. No enviar claves por chat. No se contrató un proveedor ni se efectuaron consultas reales de placas durante esta implementación.

La interfaz permite consultar explícitamente, muestra nombres, fuente, fecha y respuesta parcial; sugiere marca, modelo y año. Identificaciones y domicilios no se devuelven. El resultado se descarta al cambiar placa/cerrar formulario. No se persiste el nombre ni se incorpora al marketplace. Registrar un vehículo asocia la ficha a la cuenta autenticada: no acredita titularidad legal. Sin clave o ante fallo, continúa el ingreso manual.

Referencia de contrato consultada: https://rnp.egobytes.com/docs . El proveedor no es el Registro Nacional ni emite aquí una certificación. Pendiente: acceso autorizado, confirmar cobertura/condiciones del proveedor y verificar consultas reales con una placa autorizada antes de habilitar el servicio al público. Los límites son por proceso, no distribuidos.

Validación: pruebas de adaptación/minimización, falta de clave, formatos, discrepancia de placa, autenticación, roles, encabezado y cuota. UI con respuestas controladas y sesiones MySQL reales en 1440/390, claro/oscuro; no acredita datos registrales reales.

## Activación local 8/12/2026

Credencial creada con confirmación del titular y guardada exclusivamente en backend/.env ignorado. API reiniciada. Prueba directa del sandbox DEMO001: HTTP 200, ficha y nombres de prueba presentes, cobrada=false. Esto valida autenticación y contrato de prueba, no una placa real ni exactitud registral. Pendiente comprobar una placa real autorizada y disponibilidad/cobertura en producción. No se subieron claves ni respuestas con datos personales.
