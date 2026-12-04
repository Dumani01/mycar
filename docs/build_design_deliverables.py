from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import ImageReader
from PIL import Image

ROOT=Path(__file__).resolve().parent
OUT=ROOT/'entregables'
OUT.mkdir(exist_ok=True)
FONT=Path('C:/Windows/Fonts/arial.ttf')
BOLD=Path('C:/Windows/Fonts/arialbd.ttf')
pdfmetrics.registerFont(TTFont('MyCar',str(FONT)))
pdfmetrics.registerFont(TTFont('MyCarBold',str(BOLD)))
BLACK=HexColor('#09090b');CARD=HexColor('#101013');GOLD=HexColor('#e3af35')
WHITE=HexColor('#fafafa');MUTED=HexColor('#a1a1aa');BORDER=HexColor('#29292e')
CREAM=HexColor('#f8f5ec');LIGHTCARD=HexColor('#fffdf8');INK=HexColor('#18150f')
W,H=842,595

def label(c,x,y,s,size=10,color=WHITE,bold=False):
    c.setFillColor(color);c.setFont('MyCarBold' if bold else 'MyCar',size);c.drawString(x,y,s)

def box(c,x,y,w,h,fill=CARD,stroke=BORDER,r=12):
    c.setFillColor(fill);c.setStrokeColor(stroke);c.roundRect(x,y,w,h,r,fill=1,stroke=1)

def head(c,title,sub,num):
    c.setFillColor(BLACK);c.rect(0,0,W,H,fill=1,stroke=0)
    label(c,35,551,'MYCAR  /  DISEÑO ACTUAL',9,GOLD,True)
    label(c,35,517,title,23,WHITE,True)
    label(c,35,495,sub,10,MUTED)
    label(c,35,23,f'{num}  /  04',8,MUTED)

def pill(c,x,y,text,w=85):
    box(c,x,y,w,20,CARD,BORDER,9);label(c,x+9,y+6,text,8,GOLD)

