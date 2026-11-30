# MyCar créditos visuales

## Fotografía incluida

- Toyota Corolla L 2022 en Classic Silver Metallic.
- Autor: Elise240SX.
- Licencia: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- Fuente: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:2022_Toyota_Corolla_L_in_Classic_Silver_Metallic,_Front_Right,_03-20-2022.jpg).
- Archivo local: `frontend/src/assets/corolla-2022.jpg`, miniatura de 960 × 530 px obtenida mediante la API. Se presenta sin recorte ni edición, con escalado de visualización.

La fotografía es una referencia del modelo; no es una imagen del vehículo de un propietario real. Las fotos que el usuario elija mediante la búsqueda conservan sus propios metadatos de autor, licencia y página de origen. El buscador filtra JPEG, PNG y WebP con licencias CC BY, CC BY-SA, CC0 o dominio público reconocidas y con autor identificado. La elección final permite revisar el título y la fuente; los resultados no garantizan coincidencia exacta de año o acabado.

## Componentes facilitados por el usuario

- LiquidCollar, `border-chrome-ring.tsx`: adaptado a dorado y al CSS del proyecto, conservando el shader y sus estados de movimiento y alternativa sin WebGL.
- HandoffBeam, `handoff-beam.tsx`: adaptado a negro/dorado; las utilidades ausentes del adjunto se implementaron localmente. Utiliza Canvas 2D. Se conecta a escritura, preparación y llegada de respuesta; no implica captura de audio.
- Ruixen Gradient Footer: estructura original conservada, colores sustituidos por tokens dorados/negros y soporte de contenedor para reutilizarlo dentro del chat. Inspiración declarada en el código original: Dia Browser.
- Static Mesh Gradient: shader facilitado por el usuario, adaptado de [Paper Shaders](https://shaders.paper.design/static-mesh-gradient). Licencia Apache-2.0 incluida en `licenses/PAPER_SHADERS_LICENSE.txt`. El fragment shader se conserva y la integración configura colores y movimiento para MyCar.

## Herramienta de revisión

Impeccable v4.11.1, de [pbakaus/impeccable](https://github.com/pbakaus/impeccable), instalado mediante el instalador de skills en `.agents/skills/impeccable/`. Repositorio declarado Apache-2.0. La instalación no otorga acceso global ni permisos adicionales al proyecto.
