# Correo del taller con Microsoft 365

7 de diciembre de 2026, Costa Rica. Bernny confirmó **una cuenta Microsoft 365 del taller**, no una cuenta personal. Preparación implementada; **no se ha autorizado una cuenta ni verificado una entrega externa**. La fase 2.2 sigue En curso.

## Implementado

`SMTP_AUTH_MODE=microsoft-oauth2` utiliza Nodemailer con XOAUTH2, SMTP `smtp.office365.com:587`, STARTTLS obligatorio y TLS 1.2 como mínimo. El proveedor solo obtiene tokens desde el endpoint fijo de Microsoft; no admite URL arbitraria. El usuario autenticado y el remitente deben coincidir. Este modo no usa `SMTP_PASSWORD` ni hace fallback a contraseña.

El proveedor recibe un refresh token ya autorizado, solicita tokens de acceso con el permiso de envío SMTP y `offline_access`, comparte renovaciones concurrentes y conserva la nueva versión del refresh token en memoria. Rechaza usuario distinto, respuestas inválidas y autorizaciones fallidas con mensajes sin secretos. No registra tokens ni respuestas OAuth.

El cache y la rotación son por proceso. No hay almacén durable de tokens rotados ni coordinación entre instancias; al reiniciar puede necesitarse renovar la autorización local. Resolver esto forma parte de la preparación productiva. La existencia de las variables no acredita autenticación o entrega.

## Configuración que requiere al titular o administrador

1. Disponer del buzón real del taller y una aplicación registrada/autorizada en Microsoft Entra para OAuth delegado. El alcance SMTP es `https://outlook.office.com/SMTP.Send`; `offline_access` permite obtener un refresh token. El titular realiza el acceso y consentimiento mediante el flujo oficial; este incremento no crea aplicaciones, credenciales ni permisos en su cuenta. [Autenticación OAuth de Microsoft](https://learn.microsoft.com/en-us/exchange/client-developer/legacy-protocols/how-to-authenticate-an-imap-pop-smtp-application-by-using-oauth).
2. Guardar exclusivamente en `backend/.env`: `SMTP_HOST=smtp.office365.com`, `SMTP_PORT=587`, `SMTP_AUTH_MODE=microsoft-oauth2`, `SMTP_USER` y `SMTP_FROM` con el mismo buzón, `MICROSOFT_TENANT_ID` de la organización (o `organizations`), `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_REFRESH_TOKEN` y `MYCAR_PUBLIC_ORIGIN`. No enviarlos por chat ni añadirlos a Trello/Git. No se ha recibido aún el buzón o la configuración Entra.
3. Ejecutar `npm run verify:mail` para comprobar conexión y autenticación sin enviar mensajes. Después reiniciar la API y solicitar una recuperación desde MyCar para comprobar recepción, enlace, restablecimiento y confirmación en un buzón controlado. El proveedor puede requerir revisión administrativa de sus políticas SMTP; no se modifican ni se desactivan protecciones desde este código. [SMTP AUTH de Exchange Online](https://learn.microsoft.com/en-us/exchange/clients-and-mobile-in-exchange-online/authenticated-client-smtp-submission).

`verify()` solo comprueba conectividad y autenticación; la aceptación del remitente y la llegada al destinatario requieren un envío real. [Documentación de Nodemailer](https://nodemailer.com/smtp).

## Evidencia local

La suite pasa **53/53 pruebas**, incluidas renovación compartida, vencimiento, renovación forzada por rechazo, rotación en memoria, bloqueo de usuario/host/remitente distintos y ausencia de fallback a contraseña. La recuperación del 6/12 mantiene su evidencia de MySQL y cuatro recorridos UI con transporte de memoria. No se atribuye a esas pruebas una entrega Microsoft real.

`npm run verify:mail` informa configuración incompleta y termina con código 2 mientras falten datos; no intenta enviar correo. No se ha creado una credencial ni se ha aceptado un consentimiento de terceros.

Las referencias Microsoft y [OAuth2 de Nodemailer](https://nodemailer.com/smtp/oauth2) se consultaron el 7/12/2026. La integración se orienta a OAuth; los cambios de calendario de autenticación básica no se usan como prueba de que un buzón esté configurado.
