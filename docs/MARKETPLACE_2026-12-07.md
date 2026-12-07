# Marketplace MyCar — 7/12/2026

## Contrato de interfaz
Modo Operate: catálogo exclusivo de vehículos, inspirado en la cuadrícula de fotos, precios, ubicación y filtros de Facebook Marketplace. Extensión de la dirección aprobada en AGENTS.md: negro/dorado, ambos temas, tipografía del sistema, Navbar2 y dock negro fijo. Filtros laterales en escritorio, apilados y desplegables en móvil. No se reemplaza la identidad existente.

## Implementado en local
Navegación Marketplace; catálogo público paginado con búsqueda, marca, año, moneda, rango y orden de precio. Comparar precios requiere seleccionar CRC o USD. El propietario prepara un borrador desde su vehículo registrado; del garaje se copian marca, modelo y año. Kilometraje declarado es optativo. Placa, VIN, cuenta, mercado/versión e historial privado no se incluyen en la respuesta pública.

Ficha editable en borrador/pausa, seis fotos propias, vista previa y confirmación explícita de datos/contacto antes de publicar. Estados publicado, pausado, vendido y retirado con auditoría UTC. Vendido y retirado son terminales; existe un anuncio por vehículo. No hay relanzamiento automático, pagos, mensajería interna, difusión a Facebook ni despliegue público.

Fotos JPEG/PNG/WebP de hasta 5 MB y 20 megapíxeles: firma y decodificación, límites de procesamiento, salida WebP de hasta 1600×1200 sin metadatos EXIF/XMP/GPS. Esto no oculta información visible en una foto; el titular revisa su contenido. Las fotos del garaje que son referencias no se publican automáticamente. Al pausar/finalizar se bloquean ficha y fotos públicas en nuevas solicitudes; no se pueden recuperar copias que alguien ya guardó.

Autorización del titular y cookie/CSRF, texto literal escapado, consultas parametrizadas, control de revisión contra ediciones antiguas, reintentos idempotentes y límites. Hasta cinco anuncios nuevos por cuenta/24h (SQL); otros límites por proceso, no distribuidos. Publicar una cuenta de propietario no acredita la titularidad registral del vehículo. Moderación y denuncias específicas del marketplace siguen pendientes antes de apertura pública; existe reporte general de problemas autenticado.

## Esquema y evidencia
012 aplicada mediante Workbench tras ensayo aislado. Base habitual: 36 tablas, 310 campos, 62 FK y 60 CHECK. MYCAR_MARKETPLACE_ENABLED=true solo en configuración local ignorada. Las fotos se conservan como BLOB en MySQL; respaldo usa --hex-blob y compara filas restauradas.

- recovery1796656069871 PASS: instalación 001–012, pruebas de módulos, respaldo/restauración y comparación de filas incluidas fotos.
- market1796656353312 PASS API/MySQL habitual: titularidad, CSRF, privacidad, precio exacto, borrador oculto, publicar/pausar/vendido, revisión antigua, fotos e idempotencia.
- marketui1796671111242 PASS: cuatro recorridos reales en 1440/390, oscuro/claro, fallo conserva borrador, foto/vista previa/publicación, catálogo/detalle y pausa/vendido; sin errores JS ni overflow de detalle. Ocho capturas en docs/qa/marketplace (ignoradas por Git).
- 59 pruebas y build PASS. Aviso conocido de bundle >500kB. Detector Impeccable de cambios sin hallazgos; revisión visual independiente al alcance del incremento.

Fixtures QA explícitos, no ventas reales; anuncios de prueba quedan vendidos/ocultos al finalizar. La foto de QA usa la referencia Corolla ya presente en el repositorio. No se publicaron vehículos del usuario.

## Pendientes
Moderación/denuncias específicas, política de conservación de fotos y anuncios, ampliación de filtros técnicos, favoritos/mensajería si se aprueban, almacenamiento para escala, pruebas de dispositivo físico y revisión global de accesibilidad. El despliegue conserva la fase 4.3 separada. La versión local no acredita operación productiva.

Revisión final independiente: ship al alcance de dos correcciones, filtros móviles cerrados inicialmente y contraste oscuro de acciones en tema claro. Recapturas válidas; no es auditoría global.
