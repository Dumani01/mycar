from pathlib import Path
import re
from datetime import date
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

ROOT = Path(__file__).resolve().parent
req = (ROOT / 'MYCAR_REQUISITOS.md').read_text(encoding='utf-8')
out = ROOT / 'MyCar_Anteproyecto_FWD_2026.docx'
d = Document()
sec = d.sections[0]
sec.page_width, sec.page_height = Inches(8.5), Inches(11)
sec.top_margin = sec.bottom_margin = Inches(.72)
sec.left_margin = sec.right_margin = Inches(.78)
sec.header_distance = sec.footer_distance = Inches(.35)

styles = d.styles
styles['Normal'].font.name = 'Aptos'
styles['Normal'].font.size = Pt(10.5)
styles['Normal'].paragraph_format.space_after = Pt(5)
styles['Normal'].paragraph_format.line_spacing = 1.12
for s, size, color in [('Title',23,'101013'),('Heading 1',15,'101013'),('Heading 2',12,'5D4611')]:
    st=styles[s]; st.font.name='Aptos Display'; st.font.size=Pt(size); st.font.bold=True; st.font.color.rgb=RGBColor.from_string(color)
    st.paragraph_format.space_before=Pt(14 if s!='Title' else 0)
    st.paragraph_format.space_after=Pt(6)

def p(t='', style=None): return d.add_paragraph(t, style)
def h(t, level=1): d.add_heading(t, level)
def shade(cell, fill):
    tcPr=cell._tc.get_or_add_tcPr(); sh=OxmlElement('w:shd'); sh.set(qn('w:fill'),fill); tcPr.append(sh)
def table(headers, rows, widths=None):
    t=d.add_table(rows=1, cols=len(headers)); t.alignment=WD_TABLE_ALIGNMENT.CENTER; t.autofit=False
    for i,x in enumerate(headers):
        c=t.rows[0].cells[i]; c.text=str(x); shade(c,'26262B')
        for run in c.paragraphs[0].runs: run.font.color.rgb=RGBColor(255,255,255); run.font.bold=True; run.font.size=Pt(8)
    for j,row in enumerate(rows):
        cells=t.add_row().cells
        for i,x in enumerate(row):
            cells[i].text=str(x); cells[i].vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
            if j%2: shade(cells[i],'F4F4F4')
            for para in cells[i].paragraphs:
                para.paragraph_format.space_after=Pt(2)
                for run in para.runs: run.font.size=Pt(8)
    if widths:
        for row in t.rows:
            for c,w in zip(row.cells,widths): c.width=Inches(w)
    d.add_paragraph().paragraph_format.space_after=Pt(1)
    return t
def mdrows(heading):
    section=req.split(heading,1)[1].split('\n## ',1)[0]
    return [[v.strip() for v in line.strip('|').split('|')] for line in section.splitlines() if line.startswith('|') and not re.match(r'^\|\s*[-: ]+\|',line)]

title=d.add_paragraph(style='Title'); title.add_run('MyCar Sistema inteligente de gestión y mantenimiento automotriz')
p('Anteproyecto para el Proyecto Final Full Stack de FWD Costa Rica')
p('Estudiante: Bernny Dumani Vásquez [verificar nombre completo]')
p('Grupo: [completar]    Profesor: [completar]')
p('Fecha: 29 de noviembre de 2026    Versión: borrador para revisión')
p('Este documento planifica una solución para un solo taller mecánico. La interfaz local existente sirve de base visual; la base de datos, la autenticación productiva y las integraciones indicadas aquí son trabajo previsto.')
d.add_page_break()
h('Índice')
for i,x in enumerate(['Introducción','Desarrollo de la solución','Objetivos','Requerimientos','Historias de usuario','Mockups y cobertura de pantallas','Libro de marca','Cronograma y avances','Alcance y estado actual','Fuentes'],1): p(f'{i}. {x}')
p('La numeración coincide con los apartados del documento. Word puede actualizar la paginación de este índice al cerrar la versión de entrega.')

h('1 Introducción')
p('MyCar propone ordenar la relación entre un taller mecánico y los propietarios que atiende. Hoy la información de vehículos, solicitudes, citas, presupuestos y trabajos puede quedar dispersa entre mensajes y registros separados. Eso dificulta saber qué se aprobó, quién ejecuta cada trabajo y qué mantenimiento recibió un automóvil.')
p('El sistema centralizará el recorrido desde el registro del vehículo hasta el cierre del servicio y la consulta del historial. Está dirigido a propietarios, mecánicos y administradores de un único taller. La inteligencia artificial ayudará a interpretar información y redactar propuestas, pero las decisiones de precio, autorización y cierre permanecerán bajo control de personas y reglas del servidor.')

