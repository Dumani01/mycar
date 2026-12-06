import {calculateEstimate} from './estimates.mjs';

const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const has=(actor,role)=>actor?.roles?.includes(role);
const text=(value,min,max)=>typeof value==='string'&&value.trim().length>=min&&value.trim().length<=max;
const editable=order=>['assigned','in_progress'].includes(order.status);
export const SUPPLEMENT_VALIDITY_MS=15*86400000;

// Política pura: el adaptador SQL debe cargar y bloquear la orden antes de usarla.
// catalogLines procede del catálogo del servidor, nunca de precios del cliente.
export function proposeSupplement({actor,order,currency,reason,catalogLines,now=Date.now()}){
  if(!has(actor,'administrador'))fail(403,'Solo el administrador puede emitir trabajos adicionales.');
  if(!editable(order))fail(409,'La orden no admite nuevas propuestas adicionales.');
  if(currency!==order.currency)fail(400,'El adicional debe conservar la moneda del presupuesto original.');
  if(!['CRC','USD'].includes(currency)||!text(reason,5,1500))fail(400,'Indica moneda y motivo del trabajo adicional.');
  if(!Array.isArray(catalogLines)||catalogLines.length<1||catalogLines.length>30)fail(400,'Indica entre 1 y 30 partidas verificadas.');
  const seen=new Set();
  const lines=catalogLines.map(line=>{
    if(!line||!text(line.serviceId,1,36)||seen.has(line.serviceId)||!text(line.description,1,255)||!['servicio','repuesto','mano_obra'].includes(line.category)||!Number.isInteger(line.quantity)||line.quantity<1||line.quantity>99||typeof line.unitPrice!=='string'||!/^\d{1,12}\.\d{2}$/.test(line.unitPrice))fail(400,'Hay partidas, cantidades o precios inválidos.');
    seen.add(line.serviceId);
    return {serviceId:line.serviceId,description:line.description.trim(),category:line.category,quantity:line.quantity,unitPrice:line.unitPrice};
  });
  return {orderId:order.id,ownerId:order.ownerId,mechanicId:order.mechanicId,currency,reason:reason.trim(),status:'sent',createdBy:actor.id,sentAt:new Date(now).toISOString(),validUntil:new Date(now+SUPPLEMENT_VALIDITY_MS).toISOString(),...calculateEstimate(lines)};
}

export function decideSupplement({actor,order,supplement,decision,note='',now=Date.now()}){
  if(!has(actor,'propietario')||actor.id!==order.ownerId)fail(403,'Solo el propietario titular puede decidir el adicional.');
  if(supplement.orderId!==order.id)fail(404,'El adicional no corresponde a esta orden.');
  if(!['approved','rejected'].includes(decision)||typeof note!=='string'||note.length>2000)fail(400,'Indica aprobación o rechazo y un comentario válido.');
  if(supplement.status===decision)return {...supplement,alreadyDecided:true};
  if(supplement.status!=='sent')fail(409,'Esta propuesta ya fue decidida.');
  if(!editable(order))fail(409,'La orden ya no admite esta decisión.');
  const expiry=Date.parse(supplement.validUntil);
  if(decision==='approved'&&(!Number.isFinite(expiry)||expiry<=now))fail(409,'La propuesta venció; el administrador debe emitir otra.');
  return {...supplement,status:decision,ownerNote:note.trim()||null,decidedBy:actor.id,decidedAt:new Date(now).toISOString(),alreadyDecided:false};
}

export function completeSupplement({actor,order,supplement,notes,now=Date.now()}){
  if(!has(actor,'mecanico')||actor.id!==order.mechanicId)fail(403,'Solo el mecánico asignado puede documentar el adicional.');
  if(supplement.orderId!==order.id)fail(404,'El adicional no corresponde a esta orden.');
  if(supplement.status==='completed')return {...supplement,alreadyCompleted:true};
  if(order.status!=='in_progress'||supplement.status!=='approved')fail(409,'El adicional requiere aprobación del propietario y una orden en ejecución.');
  if(!text(notes,5,2500))fail(400,'Documenta el trabajo adicional realizado.');
  return {...supplement,status:'completed',executionNotes:notes.trim(),completedBy:actor.id,completedAt:new Date(now).toISOString(),alreadyCompleted:false};
}

export function assertSupplementsResolved(supplements){
  if(!Array.isArray(supplements)||supplements.some(item=>!['rejected','completed','superseded'].includes(item.status)))fail(409,'Resuelve las propuestas pendientes y completa los adicionales aprobados antes del cierre.');
}
