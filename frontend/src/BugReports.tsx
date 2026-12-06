import {useEffect,useState,type FormEvent} from 'react';
import {ArrowLeft,ArrowRight,Send} from 'lucide-react';
type Status='recibido'|'en_revision'|'resuelto';
interface Report {id:string;title:string;description:string;category:string;status:Status;createdAt:string}
const statuses:Record<Status,string>={recibido:'Recibido',en_revision:'En revisión',resuelto:'Resuelto'};
const categories:Record<string,string>={visual:'Diseño o visualización',funcional:'Una función no responde',seguridad:'Seguridad',otro:'Otro problema'};
async function api<T>(path:string,options:RequestInit={}):Promise<T>{
  const response=await fetch(path,{credentials:'same-origin',...options,headers:{'content-type':'application/json','x-mycar-request':'same-origin',...options.headers}});
  const data=response.status===204?null:await response.json();if(!response.ok)throw new Error(data?.error||'No se pudo completar la operación.');return data;
}
export function BugReports({admin}:{admin:boolean}){
  const [reports,setReports]=useState<Report[]>([]),[total,setTotal]=useState(0),[offset,setOffset]=useState(0),[filter,setFilter]=useState('');
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[revision,setRevision]=useState(0);
  const [clientKey,setClientKey]=useState(()=>crypto.randomUUID());
  useEffect(()=>{const controller=new AbortController();setLoading(true);setError('');
    api<{reports:Report[];total:number}>(`/api/bug-reports?${new URLSearchParams({status:filter,offset:String(offset)})}`,{signal:controller.signal}).then(data=>{setReports(data.reports);setTotal(data.total);}).catch(cause=>{if(!controller.signal.aborted)setError(cause.message||'No hay conexión con el servidor.');}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});return()=>controller.abort();
  },[filter,offset,revision]);
  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();const form=event.currentTarget;const fields=Object.fromEntries(new FormData(form));setBusy(true);setError('');setMessage('');
    try{const {report}=await api<{report:Report}>('/api/bug-reports',{method:'POST',body:JSON.stringify({...fields,clientKey})});form.reset();setClientKey(crypto.randomUUID());setOffset(0);setFilter('');setRevision(v=>v+1);setMessage(`Reporte recibido. Referencia: ${report.id}. Puedes consultar su estado más abajo.`);}
    catch(cause){setError(cause instanceof Error?cause.message:'No se pudo enviar. Conservamos el texto para reintentar.');}finally{setBusy(false);}
  };
  const update=async(report:Report,status:Status)=>{setBusy(true);setError('');try{await api(`/api/bug-reports/${report.id}`,{method:'PATCH',body:JSON.stringify({status})});setRevision(v=>v+1);setMessage('Estado del reporte actualizado.');}catch(cause){setError(cause instanceof Error?cause.message:'No se pudo actualizar.');}finally{setBusy(false);}};
  return <div className="bug-reports"><div className="section-title"><div><h2>Reportar un problema</h2><p>Cuéntanos qué falló para poder revisarlo.</p></div></div>
    {error&&<div className="info-banner error" role="alert">{error}<button className="secondary" onClick={()=>setRevision(v=>v+1)}>Actualizar lista</button></div>}{message&&<p role="status">{message}</p>}
    <div className="two-column"><section className="panel"><h3>Nuevo reporte</h3><p>No incluyas contraseñas, datos bancarios ni información personal de otras personas. Este formulario no es un chat de asistencia urgente.</p><form className="stack-form" onSubmit={submit}>
      <label>Título del problema<input name="title" minLength={5} maxLength={120} required disabled={busy}/></label>
      <label>Tipo de problema<select name="category" required disabled={busy}>{Object.entries(categories).map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label>
      <label>Describe el problema<textarea name="description" rows={8} minLength={20} maxLength={4000} required disabled={busy} aria-describedby="report-text-help" placeholder="¿Qué estabas haciendo? ¿Qué ocurrió y qué esperabas que pasara?"/></label>
      <small id="report-text-help">Entre 20 y 4000 caracteres. Solo texto; sin archivos. Máximo 5 reportes por hora. El texto no se ejecuta como código.</small>
      <button className="primary" type="submit" disabled={busy}><Send size={16}/>{busy?'Enviando…':'Enviar reporte'}</button>
    </form></section>
    <section className="panel"><div className="panel-title"><h3>{admin?'Bandeja de reportes':'Mis reportes'}</h3><span>{total}</span></div><p>{admin?'Los reportes son privados. Revisa el texto y actualiza su estado.':'Solo tú y los administradores pueden consultar estos reportes.'}</p><label>Filtrar por estado<select value={filter} onChange={event=>{setFilter(event.target.value);setOffset(0);}}><option value="">Todos los estados</option>{Object.entries(statuses).map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label>
      {loading?<p role="status">Cargando reportes…</p>:!reports.length?<p>No hay reportes para este filtro.</p>:<ul className="bug-report-list">{reports.map(report=><li key={report.id}><h4>{report.title}</h4><small>{categories[report.category]} · {new Date(report.createdAt).toLocaleString('es-CR')}</small><p className="bug-report-text">{report.description}</p><small>Referencia: {report.id}</small>{admin?<label>Estado del reporte {report.id.slice(0,8)}<select value={report.status} disabled={busy} onChange={event=>{void update(report,event.target.value as Status);}}>{Object.entries(statuses).map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label>:<p><strong>{statuses[report.status]}</strong></p>}</li>)}</ul>}
      <div className="crm-pagination"><button className="icon-button" aria-label="Página anterior de reportes" disabled={!offset||loading} onClick={()=>setOffset(v=>Math.max(0,v-25))}><ArrowLeft size={17}/></button><span>{total?`${offset+1}–${Math.min(offset+25,total)} de ${total}`:'Sin reportes'}</span><button className="icon-button" aria-label="Página siguiente de reportes" disabled={offset+25>=total||loading} onClick={()=>setOffset(v=>v+25)}><ArrowRight size={17}/></button></div>
    </section></div>
  </div>;
}
