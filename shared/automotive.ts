export type ChatTurn = {role:'user'|'assistant';text:string};
export const TOPIC_REFUSAL='Solo puedo ayudarte con consultas sobre carros: modelos, mantenimiento, piezas, funcionamiento, averías, OBD-II y cuidados del vehículo. ¿Qué te gustaría saber de tu carro?';
const normalize=(text:string)=>text.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim().replace(/^[¿¡]+/,'');
const carWords=/\b(carro|carros|coche|coches|auto|autos|automovil|automoviles|vehiculo|vehiculos|camion|camioneta|motor|motores|aceite|frenos?|neumaticos?|llantas?|bateria|bujias?|embrague|transmision|suspension|refrigerante|radiador|combustible|gasolina|diesel|octanaje|obd|vin|kilometraje|corolla|yaris|hilux|toyota|nissan|hyundai|kia|suzuki|honda|mitsubishi|mazda|ford|chevrolet|volkswagen|renault|peugeot|citroen|bmw|mercedes|audi|lexus|subaru|isuzu|daihatsu|geely|changan|chery|byd|haval|tesla|volvo|jeep|dodge|fiat|porsche|repuesto|repuestos|mantenimiento|carroceria|direccion|inyectores?|alternador|arranque|correa|culata|cilindro|catalizador|escape|suv|sedan|hatchback|pickup|pick-up|torque|rpm|abs|airbag)\b|\bp[0-9]{4}\b/i;
const otherTopics=/\b(receta|recetas|cocina|futbol|baloncesto|politica|presidente|poema|poemas|ensayo|javascript|python|html|css|sql|matematicas|algebra|criptomoneda|bitcoin|horoscopo|novela|cancion|traduce|traduccion|videojuego)\b/i;
export function topicOf(text:string,history:ChatTurn[]=[]):'greeting'|'automotive'|'followup'|'offtopic'|'clarify'{
  const value=normalize(text);
  if(otherTopics.test(value))return 'offtopic';
  if(carWords.test(value))return 'automotive';
  if(/^(hola|buenas|buenos dias|buenas tardes|buenas noches|gracias|muchas gracias|adios)[!?.\s]*$/.test(value))return 'greeting';
  const last=history.filter(turn=>turn.role==='user').at(-1);
  if(last&&carWords.test(normalize(last.text))&&/^(y |entonces|por que|como|cual|cuanto|que |eso|esa|ese|si|no|puedo|debo|tambien|cada)/.test(value))return 'followup';
  return 'clarify';
}
export function demoAutomotiveReply(text:string,history:ChatTurn[]=[]):string{
  const topic=topicOf(text,history),value=normalize(text);
  if(topic==='offtopic')return TOPIC_REFUSAL;
  if(topic==='greeting')return '¡Hola! Soy MyCar AI. Puedo orientarte sobre carros, mantenimiento y funcionamiento. ¿Qué marca, modelo y año te interesa?';
  if(topic==='clarify')return '¿Tu consulta está relacionada con un carro? Cuéntame la marca, modelo, año o la pieza sobre la que quieres preguntar.';
  if(/aceite/.test(value))return 'El tipo de aceite y el intervalo de cambio dependen del motor, año y especificación del fabricante. Revisa el manual y el registro del último servicio. Indica marca, modelo, año y motorización para plantear la consulta al taller. Para consultar especificaciones concretas, conecta el proveedor de IA.';
  if(/calienta|temperatura|refrigerante|radiador/.test(value))return 'Una subida anormal de temperatura merece revisión. Si el indicador advierte sobrecalentamiento, detente en un lugar seguro y apaga el motor. No abras el sistema de refrigeración mientras esté caliente. Describe cuándo ocurre y qué testigos aparecen para que el taller lo revise.';
  if(/freno/.test(value))return 'Ruidos, vibración o cambios en el pedal de freno requieren revisión del taller. Explica cuándo aparece el síntoma y evita seguir circulando si notas pérdida de capacidad de frenado. No se puede confirmar la causa sin inspeccionar el vehículo.';
  if(/llanta|neumatico|presion/.test(value))return 'La presión recomendada se consulta en la etiqueta del vehículo o en su manual y se comprueba con las llantas frías. El valor del costado del neumático no sustituye la recomendación del fabricante. Revisa también desgaste y daños visibles.';
  if(/obd|\bp[0-9]{4}\b/.test(value))return 'Un código OBD-II orienta sobre una condición detectada; por sí solo no demuestra qué pieza debe sustituirse. Conserva el código, síntomas y datos de la lectura y consulta el procedimiento del fabricante. MyCar no tiene hardware conectado.';
  if(/bateria|alternador|arranque/.test(value))return 'Una dificultad de arranque puede tener varias causas. El taller puede comprobar batería, conexiones y sistema de carga antes de recomendar un reemplazo. Describe si hay luces débiles, clics o si el motor gira al intentar arrancar.';
  if(/compara|mejor|comprar|modelo|corolla|yaris|tesla/.test(value))return 'Para comparar carros conviene revisar uso previsto, consumo, seguridad, disponibilidad de repuestos, historial de mantenimiento y presupuesto. Indica los modelos y años concretos. La comparación detallada requiere activar el proveedor de IA; no hay acceso a fichas técnicas ni precios actualizados.';
  return 'Puedo ayudarte a organizar una consulta sobre tu carro. Indica marca, modelo, año y qué quieres entender o qué síntoma observas. Las respuestas abiertas requieren conectar el proveedor de IA.';
}
