import {useEffect,useState,type FormEvent} from 'react';
import {CalendarDays,FileText,LoaderCircle} from 'lucide-react';
import type {Role} from './domain';
import './server-requests.css';

interface RequestRow {id:string;requesterId:string;vehicleId:string;subject:string;description:string;status:string;scheduledAt:string;estimatedMinutes:number;appointmentStatus:string;expiresAt:string|null}
interface CatalogRow {id:string;name:string;category:string;priceCRC:string|null;priceUSD:string|null}
interface EstimateLine {description:string;category:string;quantity:number;unitPrice:string;lineSubtotal:string;lineVat:string;lineTotal:string}
interface EstimateRow {id:string;versionNo:number;currency:'CRC'|'USD';status:string;validUntil:string|null;ownerNote:string|null;lines:EstimateLine[];subtotal:string;vat:string;total:string}
interface MechanicRow {id:string;fullName:string}

async function api<T>(path:string,options:RequestInit={}):Promise<T>{
  let response:Response;
  try{response=await fetch(path,{credentials:'same-origin',...options,headers:{...options.headers,'x-mycar-request':'same-origin'}});}
  catch{throw new Error('No hay conexión con la API de MyCar.');}
  const body=await response.json().catch(()=>null) as ({error?:string}&T)|null;
  if(!response.ok)throw new Error(body?.error||`Error del servidor (${response.status}).`);
  return body as T;
}

const displayDate=(value:string|null)=>value?new Date(value).toLocaleString('es-CR',{dateStyle:'medium',timeStyle:'short'}):'Sin fecha';
const displayMoney=(value:string,currency:'CRC'|'USD')=>new Intl.NumberFormat('es-CR',{style:'currency',currency}).format(Number(value));