h('2 Desarrollo de la solución')
h('2.1 Flujo y roles',2)
p('El propietario registra su vehículo y kilometraje declarado, solicita una visita y consulta el estado de su solicitud. El administrador confirma la agenda, prepara un presupuesto con precios del catálogo y, tras la aprobación del propietario, asigna una orden. El mecánico documenta checklist y observaciones en las órdenes que le corresponden. El cierre autorizado genera historial y notificación.')
table(['Rol','Responsabilidad y límites'],[
('Propietario','Gestionar sus vehículos, solicitudes, decisiones sobre presupuestos, historial, cuenta y privacidad; solo información propia.'),
('Mecánico','Consultar órdenes asignadas y documentar ejecución; sin acceso indiscriminado a otros clientes ni cambios arbitrarios de precios.'),
('Administrador','Gestionar personal, agenda, catálogo, presupuestos, asignaciones, cierres, indicadores y bitácoras.')],[1.3,5.5])
h('2.2 Módulos y datos',2)
p('Los módulos son cuenta y permisos; vehículos y kilometraje; solicitudes y citas; catálogo y presupuestos; órdenes y checklist; historial y recordatorios; centro de IA; administración y reportes; privacidad y baja. El modelo SQL preliminar contempla usuarios, roles, usuarios_roles, vehículos, kilometrajes, solicitudes, citas, tipos_servicio, presupuestos, partidas, órdenes, checklist, historial, notificaciones, ejecuciones de IA, integraciones, consentimientos y solicitudes de eliminación. El diagrama entidad relación y el diccionario de datos cerrarán llaves, cardinalidades y normalización a tercera forma normal.')
h('2.3 Arquitectura e integraciones',2)
p('El frontend usa React, Vite y TypeScript. El backend previsto usa Node.js y Express por rutas, controladores, modelos, servicios y middlewares; la persistencia principal será SQL relacional. El acceso usará contraseñas con bcrypt, JWT con expiración y autorización de rol y titularidad en el servidor. Las claves se mantendrán en variables de entorno. Las pruebas cubrirán validación, permisos, transiciones y servicios externos con respuestas simuladas.')
p('La API NHTSA vPIC sugerirá datos a partir del VIN, con corrección manual cuando falten datos. Tres workflows n8n cubrirán recordatorios preventivos, nuevas solicitudes y servicios cerrados; deberán exportarse y registrar ejecuciones. OBD-II se reserva como exploración de solo lectura y depende de hardware compatible: no es parte de la ruta crítica académica.')
h('2.4 Agentes de inteligencia artificial',2)
agents=[('AG-01','Asesor de mantenimiento','Propietario','Vehículo, km declarado e historial','Sugerencia; no diagnóstico'),('AG-02','Clasificador de solicitudes','Administrador','Texto de solicitud','Categoría y prioridad tentativa'),('AG-03','Asistente de presupuestos','Administrador','Catálogo y servicios','Borrador sin precios inventados'),('AG-04','Resumidor de historial','Propietario y mecánico autorizado','Órdenes permitidas','Resumen trazable'),('AG-05','Asistente automotriz','Propietario','Consulta y datos mínimos','Orientación general automotriz'),('AG-06','Planificador operativo','Administrador','Agenda, órdenes y capacidad','Propuesta sin asignar automáticamente'),('AG-07','Analista de taller','Administrador','Métricas agregadas','Tendencias sustentadas'),('AG-08','Auditor documental','Mecánico y administrador','Orden y documentos','Alertas de datos faltantes')]
table(['ID','Agente','Rol','Entrada','Salida controlada'],agents,[.55,1.2,1.2,1.8,2.05])
p('Cada agente tendrá servicio propio, entradas y salidas validadas, permiso y registro de ejecución. El proveedor generativo propuesto es Gemini desde el servidor; su conexión real aún debe comprobarse.')

h('3 Objetivos')
h('3.1 Objetivo general',2)
p('Desarrollar un sistema web full stack que gestione el servicio de un taller mecánico desde la solicitud del propietario hasta el historial del vehículo, con permisos por rol, asistencia de IA e integraciones trazables.')
h('3.2 Objetivos específicos',2)
for x in ['Diseñar interfaces responsivas para propietario, mecánico y administrador, con los estados de cada flujo y acceso a privacidad.','Modelar una base de datos SQL normalizada que relacione usuarios, vehículos, citas, presupuestos, órdenes e historial.','Implementar una API Express con autenticación, autorización y validación de las transiciones del servicio.','Integrar ocho agentes de IA con límites de rol, registro de uso y revisión humana en las decisiones sensibles.','Conectar la consulta VIN y tres automatizaciones n8n con manejo de fallos y evidencia de ejecución.','Verificar el recorrido completo y la protección de datos mediante pruebas y una demostración accesible.']: p('• '+x)