def mockups():
    c=canvas.Canvas(str(OUT/'MyCar_Mockups_Actuales_2026.pdf'),pagesize=(W,H))
    head(c,'Propietario / resumen','Captura de la interfaz local, 4 de diciembre de 2026. Datos de ejemplo.',1)
    img=Image.open(OUT/'MyCar_Referencia_Interfaz_Actual.png')
    iw,ih=img.size;scale=min(770/iw,435/ih)
    dw,dh=iw*scale,ih*scale
    c.drawImage(ImageReader(img),36,42,dw,dh)
    c.showPage()
    head(c,'Propietario / flujo de servicio','Esquema basado en la navegación y los módulos actuales; no es una captura de sesión.',2)
    box(c,35,75,772,385)
    label(c,57,433,'MyCar.',17,WHITE,True);label(c,235,436,'Mi taller     Asistencia     Mi cuenta',10,MUTED)
    pill(c,665,426,'Acceder',90)
    label(c,57,389,'Mi vehículo',18,WHITE,True);label(c,57,366,'La placa abre la ficha del vehículo de la cuenta.',10,MUTED)
    box(c,57,177,335,167,BLACK,BORDER);label(c,77,315,'ABC-123  ·  Toyota Corolla 2022',13,WHITE,True)
    for i,t in enumerate(['Marca y modelo','Año / mercado / versión','VIN opcional y foto acreditada','Solicitar cita del catálogo']):
        label(c,77,281-i*30,t,10,WHITE if i==0 else MUTED)
    box(c,413,177,367,167,BLACK,BORDER);label(c,433,315,'Solicitud → Presupuesto → Historial',13,WHITE,True)
    for i,t in enumerate(['Reserva provisional durante 24 h','Administrador confirma la cita','Propietario aprueba o propone cambios','Orden cerrada visible en historial']):
        label(c,433,281-i*30,t,10,WHITE if i==0 else MUTED)
    label(c,57,127,'Regla visual: panel sencillo, información propia y decisiones claras.',10,GOLD)
    c.showPage()
    head(c,'Mecánico y administrador','Esquema de las vistas técnicas actuales; su uso real requiere cuentas y MySQL.',3)
    for x,title,items in [(35,'MECÁNICO',['Órdenes asignadas','Iniciar trabajo','Checklist y observaciones','Solicitar cierre']), (432,'ADMINISTRADOR',['Agenda y catálogo','Presupuesto CRC / USD + IVA','Asignar mecánico activo','Autorizar cierre e historial'])]:
        box(c,x,96,375,355)
        label(c,x+22,417,title,10,GOLD,True)
        label(c,x+22,380,'Tu taller, en perspectiva' if x>400 else 'Una buena jornada empieza aquí',15,WHITE,True)
        for i,item in enumerate(items):
            box(c,x+22,310-i*54,331,42,BLACK,BORDER,8)
            label(c,x+37,326-i*54,item,10,WHITE)
    c.showPage()
    head(c,'OBD-II / visión beta','Vista inicial de solo lectura. Ningún valor representa una medición.',4)
    box(c,35,92,772,360)
    label(c,57,417,'Escáner OBD-II',19,WHITE,True);pill(c,691,413,'BETA',85)
    label(c,57,389,'Adaptador no conectado',10,MUTED)
    for i,(title,unit) in enumerate([('Revoluciones','RPM'),('Temperatura del motor','°C'),('Voltaje','V'),('Códigos de diagnóstico','DTC')]):
        x=57+(i%2)*368;y=264-(i//2)*95
        box(c,x,y,345,76,BLACK,BORDER,8);label(c,x+17,y+48,title,10,MUTED);label(c,x+17,y+19,'—  '+unit,16,GOLD,True)
    label(c,57,126,'La lectura física, el adaptador y la interpretación mecánica siguen pendientes.',10,MUTED)
    c.save()

def brand():
    c=canvas.Canvas(str(OUT/'MyCar_Libro_de_Marca_2026.pdf'),pagesize=(W,H))
    c.setFillColor(BLACK);c.rect(0,0,W,H,fill=1,stroke=0)
    c.setFillColor(GOLD);c.roundRect(35,35,9,525,4,fill=1,stroke=0)
    logo=ROOT.parent/'frontend/public/mycar-wheel-smoke.png'
    c.drawImage(str(logo),70,273,240,240,mask='auto',preserveAspectRatio=True)
    label(c,350,395,'MyCar.',54,WHITE,True)
    label(c,353,361,'Cuidamos cada parte del camino.',16,MUTED)
    label(c,353,324,'LIBRO DE MARCA  /  2026',10,GOLD,True)
    label(c,353,66,'Base visual: interfaz vigente al 4 de diciembre de 2026',9,MUTED)
    c.showPage()
    c.setFillColor(CREAM);c.rect(0,0,W,H,fill=1,stroke=0)
    label(c,35,548,'01  /  IDENTIDAD Y COLOR',10,HexColor('#926900'),True)
    label(c,35,505,'Negro, oro y claridad',27,INK,True)
    label(c,35,478,'El dorado #E3AF35 conserva su tono en ambos temas.',11,HexColor('#615c52'))
    swatches=[('Fondo oscuro','#09090B'),('Tarjeta oscura','#101013'),('Oro MyCar','#E3AF35'),('Texto oscuro','#FAFAFA'),('Fondo claro','#F8F5EC'),('Tarjeta clara','#FFFDF8'),('Texto claro','#18150F'),('Texto secundario','#A1A1AA')]
    for i,(name,hexv) in enumerate(swatches):
        x=35+(i%4)*195;y=332-(i//4)*150
        box(c,x,y,175,112,HexColor(hexv),HexColor('#b7b0a0'),10)
        text=WHITE if i in [0,1,6,7] else INK
        label(c,x+12,y+43,name,10,text,True);label(c,x+12,y+20,hexv,9,text)
    label(c,35,56,'Acentos: títulos y acciones principales. Evitar convertir el oro en brillo permanente.',10,INK)
    c.showPage()
    c.setFillColor(BLACK);c.rect(0,0,W,H,fill=1,stroke=0)
    label(c,35,548,'02  /  SISTEMA DE USO',10,GOLD,True)
    label(c,35,505,'Logo, tipografía y componentes',25,WHITE,True)
    label(c,35,455,'Símbolo',14,GOLD,True)
    c.drawImage(str(logo),35,268,165,165,mask='auto',preserveAspectRatio=True)
    label(c,220,402,'Rueda cromada con humo denso.',12,WHITE,True)
    label(c,220,380,'Usar el PNG transparente sobre fondos con contraste.',10,MUTED)
    label(c,220,358,'No agregar una M al símbolo ni un rectángulo negro al favicon.',10,MUTED)
    label(c,35,237,'Tipografía',14,GOLD,True)
    label(c,35,207,'Interfaz: sans serif del sistema. Títulos semibold y textos legibles.',11,WHITE)
    label(c,35,171,'Componentes',14,GOLD,True)
    box(c,35,96,160,47,GOLD,GOLD,13);label(c,55,113,'Acción principal',11,BLACK,True)
    box(c,216,96,160,47,CARD,BORDER,13);label(c,236,113,'Acción secundaria',11,WHITE,True)
    box(c,397,96,215,47,CARD,GOLD,13);label(c,417,113,'Estado / enfoque visible',11,GOLD,True)
    label(c,35,52,'Radio base: 0,875 rem. Bordes discretos; foco visible en oro.',10,MUTED)
    c.save()

if __name__=='__main__':
    mockups();brand()
    print(*(str(p) for p in sorted(OUT.glob('*.pdf'))),sep='\n')
