import {useEffect,useState,type FormEvent} from 'react';
import {ArrowLeft,ArrowRight,ShieldCheck} from 'lucide-react';
import './privacy-requests.css';
type Status='received'|'verifying'|'resolved'|'rejected';
type Kind='access'|'rectification'|'deletion';
interface Request {id:string;userId:string;kind:Kind;status:Status;requestNote:string|null;resolutionNote:string|null;requestedAt:string;processedAt:string|null;requester:string}
const statuses:Record<Status,string>={received:'Recibida',verifying:'En revisión',resolved:'Resuelta',rejected:'Rechazada'};
const kinds:Record<Kind,string>={access:'Acceso a mis datos',rectification:'Rectificación de datos',deletion:'Solicitud de baja'};
async function api<T>(path:string,options:RequestInit={}):Promise<T>{
  const response=await fetch(path,{credentials:'same-origin',...options,headers:{'content-type':'application/json','x-mycar-request':'same-origin',...options.headers}});
  const data=response.status===204?null:await response.json();if(!response.ok)throw new Error(data?.error||'No se pudo completar la operación.');return data;
}
export function PrivacyRequests({admin,userId}:{admin:boolean;userId:string}){
  const [requests,setRequests]=useState<Request[]>([]),[total,setTotal]=useState(0),[offset,setOffset]=useState(0),[filter,setFilter]=useState('');
  const [loading,setLoading]=useState(true),[current,setCurrent]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[refresh,setRefresh]=useState(0);
  const [clientKey,setClientKey]=useState(()=>crypto.randomUUID());
  const [counts,setCounts]=useState<Record<Status,number>|null>(null),[metricsError,setMetricsError]=useState(false);
  const reload=()=>{setCurrent(false);setRefresh(value=>value+1);};
  useEffect(()=>{
    const controller=new AbortController();setLoading(true);setCurrent(false);setError('');
    api<{requests:Request[];total:number}>(`/api/privacy-requests?${new URLSearchParams({status:filter,offset:String(offset)})}`,{signal:controller.signal}).then(data=>{if(!controller.signal.aborted){setRequests(data.requests);setTotal(data.total);setCurrent(true);}}).catch(cause=>{if(!controller.signal.aborted)setError(cause instanceof Error?cause.message:'No se pudo consultar. Reintenta la lista.');}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return()=>controller.abort();
  },[filter,offset,refresh]);
  useEffect(()=>{
    if(!admin)return;const controller=new AbortController();setCounts(null);setMetricsError(false);
    api<{counts:Record<Status,number>}>('/api/privacy-requests/metrics',{signal:controller.signal}).then(data=>{if(!controller.signal.aborted)setCounts(data.counts);}).catch(()=>{if(!controller.signal.aborted)setMetricsError(true);});return()=>controller.abort();
  },[admin,refresh]);
  const blocked=busy||loading||!current;
  async function create(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(blocked)return;const form=event.currentTarget,data=Object.fromEntries(new FormData(form));setBusy(true);setError('');setMessage('');
    try{const result=await api<{id:string}>('/api/privacy-requests',{method:'POST',body:JSON.stringify({...data,clientKey})});form.reset();setClientKey(crypto.randomUUID());setOffset(0);setFilter('');reload();setMessage(`Solicitud registrada. Referencia: ${result.id}. Podrás consultar la respuesta aquí.`);}
    catch(cause){setError(cause instanceof Error?cause.message:'No se pudo enviar. Conservamos el texto para reintentar.');}finally{setBusy(false);}
  }
  async function update(event:FormEvent<HTMLFormElement>,request:Request){
    event.preventDefault();if(blocked)return;const data=Object.fromEntries(new FormData(event.currentTarget));setBusy(true);setError('');setMessage('');
    try{await api(`/api/privacy-requests/${request.id}`,{method:'PATCH',body:JSON.stringify(data)});reload();setMessage('Revisión registrada. Actualizando el estado…');}
    catch(cause){setError(cause instanceof Error?cause.message:'No se pudo guardar la revisión.');}finally{setBusy(false);}
  }
  const date=(value:string)=>new Intl.DateTimeFormat('es-CR',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Costa_Rica'}).format(new Date(value));
  return <section className="privacy-requests" aria-labelledby="privacy-title">
    <div className="section-title"><div><h2 id="privacy-title"><ShieldCheck size={22} aria-hidden="true"/>Solicitudes de privacidad</h2><p>{admin?'Revisa solicitudes y registra una respuesta trazable.':'Pide acceso, correcciones o la revisión de una baja de tus datos.'}</p></div></div>
    <p className="info-banner">Enviar una solicitud de baja no elimina tu cuenta automáticamente. El taller debe verificarla y registrar la respuesta. No incluyas contraseñas ni documentos sensibles.</p>
    {error&&<div className="info-banner error"><p role="alert">{error}</p><button type="button" className="secondary" onClick={reload} disabled={busy||loading}>Reintentar solicitudes</button></div>}
    {message&&<p role="status">{message}</p>}
    {admin&&<p className="privacy-metrics" role="status">{counts?`Recibidas: ${counts.received} · En revisión: ${counts.verifying} · Resueltas: ${counts.resolved} · Rechazadas: ${counts.rejected}. Todas las fechas; datos de MySQL.`:metricsError?'No se pudieron consultar los indicadores. Reintenta las solicitudes.':'Consultando indicadores…'}</p>}
    <div className="two-column"><section className="panel"><h3>Nueva solicitud</h3><form className="stack-form" onSubmit={create}><label>Tipo de solicitud<select name="kind" disabled={blocked}>{Object.entries(kinds).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><label>Detalle de la solicitud<textarea name="note" required minLength={10} maxLength={2000} rows={5} disabled={blocked} placeholder="Describe qué información necesitas o qué dato deseas corregir."/></label><small>10 a 2000 caracteres. Hasta tres solicitudes en 24 horas, una pendiente de cada tipo.</small><button className="primary" disabled={blocked}>{busy?'Guardando…':'Enviar solicitud de privacidad'}</button></form></section>
    <section className="panel"><div className="panel-title"><h3>{admin?'Bandeja de privacidad':'Mis solicitudes'}</h3><span>{current?`${total} registros`:'Sin comprobar'}</span></div><label>Estado de privacidad<select value={filter} disabled={busy} onChange={event=>{setCurrent(false);setFilter(event.target.value);setOffset(0);}}><option value="">Todos los estados</option>{Object.entries(statuses).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
    {loading?<p role="status">Consultando solicitudes…</p>:!current?<p>La lista no está actualizada. Reintenta la consulta antes de actuar.</p>:requests.length===0?<p>No hay solicitudes con este filtro.</p>:<div className="privacy-list">{requests.map(request=><article key={request.id} aria-label={`${kinds[request.kind]} · ${request.id}`}><div className="panel-title"><h4>{kinds[request.kind]}</h4><span className="pill">{statuses[request.status]}</span></div>{admin&&<p>{request.requester}{request.userId===userId?' · Tu solicitud':''}</p>}<small>Referencia: {request.id}<br/>{date(request.requestedAt)}</small><p className="privacy-note">{request.requestNote||'Solicitud anterior sin detalle registrado.'}</p>{request.resolutionNote&&<p className="privacy-note"><strong>Respuesta del taller: </strong>{request.resolutionNote}</p>}{request.processedAt&&<small>Finalizada: {date(request.processedAt)}</small>}
    {admin&&request.userId!==userId&&!['resolved','rejected'].includes(request.status)&&<form className="stack-form" onSubmit={event=>{void update(event,request);}}><label>Nuevo estado<select name="status" disabled={blocked}>{request.status==='received'?<option value="verifying">En revisión</option>:<><option value="resolved">Resuelta</option><option value="rejected">Rechazada</option></>}</select></label><label>Respuesta del taller<textarea name="note" required minLength={10} maxLength={2000} rows={3} disabled={blocked}/></label><button className="secondary" disabled={blocked}>Guardar revisión</button></form>}{admin&&request.userId===userId&&<p>Otro administrador debe revisar tu solicitud.</p>}</article>)}</div>}
    <div className="privacy-pagination"><button className="icon-button" aria-label="Solicitudes anteriores" disabled={blocked||offset===0} onClick={()=>{setCurrent(false);setOffset(value=>Math.max(0,value-25));}}><ArrowLeft size={18}/></button><span>{current?(total?`${offset+1}–${Math.min(offset+25,total)} de ${total}`:'Sin registros'):'Pendiente de consulta'}</span><button className="icon-button" aria-label="Solicitudes siguientes" disabled={blocked||offset+25>=total} onClick={()=>{setCurrent(false);setOffset(value=>value+25);}}><ArrowRight size={18}/></button></div></section></div>
  </section>;
}
