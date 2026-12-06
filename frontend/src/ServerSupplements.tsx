import {useEffect,useId,useRef,useState,type FormEvent} from 'react';
import type {Role} from './domain';
interface Supplement {id:string;versionNo:number;currency:'CRC'|'USD';status:string;reason:string;validUntil:string;ownerNote:string|null;executionNotes:string|null;subtotal:string;vat:string;total:string;lines:{description:string;category:string;quantity:number;unitPrice:string;lineTotal:string}[]}
interface Service {id:string;name:string;category:string;priceCRC:string|null;priceUSD:string|null}
async function api<T>(path:string,options:RequestInit={}):Promise<T>{
  const response=await fetch(path,{credentials:'same-origin',...options,headers:{'content-type':'application/json','x-mycar-request':'same-origin',...options.headers}});
  const data=await response.json().catch(()=>null);
  if(!response.ok)throw new Error(data?.error||(response.status===404?'Los adicionales todavía no están habilitados en este servidor.':`No se pudo consultar el servidor (${response.status}).`));
  return data;
}
const money=(value:string,currency:string)=>new Intl.NumberFormat('es-CR',{style:'currency',currency}).format(Number(value));
const labels:Record<string,string>={sent:'Por decidir',approved:'Aprobado',rejected:'Rechazado',completed:'Realizado',superseded:'Sustituido'};
export function ServerSupplements({order,role,revision,disabled,onBlocked,onUpdated}:{order:{id:string;status:string};role:Role;revision:number;disabled:boolean;onBlocked:(value:boolean)=>void;onUpdated:()=>void}){
  const uid=useId(),clientKey=useRef('');
  const [items,setItems]=useState<Supplement[]>([]),[services,setServices]=useState<Service[]>([]);
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[retry,setRetry]=useState(0),[open,setOpen]=useState(false);
  const [actionError,setActionError]=useState('');
  const [quantities,setQuantities]=useState<Record<string,number>>({});
  useEffect(()=>{let active=true;setLoading(true);setError('');
    Promise.all([api<{supplements:Supplement[]}>(`/api/work-orders/${order.id}/supplements`),role==='administrador'?api<{services:Service[]}>('/api/services'):Promise.resolve({services:[]})]).then(([result,catalog])=>{if(active){setItems(result.supplements);setServices(catalog.services);}}).catch(cause=>{if(active)setError(cause instanceof Error?cause.message:'No hay conexión. Reintenta la consulta.');}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[order.id,role,revision,retry]);
  const blocked=loading||Boolean(error)||items.some(item=>!['rejected','completed','superseded'].includes(item.status));
  useEffect(()=>{onBlocked(blocked);},[blocked]);
  const mutate=async(path:string,body:object,success:string)=>{
    if(busy||disabled)return false;setBusy(true);setActionError('');setMessage('');
    try{await api(path,{method:'POST',body:JSON.stringify(body)});setMessage(success);setRetry(value=>value+1);onUpdated();return true;}
    catch(cause){setActionError(cause instanceof Error?cause.message:'No se pudo guardar. Reintenta sin cambiar los datos.');setRetry(value=>value+1);return false;}
    finally{setBusy(false);}
  };
  const create=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();const form=event.currentTarget;
    const lines=Object.entries(quantities).filter(([,q])=>q>0).map(([serviceId,quantity])=>({serviceId,quantity}));
    if(!lines.length){setActionError('Selecciona al menos una partida del catálogo.');return;}
    if(await mutate(`/api/work-orders/${order.id}/supplements`,{clientKey:clientKey.current,reason:String(new FormData(form).get('reason')),lines},'Propuesta adicional enviada. Espera la aprobación del propietario.')){setOpen(false);setQuantities({});clientKey.current='';}
  };
  const canCreate=['assigned','in_progress'].includes(order.status)&&!items.some(item=>item.status==='sent'&&Date.parse(item.validUntil)>Date.now());
  return <section className="server-supplements" aria-labelledby={`${uid}-title`} aria-busy={busy||loading}>
    <h4 id={`${uid}-title`}>Trabajos adicionales</h4><p>Se presupuestan por separado. El presupuesto original se conserva y cualquier trabajo nuevo requiere aprobación del propietario.</p>
    {loading&&<p role="status">Comprobando adicionales…</p>}
    {error&&<div className="info-banner error" role="alert"><span>{error}</span><button className="secondary" type="button" disabled={busy||disabled} onClick={()=>setRetry(value=>value+1)}>Reintentar adicionales</button></div>}
    {actionError&&<p className="info-banner error" role="alert">{actionError}</p>}
    {message&&<p role="status">{loading||error?'Operación registrada. Reintenta la consulta para comprobar el estado vigente.':message}</p>}
    {!loading&&!error&&items.length===0&&<p>No hay trabajos adicionales propuestos.</p>}
    {!loading&&!error&&role==='administrador'&&canCreate&&<button className="secondary" type="button" disabled={busy||disabled} aria-expanded={open} onClick={()=>{if(!open&&!clientKey.current)clientKey.current=crypto.randomUUID();setOpen(value=>!value);}}>{open?'Cerrar propuesta adicional':'Proponer trabajo adicional'}</button>}
    {open&&role==='administrador'&&canCreate&&<form className="stack-form" onSubmit={create}><label>Motivo del trabajo adicional<textarea name="reason" minLength={5} maxLength={1500} required disabled={busy||disabled}/></label><p>Se usa la moneda del presupuesto original. Los precios y el IVA se verifican en el servidor.</p>{services.map(service=><label className="supplement-catalog-line" key={service.id}><span>{service.name} · {service.category.replace('_',' ')}<small>CRC {service.priceCRC??'sin precio'} · USD {service.priceUSD??'sin precio'}</small></span><input type="number" min={0} max={99} step={1} value={quantities[service.id]||0} disabled={busy||disabled} aria-label={`Cantidad adicional de ${service.name}`} onChange={event=>setQuantities(previous=>({...previous,[service.id]:Number(event.target.value)}))}/></label>)}<button className="primary" disabled={busy||disabled} type="submit">Enviar propuesta adicional</button></form>}
    {!error&&items.map(item=><article className="supplement-entry" key={item.id} data-supplement-id={item.id}><div className="panel-title"><h5>Adicional {item.versionNo}</h5><span className="pill">{labels[item.status]||item.status}</span></div><p className="supplement-text">{item.reason}</p><small>Vigencia: {new Date(item.validUntil).toLocaleString('es-CR')} · {item.currency}</small><ul>{item.lines.map((line,i)=><li key={i}><span>{line.description} · {line.category.replace('_',' ')} × {line.quantity}</span><strong>{money(line.lineTotal,item.currency)}</strong></li>)}</ul><div className="supplement-totals"><span>Subtotal {money(item.subtotal,item.currency)}</span><span>IVA 13 % {money(item.vat,item.currency)}</span><strong>Total adicional {money(item.total,item.currency)}</strong></div>{item.ownerNote&&<p className="supplement-text">Comentario del propietario: {item.ownerNote}</p>}{item.executionNotes&&<p className="supplement-text">Trabajo realizado: {item.executionNotes}</p>}
      {role==='propietario'&&item.status==='sent'&&<form className="stack-form" onSubmit={event=>event.preventDefault()}><label>Comentario sobre el adicional<textarea name="note" maxLength={2000} disabled={busy||disabled}/></label><div className="server-work-actions"><button className="secondary" type="button" disabled={busy||disabled} onClick={event=>void mutate(`/api/work-orders/${order.id}/supplements/${item.id}/decision`,{decision:'rejected',note:String(new FormData(event.currentTarget.form!).get('note'))},'Adicional rechazado. El taller puede presentar otra propuesta.')}>Rechazar adicional</button><button className="primary" type="button" disabled={busy||disabled||Date.parse(item.validUntil)<=Date.now()} onClick={event=>void mutate(`/api/work-orders/${order.id}/supplements/${item.id}/decision`,{decision:'approved',note:String(new FormData(event.currentTarget.form!).get('note'))},'Adicional aprobado. El mecánico puede realizarlo.')}>Aprobar adicional</button></div></form>}
      {role==='mecanico'&&order.status==='in_progress'&&item.status==='approved'&&<form className="stack-form" onSubmit={event=>{event.preventDefault();void mutate(`/api/work-orders/${order.id}/supplements/${item.id}/complete`,{notes:String(new FormData(event.currentTarget).get('notes'))},'Realización del adicional registrada.');}}><label>Observaciones del adicional<textarea name="notes" minLength={5} maxLength={2500} required disabled={busy||disabled}/></label><button className="primary" type="submit" disabled={busy||disabled}>Registrar adicional realizado</button></form>}
    </article>)}
    {blocked&&!loading&&!error&&<p>El cierre permanece bloqueado hasta resolver las propuestas y completar los adicionales aprobados.</p>}
  </section>;
}