export function ServerRequests({role,mode}: {role:Role;mode:'citas'|'presupuestos'}){
  const [requests,setRequests]=useState<RequestRow[]>([]);
  const [estimates,setEstimates]=useState<Record<string,EstimateRow[]>>({});
  const [catalog,setCatalog]=useState<CatalogRow[]>([]);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [refresh,setRefresh]=useState(0);
  const [draftFor,setDraftFor]=useState<string|null>(null);
  const [currency,setCurrency]=useState<'CRC'|'USD'>('CRC');
  const [quantities,setQuantities]=useState<Record<string,number>>({});
  const [notes,setNotes]=useState<Record<string,string>>({});
  const [mechanics,setMechanics]=useState<MechanicRow[]>([]);
  const [assignedMechanic,setAssignedMechanic]=useState<Record<string,string>>({});
  const [assignedEstimates,setAssignedEstimates]=useState<string[]>([]);
  useEffect(()=>{
    if(role==='mecanico')return;
    let active=true;
    Promise.all([api<{requests:RequestRow[]}>('/api/requests'),api<{services:CatalogRow[]}>('/api/services')]).then(async([requestData,catalogData])=>{
      const budgetPairs=await Promise.all(requestData.requests.map(async request=>{
        try{return [request.id,(await api<{estimates:EstimateRow[]}>(`/api/requests/${request.id}/estimates`)).estimates] as const;}
        catch{return [request.id,[]] as const;}
      }));
      if(active){setRequests(requestData.requests);setCatalog(catalogData.services);setEstimates(Object.fromEntries(budgetPairs));}
    }).catch(cause=>{if(active)setError(cause.message);}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[role,refresh]);
  useEffect(()=>{if(role!=='administrador')return;let active=true;Promise.all([api<{mechanics:MechanicRow[]}>('/api/mechanics'),api<{orders:{estimateId:string}[]}>('/api/work-orders')]).then(([team,work])=>{if(active){setMechanics(team.mechanics);setAssignedEstimates(work.orders.map(order=>order.estimateId));}}).catch(()=>{});return()=>{active=false;};},[role,refresh]);
  const execute=async(action:()=>Promise<unknown>,success:string)=>{
    setBusy(true);setError('');setMessage('');
    try{await action();setMessage(success);setRefresh(value=>value+1);return true;}
    catch(cause){setError(cause instanceof Error?cause.message:'No se pudo completar la acción.');return false;}
    finally{setBusy(false);}
  };
  const sendEstimate=(event:FormEvent<HTMLFormElement>,requestId:string)=>{
    event.preventDefault();
    const lines=Object.entries(quantities).filter(([,quantity])=>Number.isInteger(quantity)&&quantity>0).map(([serviceId,quantity])=>({serviceId,quantity}));
    if(lines.length===0){setError('Selecciona al menos una partida con precio en la moneda elegida.');return;}
    void execute(()=>api(`/api/requests/${requestId}/estimates`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({currency,lines})}),'Presupuesto enviado al propietario por 15 días.').then(saved=>{if(saved){setDraftFor(null);setQuantities({});}});
  };
  if(role==='mecanico')return <section className="panel"><h2>Sin acceso a solicitudes</h2><p>El mecánico consulta únicamente sus órdenes asignadas.</p></section>;
  const shown=mode==='citas'?requests:requests.filter(request=>(estimates[request.id]||[]).length>0||role==='administrador'&&request.status==='confirmed');
  return <div className="server-requests">
    <div className="section-title"><div><span className="eyebrow">CUENTA DEL TALLER</span><h2>{mode==='citas'?'Citas y solicitudes':'Presupuestos'}</h2><p>{mode==='citas'?'El propietario reserva por 24 horas y el administrador confirma.':'Partidas con precios del catálogo, IVA 13 % y vigencia de 15 días.'}</p></div></div>
    {error&&<div className="info-banner error" role="alert">{error}</div>}{message&&<p role="status" className="server-requests-message">{message}</p>}
    {loading?<section className="panel server-garage-empty" role="status"><LoaderCircle className="loading-icon"/> Cargando solicitudes…</section>:shown.length===0?<section className="panel server-garage-empty"><CalendarDays size={30}/><h3>No hay registros en esta sección</h3><p>{role==='propietario'?'Solicita una cita desde Mis vehículos.':'Las solicitudes aparecerán aquí cuando un propietario reserve.'}</p></section>:shown.map(request=><section className="panel server-request-card" key={request.id}>
      <div className="panel-title"><div><span className="eyebrow">{request.id.slice(0,8).toUpperCase()}</span><h3>{request.subject}</h3></div><span className="pill">{request.status==='confirmed'?'Confirmada':request.appointmentStatus==='proposed'&&request.expiresAt&&new Date(request.expiresAt)>new Date()?'Reservada':'Pendiente'}</span></div>
      <p>{request.description}</p><div className="server-request-meta"><span><CalendarDays size={15}/> {displayDate(request.scheduledAt)}</span><span>{request.estimatedMinutes} min · 1 puesto</span>{request.appointmentStatus==='proposed'&&<span>Reserva hasta {displayDate(request.expiresAt)}</span>}</div>
      {mode==='citas'&&role==='administrador'&&request.status==='requested'&&request.appointmentStatus==='proposed'&&<button className="primary" type="button" disabled={busy} onClick={()=>void execute(()=>api(`/api/requests/${request.id}/confirm`,{method:'POST'}),'Cita confirmada.')}>Confirmar cita</button>}
      {mode==='presupuestos'&&role==='administrador'&&request.status==='confirmed'&&<button className="secondary" type="button" onClick={()=>{setDraftFor(draftFor===request.id?null:request.id);setQuantities({});}}><FileText size={16}/> Preparar propuesta</button>}
      {mode==='presupuestos'&&role==='administrador'&&draftFor===request.id&&<form className="stack-form server-estimate-form" onSubmit={event=>sendEstimate(event,request.id)}><label>Moneda<select value={currency} onChange={event=>{setCurrency(event.target.value as 'CRC'|'USD');setQuantities({});}}><option value="CRC">Colones (CRC)</option><option value="USD">Dólares (USD)</option></select></label><p>Indica cantidades de servicios, repuestos y mano de obra. Solo aparecen partidas con precio registrado en {currency}.</p>{catalog.filter(item=>item[currency==='CRC'?'priceCRC':'priceUSD']!==null).map(item=><label className="server-estimate-item" key={item.id}><span>{item.name} <small>{item.category.replace('_',' ')} · {displayMoney(item[currency==='CRC'?'priceCRC':'priceUSD']||'0',currency)}</small></span><input type="number" min={0} max={99} step={1} value={quantities[item.id]||0} onChange={event=>setQuantities(previous=>({...previous,[item.id]:Number(event.target.value)}))} aria-label={`Cantidad de ${item.name}`}/></label>)}<button className="primary" type="submit" disabled={busy}>Enviar presupuesto</button></form>}
      {mode==='presupuestos'&&(estimates[request.id]||[]).map(estimate=><article className="server-estimate" key={estimate.id}><div className="panel-title"><h4>Propuesta v{estimate.versionNo}</h4><span className="pill">{estimate.status==='sent'?'Por decidir':estimate.status==='approved'?'Aprobada':estimate.status==='rejected'?'Rechazada':estimate.status}</span></div><small>Válida hasta {displayDate(estimate.validUntil)} · {estimate.currency}</small>{estimate.lines.map((line,index)=><div className="server-estimate-line" key={index}><span>{line.description} · {line.category.replace('_',' ')} × {line.quantity}</span><strong>{displayMoney(line.lineSubtotal,estimate.currency)}</strong></div>)}<div className="server-estimate-totals"><span>Subtotal {displayMoney(estimate.subtotal,estimate.currency)}</span><span>IVA 13 % {displayMoney(estimate.vat,estimate.currency)}</span><strong>Total {displayMoney(estimate.total,estimate.currency)}</strong></div>{estimate.ownerNote&&<p>Comentario del propietario: {estimate.ownerNote}</p>}{role==='administrador'&&estimate.status==='approved'&&!assignedEstimates.includes(estimate.id)&&<div className="server-assignment"><label>Asignar mecánico<select value={assignedMechanic[estimate.id]||''} onChange={event=>setAssignedMechanic(previous=>({...previous,[estimate.id]:event.target.value}))}><option value="">Selecciona un mecánico</option>{mechanics.map(mechanic=><option key={mechanic.id} value={mechanic.id}>{mechanic.fullName}</option>)}</select></label><button className="primary" type="button" disabled={busy||!assignedMechanic[estimate.id]} onClick={()=>void execute(()=>api(`/api/estimates/${estimate.id}/work-order`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mechanicId:assignedMechanic[estimate.id]})}),'Orden asignada al mecánico.')}>Asignar trabajo</button></div>}{role==='propietario'&&estimate.status==='sent'&&<div className="stack-form"><label>Comentarios o cambios propuestos<textarea maxLength={2000} value={notes[estimate.id]||''} onChange={event=>setNotes(previous=>({...previous,[estimate.id]:event.target.value}))}/></label><div className="dialog-actions"><button className="secondary" type="button" disabled={busy} onClick={()=>void execute(()=>api(`/api/estimates/${estimate.id}/decision`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({decision:'rejected',note:notes[estimate.id]||''})}),'Propuesta rechazada; el taller puede enviar una versión nueva.')}>Rechazar y proponer cambios</button><button className="primary" type="button" disabled={busy} onClick={()=>void execute(()=>api(`/api/estimates/${estimate.id}/decision`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({decision:'approved',note:notes[estimate.id]||''})}),'Presupuesto aprobado.')}>Aprobar presupuesto</button></div></div>}</article>)}
    </section>)}
  </div>;
}
