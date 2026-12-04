# Verificación de identidad: cambio de contraseña

4/12/2026. Incremento de fase 2.2; la fase permanece abierta porque falta recuperación por correo y el recorrido completo de permisos de todos los roles.

## Implementado

`POST /api/auth/password` requiere sesión, cabecera de escritura del mismo origen cuando usa cookie, contraseña actual correcta y nueva contraseña distinta con al menos 12 caracteres y máximo 72 bytes. Actualiza bcrypt dentro de una transacción y consume enlaces de recuperación pendientes. Limita a cinco intentos por cuenta en 15 minutos por proceso; no es un límite distribuido.

Los JWT ahora incluyen una huella HMAC de la credencial almacenada. Cada petición autenticada comprueba la huella vigente; cambiar la contraseña invalida los JWT anteriores de esa cuenta sin publicar el hash bcrypt. El cambio vence también la cookie local. Este despliegue requiere volver a iniciar sesión con tokens emitidos antes de incorporar la huella.

Mi cuenta incorpora el formulario con confirmación, errores y estado de envío; conserva el contenido si hay error y vuelve al acceso tras guardar. Se mantiene la paleta y los controles existentes.

## Evidencia

- Ensayo aislado `recovery1796422152058`: flujo API/MySQL PASS, incluida contraseña actual incorrecta (401), contraseña corta (400), cambio válido (204), sesión anterior rechazada (401), clave anterior rechazada y acceso con la nueva. Datos del ensayo restaurados sin diferencias.
- `npm run verify:password-ui`: Chrome headless, API y MySQL real, cuenta QA nueva. Cuatro capturas: 1440/390 px y claro/oscuro, sin desbordamiento horizontal. Confirmación desigual y contraseña actual errónea muestran errores; los campos se conservan; cambio válido vuelve al login; login desde UI con la nueva contraseña funciona. Capturas en `docs/evidence/password-2026-12-04/`.
- Suite existente: 34 pruebas PASS y compilación PASS. Impeccable detect no encontró incidencias mecánicas; no constituye una auditoría completa de accesibilidad.

## Reproducir y límites

Construir con `npm run build`, configurar `backend/.env` local y ejecutar `npm run verify:password-ui`. El script inicia su propia API sobre un puerto libre sirviendo el build; no cambia la API habitual. Crea y conserva una cuenta QA, exclusivamente para desarrollo.

La recuperación de acceso por correo sigue pendiente; no se debe ofrecer como operativa hasta configurar el transporte y probar expiración, uso único y entrega. Tampoco están cerrados el recorrido visual completo de administrador/mecánico ni la auditoría de sesiones por todos los roles. Las capturas provienen de emulación, no de un teléfono físico.
