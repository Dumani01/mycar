from pathlib import Path

from docx import Document
from docx.enum.section import WD_ORIENT, WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.text.paragraph import Paragraph
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "docs/entregables/MyCar_Anteproyecto_FWD_2026.docx"
OUTPUT = ROOT / "docs/entregables/MyCar_Anteproyecto_FWD_2026-12-12.docx"


STORIES = [
    {
        "heading": "HU-01 · Registro del vehículo",
        "story": "Como propietario, quiero registrar mi vehículo por placa o VIN, para mantener su ficha y solicitar servicios con datos claros.",
        "criteria": [
            "El formulario valida la categoría y normaliza la placa antes de guardar; la ficha queda vinculada a la cuenta autenticada.",
            "Cuando una consulta de fuente devuelve datos, la pantalla distingue lo consultado de lo declarado y permite corregir las sugerencias. Si la fuente falla o no encuentra la placa, permite completar la ficha manualmente e informa el resultado sin presentarlo como dato registral confirmado.",
            "El servidor rechaza la lectura o modificación por otra cuenta. Un resultado de sandbox o DEMO se identifica como tal y no se trata como respuesta oficial.",
        ],
        "meta": "Prioridad alta. Estimación preliminar: 5 puntos. Requisitos relacionados: RF-04–06, RNF-01 y RNF-06.",
    },
    {
        "heading": "HU-02 · Solicitud de cita",
        "story": "Como propietario, quiero solicitar una cita para mi vehículo, para reservar un espacio de servicio y conocer su estado.",
        "criteria": [
            "Selecciono un vehículo propio, un servicio del catálogo y una fecha y hora disponibles; la duración procede del servicio.",
            "El sistema usa un único puesto, bloquea el espacio solicitado durante 24 horas y rechaza solapamientos. La solicitud queda pendiente hasta que el administrador confirme; al vencer sin confirmación, deja de bloquear el puesto.",
            "Antes de la confirmación, puedo solicitar cancelación o cambio de fecha. El administrador decide y queda registrado quién tomó la decisión.",
        ],
        "meta": "Prioridad alta. Estimación preliminar: 3 puntos. Requisitos relacionados: RF-07–08 y RNF-01.",
    },
    {
        "heading": "HU-03 · Revisión de la agenda",
        "story": "Como administrador, quiero revisar y resolver solicitudes, para coordinar la capacidad real del taller.",
        "criteria": [
            "Veo servicio, vehículo, horario, duración y estado de cada solicitud dentro del panel autorizado.",
            "Puedo confirmar o rechazar una solicitud; el servidor verifica el puesto y la disponibilidad para impedir dos reservas incompatibles.",
            "La persona propietaria ve el resultado y el sistema conserva fecha, responsable y motivo cuando corresponde.",
        ],
        "meta": "Prioridad alta. Estimación preliminar: 3 puntos. Requisitos relacionados: RF-08 y RNF-01.",
    },
    {
        "heading": "HU-04 · Preparación del presupuesto",
        "story": "Como administrador, quiero preparar un presupuesto desglosado, para que el propietario conozca el trabajo y su costo antes de autorizarlo.",
        "criteria": [
            "Cada partida identifica servicio, repuesto o mano de obra, su cantidad y su precio; las partidas se conservan como versión enviada.",
            "La moneda inicial es CRC y se puede elegir USD. El presupuesto usa una sola moneda, aplica IVA del 13 % y calcula subtotal, impuesto y total en el servidor, sin conversión implícita.",
            "La propuesta indica su vigencia de 15 días. El sistema impide aceptarla cuando ya venció.",
        ],
        "meta": "Prioridad alta. Estimación preliminar: 5 puntos. Requisitos relacionados: RF-09–10 y RNF-03.",
    },
    {
        "heading": "HU-05 · Decisión sobre el presupuesto",
        "story": "Como propietario, quiero aceptar o rechazar mi presupuesto, para autorizar únicamente el trabajo que conozco.",
        "criteria": [
            "Solo puedo abrir y decidir el presupuesto asociado a mi cuenta y al vehículo correspondiente.",
            "Aceptar una propuesta vigente registra mi decisión y habilita el flujo de asignación; rechazarla impide iniciar el trabajo autorizado por esa versión.",
            "Si propongo cambios después de rechazarla, el administrador puede enviar una nueva versión con partidas y precios. Se conservan ambas versiones y la nueva espera una decisión propia.",
        ],
        "meta": "Prioridad alta. Estimación preliminar: 3 puntos. Requisitos relacionados: RF-11–12, RNF-01 y RNF-03.",
    },
    {
        "heading": "HU-06 · Ejecución de una orden",
        "story": "Como mecánico, quiero consultar mis órdenes asignadas y documentar el trabajo, para dejar un registro verificable del servicio.",
        "criteria": [
            "Solo veo órdenes asignadas a mi usuario y registro el checklist y observaciones de la ejecución.",
            "No puedo cambiar el presupuesto, inventar precios ni editar órdenes de otro mecánico.",
            "Si aparece un trabajo adicional, el taller envía un desglose separado de piezas, precios y mano de obra. El mecánico espera la aprobación del propietario antes de ejecutarlo.",
        ],
        "meta": "Prioridad alta. Estimación preliminar: 5 puntos. Requisitos relacionados: RF-12–13 y RNF-01.",
    },
    {
        "heading": "HU-07 · Historial del servicio",
        "story": "Como propietario, quiero consultar los servicios terminados de mi vehículo, para conocer el mantenimiento realizado.",
        "criteria": [
            "El historial se crea a partir de un cierre autorizado y aparece una sola vez aunque se repita la solicitud de cierre.",
            "Puedo consultar fecha, vehículo, kilometraje y trabajo realizado; otra cuenta no accede a esos registros.",
            "La notificación se registra y muestra el estado disponible. Un envío externo solo se considera entregado cuando el proveedor confirma el envío.",
        ],
        "meta": "Prioridad alta. Estimación preliminar: 3 puntos. Requisitos relacionados: RF-14–15, RF-20, RNF-01 y RNF-03.",
    },
    {
        "heading": "HU-08 · Privacidad de la cuenta",
        "story": "Como usuario, quiero conocer y gestionar el uso de mis datos, para ejercer mis solicitudes de privacidad con seguimiento.",
        "criteria": [
            "Puedo consultar los términos y la política, revisar mis consentimientos y enviar una solicitud de acceso, rectificación o baja desde mi cuenta.",
            "El servidor valida la identidad y la titularidad; la interfaz muestra el estado de la solicitud y la revisión administrativa.",
            "La retención acordada es de 12 meses desde el cierre del último servicio. Las excepciones y el procedimiento final siguen pendientes; una solicitud no borra datos automáticamente mientras esas reglas no estén definidas.",
        ],
        "meta": "Prioridad alta. Estimación preliminar: 3 puntos. Requisitos relacionados: RF-21 y RNF-11.",
    },
    {
        "heading": "HU-09 · Marketplace de vehículos, extensión posterior",
        "story": "Como propietario, quiero preparar y publicar un anuncio de mi vehículo, para ofrecerlo a personas que buscan vehículos en MyCar.",
        "criteria": [
            "Solo puedo crear un borrador desde un vehículo de mi cuenta; puedo revisar fotos, descripción, precio y moneda antes de publicar.",
            "El público ve anuncios publicados, no borradores ni datos del CRM o del historial del taller; puedo pausar el anuncio o marcarlo vendido.",
            "La interfaz comparte los temas claro y oscuro. La moderación y la operación pública siguen pendientes y se presentan como tales.",
        ],
        "meta": "Extensión solicitada después del anteproyecto original (MX-01); no modifica el conteo base de 23 RF y 11 RNF. Prioridad media. Estimación preliminar: 8 puntos. Requisitos relacionados: RF-04, RNF-01 y RNF-11.",
    },
]