h('4 Requerimientos')
p('La matriz siguiente conserva los códigos del levantamiento MyCar. La prioridad P1 equivale a alta para el núcleo académico y P2 a baja para la extensión OBD-II. Los criterios detallados están en MYCAR_REQUISITOS.md.')
rf=mdrows('## Requisitos funcionales')[1:]
table(['Código','Nombre y descripción','Rol o módulo','Prioridad'],[[r[0],r[1],r[2],r[3].replace('P1','Alta').replace('P2','Baja')] for r in rf],[.55,4.15,1.35,.75])
rnf=mdrows('## Requisitos no funcionales')[1:]
table(['Código','Categoría','Descripción y criterio'],[[r[0],r[1],r[2]] for r in rnf],[.65,1.2,4.95])

h('5 Historias de usuario')
p('Las estimaciones son preliminares, en puntos de complejidad; se revisarán al cerrar el modelo y los estados del flujo. Cada criterio puede probarse desde la interfaz y la API.')
hus=mdrows('## Historias prioritarias y trazabilidad')[1:]
points=[5,3,3,5,3,5,3,3]
for i,r in enumerate(hus):
    h(f'{r[0]}  {r[1]}',2)
    p(f'Criterios de aceptación: {r[2]}. Prioridad: alta. Estimación preliminar: {points[i]} puntos. Requerimientos relacionados: {r[3]}.')

h('6 Mockups y cobertura de pantallas')
p('El enunciado exige mockups de todas las pantallas, incluidos los ocho agentes, la consulta de API externa, privacidad y baja, además de vistas principales de escritorio y móvil. La interfaz React ofrece una referencia navegable para los tres roles y el chat, pero no equivale a una colección completa de mockups aprobados. Los archivos visuales originales mencionados en el contexto de migración no se encontraron junto a este checkout; se dejan identificadas las láminas que deben producirse e insertar en la versión final.')
screens=[('Acceso','Login, registro, recuperación, nueva contraseña','Pendiente de láminas completas'),('Propietario','Resumen simple, garaje, vehículo, cita, presupuesto, historial','Referencia de interfaz local; faltan estados y láminas'),('Mecánico','Resumen, órdenes, checklist, observaciones','Referencia de interfaz local; faltan estados y láminas'),('Administrador','Resumen, agenda, catálogo, presupuestos, personal, reportes','Referencia de interfaz local; faltan estados y láminas'),('IA','Pantalla de AG-01 a AG-08 y chat automotriz','Chat local de referencia; ocho láminas pendientes'),('Integraciones','VIN NHTSA, notificaciones y errores','Pendiente'),('Cuenta y datos','Perfil, privacidad, términos, consentimiento, rectificación y baja','Pendiente'),('Responsive','Principales vistas anteriores en escritorio y móvil','Pendiente de revisión sistemática')]
table(['Grupo','Pantallas necesarias','Estado del material'],screens,[1.2,3.5,2.1])
p('Cada lámina final mostrará propósito, rol, navegación, estados de carga/vacío/error y la variante móvil cuando corresponda. El panel de propietario debe conservar la simplificación aprobada; los paneles de mecánico y administrador contienen mayor detalle operativo.')

h('7 Libro de marca')
h('7.1 Concepto',2)
p('MyCar se presenta como una herramienta cercana y clara para cuidar el vehículo y dar seguimiento al trabajo del taller. Su público son propietarios que necesitan entender el estado de su automóvil y personal del taller que necesita orden y trazabilidad. Valores propuestos: claridad, cuidado, responsabilidad y confianza. La misión y visión definitivas requieren revisión del estudiante antes de entrega.')
h('7.2 Identidad visual vigente',2)
p('La interfaz vigente usa negro profundo y superficies oscuras con acento dorado. Las referencias antiguas en azul y cian quedan como historial de diseño, no como paleta vigente. El isotipo solicitado debe representar un vehículo de forma minimalista y no utilizar la letra M. Hay un concepto generado, pero no se ha verificado como logo final integrado; por ello la retícula, versiones positiva y negativa, área de protección y tamaños mínimos quedan pendientes de aprobación.')
colors=[('Fondo','#09090B','9, 9, 11'),('Tarjeta','#101013','16, 16, 19'),('Superficie secundaria','#17171B','23, 23, 27'),('Dorado','#E3AF35','227, 175, 53'),('Texto claro','#FAFAFA','250, 250, 250'),('Texto secundario','#A1A1AA','161, 161, 170')]
def cmyk(hexv):
    rgb=[int(hexv[i:i+2],16)/255 for i in (1,3,5)]; k=1-max(rgb)
    if k>=1:return '0, 0, 0, 100'
    return ', '.join(str(round((1-v-k)/(1-k)*100)) for v in rgb)+f', {round(k*100)}'
