# Recuperación de acceso

6 de diciembre de 2026, Costa Rica. Incremento de la fase 2.2 implementado y verificado en local. **La entrega a una bandeja externa sigue pendiente: no hay credenciales SMTP configuradas.** La fase permanece En curso.

## Comportamiento

Desde Acceder → ¿Olvidaste tu contraseña? se consulta la disponibilidad del servicio. Si falta configuración se explica y no se muestra un envío ficticio. Un error de consulta permite reintentar. Con correo configurado, la API acepta la solicitud con el mismo mensaje para cuentas existentes, desconocidas o inactivas.

El servidor genera 32 bytes aleatorios y guarda únicamente SHA-256 en la tabla existente `password_reset_tokens`. Caduca a los 20 minutos, solo vale el enlace más reciente y el uso es único incluso con dos intentos simultáneos. No se agregó una migración. Las consultas y fechas son parametrizadas y UTC explícitas.

El enlace usa un origen fijo configurado, nunca la cabecera Host. El token va en el fragmento, que no se envía al servidor al abrir la página, y se retira de la dirección al cargar; permanece en memoria, sin localStorage/sessionStorage. También funciona en la misma pestaña. La página y API usan `no-referrer`; la API responde `no-store`.

La contraseña mantiene la política de 12 caracteres y hasta 72 bytes, bcrypt 12 y rechazo de la contraseña actual. Al restablecer se invalidan todos los enlaces pendientes y sesiones SQL anteriores, se limpia la cookie y se exige iniciar sesión. Otro propietario conserva su sesión. Se intenta entregar una confirmación sin incluir contraseña ni token.

## Configuración pendiente

Completar solo en `backend/.env`, ignorado por Git:

- `MYCAR_PUBLIC_ORIGIN`: origen público HTTPS, sin ruta, credenciales ni parámetros. HTTP solo en loopback de desarrollo y fuera de producción.
- `SMTP_HOST`, `SMTP_PORT` (587 o 465), `SMTP_USER`, `SMTP_PASSWORD` y `SMTP_FROM` autorizado por el proveedor.

Nodemailer exige TLS, valida certificados por defecto, desactiva acceso a archivos/URL y logs del protocolo, y limita tiempos de conexión. El transporte de prueba usa memoria; no crea un servicio de correo público ni cambia cuentas de terceros. El envío en segundo plano evita que la respuesta revele una cuenta por la duración de SMTP. Tiene un máximo de 20 operaciones concurrentes; no es una cola durable. Si el proceso se detiene, puede ser necesario pedir otro enlace. Si SMTP falla, el token de esa entrega se invalida y se registra solo un mensaje genérico.

Las cuotas son por proceso: 20 solicitudes por IP/15 minutos y tres por correo normalizado/hora; restablecimiento limitado por IP. Se aplican igual a cuentas desconocidas y se recuperan al vencer. El despliegue con varias instancias necesita un limitador compartido y una cola durable; siguen en la fase de despliegue.

## Evidencia

- `npm test`: **50/50 PASS**; `npm run build`: PASS (persiste el aviso de tamaño del bundle).
- `npm run verify:recovery-api`: **recovery1796608738163 PASS** sobre MySQL real. Expiración, reemplazo, uso concurrente único, validación, cambio autenticado que invalida enlaces, revocación e independencia del segundo propietario. Un fallo de correo provocado invalida su token sin variar la respuesta pública.
- `npm run verify:recovery-ui`: **recoveryui1796609941236 PASS**, cuatro recorridos en 390/1440 px y claro/oscuro, sin desbordamiento ni errores JS. Solicitud, confirmación de contraseña, persistencia del formulario al equivocarse, nuevo login, rechazo de enlace reutilizado, error de consulta/reintento y estado sin correo configurado.
- [Resultado y ocho capturas](evidence/recovery-2026-12-06/result.json). Solo cuentas QA nuevas; no se cambian contraseñas personales.
- Impeccable: detector estático sin hallazgos en el cambio; inspección de capturas. No acredita auditoría integral de accesibilidad ni teléfono físico.

El correo QA se genera mediante transporte de memoria de Nodemailer. Queda por validar conexión SMTP, remitente y recepción externa antes de marcar el criterio completo de recuperación. Las pruebas de acceso por los tres roles de `FLUJO_COMPLETO_UI_2026-12-06.md` complementan esta evidencia; no convierten todo registro, perfil o personal en un módulo terminado.

Referencias: [OWASP, Forgot Password](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html) y [SMTP de Nodemailer](https://nodemailer.com/smtp), consultadas el 6/12/2026.

## Actualización del 7/12

Bernny eligió Microsoft 365 del taller. OAuth delegado y renovación en memoria preparados, con 53 pruebas vigentes. Falta cuenta/autorización y entrega externa. La ruta actual de configuración está en [correo Microsoft](MICROSOFT_CORREO_2026-12-07.md); la lista SMTP con contraseña de este corte histórico se aplica solo al transporte genérico.