STATUS = [
    ("HU-01", "Parcial", "Gestión de vehículos y VIN disponibles en local; la consulta de placas usa sandbox/DEMO y no acredita datos registrales reales."),
    ("HU-02", "Implementado en local", "Solicitud, disponibilidad, duración del catálogo y bloqueo temporal; falta validar el recorrido sobre producción."),
    ("HU-03", "Implementado en local", "Panel administrativo y decisiones de agenda; producción y envío de correo externo pendientes."),
    ("HU-04", "Implementado en local", "Presupuestos, partidas, moneda e impuesto; ejecución pública no verificada."),
    ("HU-05", "Implementado en local", "Aprobación/rechazo, versiones y cambios; no equivale a operación en producción."),
    ("HU-06", "Implementado en local", "Órdenes asignadas, checklist y adicionales sujetos a aprobación."),
    ("HU-07", "Implementado en local", "Cierre e historial persistentes; workflows n8n siguen pendientes."),
    ("HU-08", "Parcial", "Consentimientos y solicitudes persistentes; ejecución final de derechos y excepciones de retención pendientes."),
    ("HU-09", "Implementado en local, parcial", "Catálogo de anuncios y estados; moderación y publicación pública pendientes."),
]


SCHEDULE = [
    ("30/11/2026", "Lunes", "Auditar fuentes y repositorio", "RF-01–23; HU-01–08", "Inventario y anteproyecto", "Documento fechado 30/11; la recepción por el curso no se verifica en el repositorio."),
    ("01/12/2026", "Martes", "Cerrar flujo y modelo SQL", "RF-04–15; HU-01–07", "DER preliminar", "Modelo local establecido y ampliado; el DER requiere inspección gráfica final."),
    ("02/12/2026", "Miércoles", "Completar mockups y marca", "RF-16–17", "Láminas y libro de marca", "Parcial: la página actual es la referencia; cobertura de mockups y revisión de marca abiertas."),
    ("03/12/2026", "Jueves", "Presentar primer avance", "Según planificación", "Anteproyecto y evidencia", "Fecha de avance fijada por la guía; la presentación efectiva no está verificada."),
    ("04/12/2026", "Viernes", "Identidad y permisos", "RF-01–03; HU-01", "API y pruebas", "Parcial; el envío externo de recuperación de acceso requiere Microsoft 365 autorizado."),
    ("05/12/2026", "Sábado", "Vehículos, solicitudes y agenda", "RF-04–08; HU-01–03", "Flujo persistido", "Flujo local implementado; consulta registral real por placa pendiente."),
    ("06/12/2026", "Domingo", "Presupuestos y decisiones", "RF-09–11; HU-04–05", "Flujo y pruebas", "Flujo local verificado; reglas base confirmadas con excepciones abiertas."),
    ("07/12/2026", "Lunes", "Órdenes e historial", "RF-12–15; HU-06–07", "Cierre trazable", "Implementado en local; validar la operación en el destino público."),
    ("08/12/2026", "Martes", "IA, VIN y automatizaciones", "RF-06, RF-17–20", "Integraciones verificadas", "Parcial: VIN y recuperación RAG léxica; ocho agentes independientes y n8n no están completos."),
    ("09/12/2026", "Miércoles", "Presentar segundo avance", "Según planificación", "Recorrido funcional", "Fecha de avance fijada por la guía; la presentación efectiva no está verificada."),
    ("10/12/2026", "Jueves", "Privacidad y gobierno", "RF-21–22; HU-08", "Políticas y pruebas", "Parcial; la supresión final y las excepciones de retención siguen abiertas."),
    ("11/12/2026", "Viernes", "Pruebas de permisos y accesibilidad", "RNF-01–11", "Reporte de pruebas", "73/73 pruebas, TypeScript y build PASS; auditoría integral de accesibilidad pendiente."),
    ("12/12/2026", "Sábado", "Despliegue y documentación", "RNF-09–10", "URL y paquete de entrega", "ZIP reproducible y Preview listos; producción, respaldos y rollback pendientes."),
    ("13/12/2026", "Domingo", "Reserva para correcciones", "RF/RNF afectados", "Correcciones", "Bloque futuro al corte 12/12; no se declara ejecutado."),
    ("14/12/2026", "Lunes", "Entrega final indicada por Bernny; ensayo y respaldo", "Flujo completo", "Paquete y evidencia final", "Fecha indicada en la conversación; producción y respaldo alojado no están verificados."),
    ("15/12/2026", "Martes", "Exposición prevista en el plan inicial", "Flujo completo", "Demostración", "Fecha posterior a la entrega del 14/12; pendiente de confirmación del curso."),
]