table(['Uso','HEX','RGB','CMYK aprox.'],[(a,b,c,cmyk(b)) for a,b,c in colors],[2.1,1.2,1.4,2.1])
p('Tipografía: familia sans del sistema para interfaz, con pesos regular, medio y negrita; monoespaciada solo para códigos o datos técnicos. Iconos lineales y bordes redondeados; fotografía automotriz de referencia con crédito, fuente y licencia. La voz de marca usa lenguaje sencillo y distingue orientación de diagnóstico. Aplicaciones previstas: sitio, favicon, documento, redes y firma. No deformar el isotipo, cambiar el dorado por colores ajenos a la marca ni colocarlo sobre fondos de contraste insuficiente.')

h('8 Cronograma y avances')
p('Plan preliminar elaborado el 29 de noviembre. El enunciado oficial fija primer avance el jueves 3 de diciembre y segundo avance el miércoles 9 de diciembre de 2026. Las fechas posteriores se basan en el contexto previo y deben confirmarse con el docente. “Pendiente” describe el trabajo aún por evidenciar, no una promesa de finalización.')
schedule=[('30/11','Lunes','Auditar fuentes y repositorio','RF-01–23; HU-01–08','Inventario y baseline'),('01/12','Martes','Cerrar flujo y modelo SQL','RF-04–15; HU-01–07','DER preliminar'),('02/12','Miércoles','Completar mockups y marca','RF-16–17','Láminas y libro de marca'),('03/12','Jueves','Presentar primer avance','Según planificación','Anteproyecto y evidencia'),('04/12','Viernes','Identidad y permisos','RF-01–03; HU-01','API y pruebas'),('05/12','Sábado','Vehículos, solicitudes y agenda','RF-04–08; HU-01–03','Flujo persistido'),('06/12','Domingo','Presupuestos y decisiones','RF-09–11; HU-04–05','Flujo y pruebas'),('07/12','Lunes','Órdenes e historial','RF-12–15; HU-06–07','Cierre trazable'),('08/12','Martes','IA, VIN y automatizaciones','RF-06,17–20','Integraciones verificadas'),('09/12','Miércoles','Presentar segundo avance','Según planificación','Recorrido funcional'),('10/12','Jueves','Privacidad y gobierno','RF-21–22; HU-08','Políticas y pruebas'),('11/12','Viernes','Pruebas de permisos y accesibilidad','RNF-01–11','Reporte de pruebas'),('12/12','Sábado','Despliegue y documentación','RNF-09–10','URL y README'),('13/12','Domingo','Reserva para defectos','RF/RNF afectados','Correcciones'),('14/12','Lunes','Ensayo final y respaldo','Flujo completo','Evidencia final'),('15/12','Martes','Exposición prevista','Flujo completo','Demostración')]
table(['Fecha 2026','Día','Actividad','RF o HU','Entregable','Estado'],[(*r,'Pendiente') for r in schedule],[.72,.68,1.75,1.3,1.65,.7])
p('El alcance es amplio para este plazo. Al comparar avances reales contra este plan, se priorizará el flujo central, seguridad y requisitos obligatorios; cualquier ajuste se registrará en Trello y en el documento.')

h('9 Alcance y estado actual')
p('Se ha verificado una interfaz local React con navegación por roles, paneles, carrusel de vehículos, tema negro y dorado y acceso a MyCar AI. Existe una pasarela Express configurable para chat. Esto no demuestra autenticación y autorización productivas, SQL, ocho agentes conectados, VIN, los tres workflows n8n, hardware OBD-II o despliegue público. Las fotografías de vehículos son referencias, no imágenes de una unidad verificada. La extensión OBD-II requiere dispositivo compatible y queda fuera de la entrega principal si no puede probarse.')
p('Decisiones por cerrar: estados exactos de citas, presupuesto y orden; moneda e impuestos; vigencia de presupuestos; disponibilidad del taller; método de recuperación de acceso; conservación y supresión de datos; metas de rendimiento; datos de portada; mockups originales y logo final.')

h('10 Fuentes')
p('FWD Costa Rica, Proyecto Final Full Stack, enunciado oficial, noviembre de 2026, archivo adjunto Proyecto_Final_FullStack_FWD (1).docx. MyCar, CONTEXTO_MAESTRO_MYCAR.md, documento de continuidad. MyCar, MYCAR_REQUISITOS.md, matriz RF/RNF/HU. MyCar, PROMPT_MAESTRO_Y_PLAN_MYCAR.md, estado y plan del 29 de noviembre de 2026. Código local frontend y backend del checkout MyCar, revisado para distinguir interfaz de funcionalidad pendiente.')

footer=sec.footer.paragraphs[0]; footer.alignment=WD_ALIGN_PARAGRAPH.CENTER
footer.add_run('MyCar | Anteproyecto FWD | 29 noviembre 2026')
d.save(out)
print(out)
