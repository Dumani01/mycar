# Verificación visual del garaje autenticado

4 de diciembre de 2026. Ejecución visual1796417791340: PASS, Chrome headless mediante Playwright sobre la página local 5173 y API/MySQL reales. No equivale a una prueba en un móvil físico ni a la auditoría completa del taller.

## Comprobado

- Cuenta QA de propietario y cookie de sesión real, restaurada al recargar.
- Garaje y foto de Commons previamente guardados en MySQL, con créditos visibles.
- Render a 1440 y 390 px, oscuro y claro; sin desbordamiento horizontal del documento.
- Formulario de kilometraje: actualización de 12000 a 13000 km usando el botón de la página; dato conservado al recargar.
- Selector de foto: selección desde el botón de la página, validación en servidor y foto conservada al recargar.
- El mensaje de sesión identifica datos del servidor; el propietario autenticado inicia en su garaje.

Capturas: `docs/evidence/garage-2026-12-04/`. Se esperó a decodificar la imagen antes de capturar. Se corrigió el selector del verificador para el formato numérico del navegador, sin cambiar el formato visible de la app.

## Reproducir

Iniciar API con `backend/.env` configurado y MySQL activo; iniciar Vite en 5173. Con Chrome instalado y dependencias del proyecto, ejecutar `npm run verify:garage-ui`.

La prueba crea una cuenta example.test y registros QA nuevos. Solo se usa en desarrollo local. No se exportan ni publican sus contraseñas. Las capturas nuevas quedan en `docs/qa`, excluido de Git.

## Límites

Pendientes: recorrido visual integral de citas/presupuestos/órdenes por todos los roles, recuperación de cuenta, teclado y contraste exhaustivos, dispositivo físico y fuentes preventivas por modelo. Las etiquetas doradas sobre tema claro requieren revisar contraste en la auditoría global; esta comprobación no acredita conformidad WCAG completa.