def set_cell_shading(cell, fill: str) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    shading = tc_pr.find(qn("w:shd"))
    if shading is None:
        shading = OxmlElement("w:shd")
        tc_pr.append(shading)
    shading.set(qn("w:fill"), fill)


def set_cell_margins(cell, top=65, start=75, bottom=65, end=75) -> None:
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for edge, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = tc_mar.find(qn(f"w:{edge}"))
        if node is None:
            node = OxmlElement(f"w:{edge}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_repeat_table_header(row) -> None:
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


def format_table(table, header=True, font_size=8.5, widths=None) -> None:
    table.style = "Table Grid"
    table.autofit = False
    for ri, row in enumerate(table.rows):
        if ri == 0 and header:
            set_repeat_table_header(row)
        for ci, cell in enumerate(row.cells):
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            set_cell_margins(cell)
            if widths:
                cell.width = Inches(widths[ci])
            if ri == 0 and header:
                set_cell_shading(cell, "E3AF35")
            elif ri % 2 == 0:
                set_cell_shading(cell, "FFF8E6")
            for paragraph in cell.paragraphs:
                paragraph.paragraph_format.space_after = Pt(1)
                paragraph.paragraph_format.line_spacing = 1.0
                if ci == 0:
                    paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
                for run in paragraph.runs:
                    run.font.size = Pt(font_size)
                    if ri == 0 and header:
                        run.bold = True
                        run.font.color.rgb = RGBColor(16, 16, 19)


def insert_after(paragraph, text: str, style) -> Paragraph:
    element = OxmlElement("w:p")
    paragraph._p.addnext(element)
    result = Paragraph(element, paragraph._parent)
    result.style = style
    result.add_run(text)
    return result


def main() -> None:
    document = Document(SOURCE)

    # Keep the original 30/11 cover and proposal as a historical baseline.
    index_heading = next(p for p in document.paragraphs if p.text.strip() == "Índice")
    index_entries = [p for p in document.paragraphs if p.text.strip() == "10. Fuentes"]
    if index_entries:
        insert_after(index_entries[0], "11. Complemento de historias de usuario y avance, corte 12/12/2026", document.styles["Normal"])

    # The original planning table is retained, but its obsolete all-pending
    # status is replaced with a pointer to the evidence-rich update below.
    original_schedule = document.tables[6]
    set_repeat_table_header(original_schedule.rows[0])
    for row_index, row in enumerate(original_schedule.rows[1:], start=0):
        status = "Ver anexo 11.3" if row_index < 13 else "Pendiente al corte"
        cell = row.cells[5]
        run = cell.paragraphs[0].runs[0]
        run.text = status

    original_timeline = next(p for p in document.paragraphs if p.text.startswith("Plan preliminar elaborado el 29 de noviembre."))
    original_timeline.runs[0].text = (
        "El cronograma preliminar del 29 de noviembre se conserva para comparar el plan con la evidencia. "
        "El estado vigente está en el anexo 11.3; las fechas de avance del 3 y 9 de diciembre proceden de la guía FWD, "
        "pero la presentación efectiva no se verifica en estos archivos. Bernny indicó el lunes 14 de diciembre como fecha de entrega final; "
        "la exposición del 15/12 queda pendiente de confirmación del curso."
    )

    scope_heading = next(p for p in document.paragraphs if p.text.strip() == "9 Alcance y estado actual")
    insert_after(
        scope_heading,
        "Nota de vigencia: los dos párrafos siguientes describen la línea base del anteproyecto al 30/11/2026. El estado actual al 12/12/2026 se documenta en el anexo 11.4.",
        document.styles["Normal"],
    )

    document.add_page_break()
    document.add_heading("11. Complemento de historias de usuario y avance", level=1)
    p = document.add_paragraph("Corte de evidencia: 12 de diciembre de 2026. Este complemento conserva la portada del anteproyecto original, fechado el 30 de noviembre, y actualiza las reglas confirmadas, los criterios de aceptación y el avance demostrable.")
    p.paragraph_format.space_after = Pt(5)
    document.add_paragraph("La fecha de entrega final indicada por Bernny es el lunes 14 de diciembre de 2026. Las fechas del primer y segundo avance, 3 y 9 de diciembre, proceden de la guía FWD; la presentación efectiva de cada avance no queda acreditada por los archivos del repositorio.")
    document.add_heading("11.1 Historias y criterios de aceptación", level=2)
    document.add_paragraph("Las historias mantienen la forma rol, acción y beneficio. Cada una tiene criterios observables, prioridad, estimación preliminar y requisitos relacionados. Las reglas nuevas de la fase 0.2 se distinguen de las extensiones posteriores del producto.")

    for story in STORIES:
        document.add_heading(story["heading"], level=3)
        p = document.add_paragraph(story["story"])
        p.paragraph_format.space_after = Pt(2)
        for criterion in story["criteria"]:
            bullet = document.add_paragraph(criterion, style="List Bullet")
            bullet.paragraph_format.space_after = Pt(1)
        meta = document.add_paragraph(story["meta"])
        meta.paragraph_format.space_after = Pt(7)

    document.add_heading("11.2 Estado comprobable por historia", level=2)
    document.add_paragraph("El estado indica evidencia local disponible y no equivale a producción. La consulta de placas se mantiene separada de la consulta VIN y de cualquier dato personal del titular registral.")
    t = document.add_table(rows=1, cols=3)
    for i, heading in enumerate(("Historia", "Estado al 12/12", "Evidencia y límite")):
        t.rows[0].cells[i].text = heading
    for row in STATUS:
        cells = t.add_row().cells
        for i, value in enumerate(row):
            cells[i].text = value
    format_table(t, font_size=8.5, widths=[0.85, 1.55, 4.65])

    section = document.add_section(WD_SECTION.NEW_PAGE)
    section.orientation = WD_ORIENT.LANDSCAPE
    section.page_width = Inches(11)
    section.page_height = Inches(8.5)
    section.top_margin = Inches(0.45)
    section.bottom_margin = Inches(0.45)
    section.left_margin = Inches(0.45)
    section.right_margin = Inches(0.45)
    document.add_heading("11.3 Cronograma: plan y evidencia al 12/12", level=2)
    document.add_paragraph("Las fechas y días conservan el plan inicial. El estado se actualiza solo con evidencia disponible en el repositorio y Trello; no confirma que una exposición se haya presentado ante el profesor.")
    t = document.add_table(rows=1, cols=6)
    headings = ("Fecha", "Día", "Actividad", "RF / HU", "Entregable", "Estado al corte")
    for i, heading in enumerate(headings):
        t.rows[0].cells[i].text = heading
    for row in SCHEDULE:
        cells = t.add_row().cells
        for i, value in enumerate(row):
            cells[i].text = value
    format_table(t, font_size=8, widths=[1.0, 0.7, 1.65, 1.25, 1.55, 3.5])

    document.add_heading("11.4 Resumen del producto al corte", level=2)
    for text in [
        "MyCar usa React, Vite y TypeScript con backend Node.js/Express y PostgreSQL de Supabase. El esquema consultado tiene 36 tablas, 310 columnas, 62 claves foráneas y 83 restricciones CHECK; RLS está habilitado en las 36 tablas.",
        "La verificación local de la rama registra 73 de 73 pruebas, TypeScript y build exitosos. La Preview de Vercel está lista, pero el Pull Request #3 sigue abierto y no hay evidencia de despliegue productivo, respaldo restaurado en hosting ni rollback ensayado.",
        "Quedan parciales: consulta registral real por placa y datos del titular, manuales preventivos verificados por versión, ocho servicios de agente independientes, workflows n8n, envío de correo externo, purga de datos y auditoría integral de accesibilidad. OBD-II es una beta informativa sin prueba de hardware.",
        "El Marketplace de vehículos funciona localmente y comparte los temas claro y oscuro. La moderación y la publicación pública siguen pendientes.",
        "La fase 0.2 conserva la retención de 12 meses desde el cierre del último servicio; faltan excepciones y procedimiento, por lo que el borrado automático permanece desactivado.",
    ]:
        document.add_paragraph(text, style="List Bullet")
    document.add_paragraph("Detalle verificable y fuentes: docs/ESTADO_FASES_2026-12-12.md, docs/COTEJO_GUIA_FWD_2026-12-12.md, docs/DECISIONES_FUNCIONALES.md, docs/AGENDA_Y_SESIONES_2026-12-05.md, docs/ADICIONALES_2026-12-06.md y docs/SECURITY_AUDIT_VERCEL_2026-12-09.md.")

    document.core_properties.title = "MyCar — Anteproyecto actualizado al 12 de diciembre de 2026"
    document.core_properties.subject = "Historias de usuario, cronograma y estado comprobable del proyecto FWD"
    document.core_properties.author = "Bernny Dumani Vasquez"
    document.core_properties.comments = "Complemento a la versión inicial fechada el 30 de noviembre de 2026."
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    document.save(OUTPUT)
    print(OUTPUT)
    print(f"stories={len(STORIES)} status_rows={len(STATUS)} schedule_rows={len(SCHEDULE)}")


if __name__ == "__main__":
    main()
