# Accesibilidad de las pantallas públicas — fase 4.1

**Fecha:** 14 de diciembre de 2026. **Estado:** avance parcial; la fase 4.1 permanece abierta.

`npm run verify:public-a11y` requiere Chrome instalado y la aplicación local en `http://127.0.0.1:5173/` (o `MYCAR_BASE_URL`). Comprueba con axe-core y Chrome automatizado bienvenida, acceso, registro, documento legal y 404 en 390 y 1280 px. También detecta desbordamiento horizontal con tamaño de texto normal y aumentado al 200 %, verifica que el documento legal reciba el foco al abrirse y comprueba que la animación 404 se oculte con movimiento reducido. La ampliación se simula cambiando el tamaño raíz del texto; no equivale a probar el zoom real de todos los navegadores.

**Resultado del corte:** 10/10 pantallas y anchos sin violaciones detectadas por axe ni desbordamiento. `npm test`: 77/77; `npm run build`: PASS. Se corrigieron el landmark principal del registro, el foco inicial y retorno del documento legal, su región desplazable, y el contraste del botón 404. El título 404 se separó de la animación para evitar solapamiento con texto al 200 %. El botón 404 conserva un área de 44 px y funciona por teclado.

**Límites:** axe no sustituye una prueba manual con lector de pantalla. Faltan zoom, contraste manual de todos los estados, teclado y recorridos por rol, dispositivo físico y seguridad de producción. No se marcaron los criterios globales de la tarjeta 4.1 como completos.
