import {useEffect,useState,type FormEvent} from 'react';
import {ArrowLeft,ArrowRight,Check,ClipboardList,Plus,Search,Users} from 'lucide-react';
import './server-crm.css';

type Stage='nuevo'|'seguimiento'|'habitual'|'inactivo';
interface Contact {id:string;userId:string|null;fullName:string;email:string|null;phone:string|null;stage:Stage;vehicleCount?:number;pendingTasks?:number}
interface Activity {id:string;kind:'nota'|'tarea';title:string;body:string|null;dueAt:string|null;completedAt:string|null;createdAt:string;createdBy:string}
interface Detail {contact:Contact;vehicles:{id:string;make:string;model:string;modelYear:number;plate:string;mileage:number|null}[];requests:{id:string;subject:string;status:string;plate:string;scheduledAt:string|null}[];orders:{id:string;status:string;plate:string;summary:string|null}[];activities:Activity[]}
interface Task {id:string;contactId:string;title:string;fullName:string;dueAt:string}
const stages:Record<Stage,string>={nuevo:'Nuevo',seguimiento:'En seguimiento',habitual:'Habitual',inactivo:'Inactivo'};
const statuses:Record<string,string>={requested:'Solicitado',confirmed:'Confirmado',cancelled:'Cancelado',assigned:'Asignado',in_progress:'En proceso',ready:'Listo para cierre',closed:'Cerrado'};
const date=(value:string)=>new Date(value).toLocaleString('es-CR',{dateStyle:'medium',timeStyle:'short'});
async function api<T>(path:string,options:RequestInit={}):Promise<T>{
  const response=await fetch(path,{credentials:'same-origin',...options,headers:{'content-type':'application/json','x-mycar-request':'same-origin',...options.headers}});
  const body=response.status===204?null:await response.json();
  if(!response.ok)throw new Error(body?.error||'No se pudo completar la operación.');return body;
}

export function ServerCrm(){
  const [contacts,setContacts]=useState<Contact[]>([]),[total,setTotal]=useState(0),[offset,setOffset]=useState(0);
  const [search,setSearch]=useState(''),[query,setQuery]=useState(''),[stage,setStage]=useState('');
  const [selected,setSelected]=useState<string|null>(null),[detail,setDetail]=useState<Detail|null>(null);
  const [tasks,setTasks]=useState<Task[]>([]),[showTasks,setShowTasks]=useState(false);
  const [loading,setLoading]=useState(true),[error,setError]=useState(''),[detailError,setDetailError]=useState('');
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[revision,setRevision]=useState(0);
  const [adding,setAdding]=useState(false),[kind,setKind]=useState<'nota'|'tarea'>('nota');
  const [editing,setEditing]=useState(false);
  useEffect(()=>setEditing(false),[selected]);
  useEffect(()=>{
    const controller=new AbortController();setLoading(true);setError('');
    const params=new URLSearchParams({q:query,stage,offset:String(offset)});
    Promise.all([api<{contacts:Contact[];total:number}>(`/api/crm/contacts?${params}`,{signal:controller.signal}),api<{tasks:Task[]}>('/api/crm/tasks',{signal:controller.signal})]).then(([result,queue])=>{setContacts(result.contacts);setTotal(result.total);setTasks(queue.tasks);}).catch(cause=>{if(!controller.signal.aborted)setError(cause instanceof Error?cause.message:'No hay conexión con el CRM.');}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return()=>controller.abort();
  },[query,stage,offset,revision]);
  useEffect(()=>{
    setDetail(null);setDetailError('');if(!selected)return;
    const controller=new AbortController();
    api<Detail>(`/api/crm/contacts/${selected}`,{signal:controller.signal}).then(setDetail).catch(cause=>{if(!controller.signal.aborted)setDetailError(cause.message||'No se pudo cargar la ficha.');});
    return()=>controller.abort();
  },[selected,revision]);
  const action=async(work:()=>Promise<unknown>,success:string)=>{
    setBusy(true);setError('');setMessage('');
    try{await work();setRevision(value=>value+1);setMessage(success);return true;}
    catch(cause){setError(cause instanceof Error?cause.message:'No hay conexión. Reintenta.');return false;}
    finally{setBusy(false);}
  };
  const createContact=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();const form=event.currentTarget,data=new FormData(form);
    await action(async()=>{const result=await api<{contact:Contact}>('/api/crm/contacts',{method:'POST',body:JSON.stringify(Object.fromEntries(data))});setSelected(result.contact.id);setAdding(false);setQuery('');setSearch('');setStage('');setOffset(0);},'Prospecto guardado. No se ha creado una cuenta de acceso.');
  };
  const createActivity=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();if(!selected)return;const form=event.currentTarget,data=new FormData(form);
    const saved=await action(()=>api(`/api/crm/contacts/${selected}/activities`,{method:'POST',body:JSON.stringify({kind,title:data.get('title'),body:data.get('body'),...(kind==='tarea'?{dueAt:new Date(String(data.get('dueAt'))).toISOString()}: {})})}),kind==='nota'?'Nota interna guardada.':'Tarea de seguimiento guardada.');
    if(saved)form.reset();
  };
  return <div className="crm">
    <div className="section-title"><div><h2>Clientes y seguimiento</h2><p>El CRM de tu taller: contactos, vehículos e historial en un mismo lugar.</p></div><button className="primary" onClick={()=>setAdding(value=>!value)} aria-expanded={adding}><Plus size={17}/>{adding?'Cerrar formulario':'Agregar prospecto'}</button></div>
    {error&&<div className="info-banner error" role="alert">{error}<button className="secondary" onClick={()=>setRevision(value=>value+1)}>Reintentar</button></div>}
    {message&&<p role="status">{message}</p>}
    {adding&&<section className="panel crm-prospect"><h3>Nuevo prospecto</h3><p>Registra a una persona interesada. Las cuentas de propietarios ya aparecen automáticamente en el directorio.</p><form className="stack-form" onSubmit={createContact}><label>Nombre del contacto<input name="fullName" required maxLength={160} disabled={busy} autoComplete="name"/></label><div className="form-grid"><label>Correo del contacto<input name="email" type="email" maxLength={254} disabled={busy} autoComplete="email"/></label><label>Teléfono del contacto<input name="phone" type="tel" maxLength={32} disabled={busy} autoComplete="tel"/></label></div><button className="primary" disabled={busy}>{busy?'Guardando…':'Guardar prospecto'}</button></form></section>}
    <div className="crm-toolbar"><form onSubmit={event=>{event.preventDefault();setQuery(search.trim());setOffset(0);}} className="crm-search"><label htmlFor="crm-search">Buscar contactos</label><div><input id="crm-search" value={search} onChange={event=>setSearch(event.target.value)} maxLength={100} placeholder="Nombre, correo o placa"/><button className="secondary" type="submit"><Search size={16}/>Buscar</button></div></form><label>Etapa<select value={stage} onChange={event=>{setStage(event.target.value);setOffset(0);}}><option value="">Todas las etapas</option>{Object.entries(stages).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><button className="secondary" onClick={()=>setShowTasks(value=>!value)} aria-expanded={showTasks}><ClipboardList size={17}/>{showTasks?'Ocultar tareas':'Tareas pendientes'}</button></div>
    {showTasks&&<section className="panel"><h3>Tareas pendientes</h3><p className="subtle">Hasta 100 tareas, ordenadas por vencimiento. Son seguimientos internos; no se envían avisos al cliente.</p>{!tasks.length?<p>No hay tareas pendientes.</p>:<ul className="crm-queue">{tasks.map(task=><li key={task.id}><button className="text-button" onClick={()=>setSelected(task.contactId)}>{task.title}<span>{task.fullName}</span></button><span>{new Date(task.dueAt).getTime()<Date.now()?'Vencida · ':''}{date(task.dueAt)}</span></li>)}</ul>}</section>}
    <div className="crm-workspace"><section className="panel crm-directory" aria-label="Directorio de contactos"><div className="panel-title"><h3><Users size={18}/> Directorio</h3><span>{total} {total===1?'contacto':'contactos'}</span></div>{loading?<p role="status">Cargando contactos…</p>:contacts.length===0?<p>No hay contactos con estos filtros. Prueba otra búsqueda o agrega un prospecto.</p>:<ul className="crm-contact-list">{contacts.map(contact=><li key={contact.id}><button onClick={()=>{setSelected(contact.id);setMessage('');}} aria-pressed={selected===contact.id}><strong>{contact.fullName}</strong><span>{contact.userId?'Cliente registrado':'Prospecto'} · {stages[contact.stage]}</span><small>{contact.email||'Sin correo'} · {contact.vehicleCount} vehículos{contact.pendingTasks?` · ${contact.pendingTasks} tareas`:''}</small></button></li>)}</ul>}<div className="crm-pagination"><button className="icon-button" aria-label="Página anterior de contactos" disabled={offset===0||loading} onClick={()=>setOffset(value=>Math.max(0,value-50))}><ArrowLeft size={17}/></button><span>{total?`${offset+1}–${Math.min(offset+50,total)} de ${total}`:'Sin resultados'}</span><button className="icon-button" aria-label="Página siguiente de contactos" disabled={offset+50>=total||loading} onClick={()=>setOffset(value=>value+50)}><ArrowRight size={17}/></button></div></section>
    <section className="panel crm-detail" aria-label="Ficha de contacto">{!selected?<div className="crm-empty"><Users size={30}/><h3>Selecciona un contacto</h3><p>Consulta sus vehículos y servicios, registra una nota o planifica el próximo seguimiento.</p></div>:detailError?<div role="alert"><p>{detailError}</p><button className="secondary" onClick={()=>setRevision(value=>value+1)}>Reintentar ficha</button></div>:!detail?<p role="status">Cargando ficha…</p>:<>
      <header className="crm-detail-heading"><div><h3>{detail.contact.fullName}</h3><p>{detail.contact.userId?'Cuenta de propietario':'Prospecto sin cuenta'}</p></div><label>Etapa del contacto<select value={detail.contact.stage} disabled={busy} onChange={event=>{void action(()=>api(`/api/crm/contacts/${selected}`,{method:'PATCH',body:JSON.stringify({stage:event.target.value})}),'Etapa actualizada.');}}>{Object.entries(stages).map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label></header>
      <dl className="crm-facts"><div><dt>Correo</dt><dd>{detail.contact.email||'No registrado'}</dd></div><div><dt>Teléfono</dt><dd>{detail.contact.phone||'No registrado'}</dd></div></dl>
      {!detail.contact.userId&&<><button className="secondary" onClick={()=>setEditing(value=>!value)} aria-expanded={editing}>{editing?'Cerrar edición':'Editar prospecto'}</button>{editing&&<form className="stack-form crm-section" onSubmit={async event=>{event.preventDefault();const data=Object.fromEntries(new FormData(event.currentTarget));if(await action(()=>api(`/api/crm/contacts/${selected}`,{method:'PUT',body:JSON.stringify(data)}),'Prospecto actualizado.'))setEditing(false);}}><label>Nombre del prospecto<input name="fullName" required maxLength={160} defaultValue={detail.contact.fullName} disabled={busy}/></label><label>Correo del prospecto<input name="email" type="email" maxLength={254} defaultValue={detail.contact.email||''} disabled={busy}/></label><label>Teléfono del prospecto<input name="phone" maxLength={32} defaultValue={detail.contact.phone||''} disabled={busy}/></label><button className="primary" disabled={busy}>Guardar datos del prospecto</button></form>}</>}
      {!detail.contact.userId&&detail.contact.email&&<button className="secondary" disabled={busy} onClick={()=>{void action(()=>api(`/api/crm/contacts/${selected}/link`,{method:'POST'}),'Contacto vinculado a su cuenta. Se conserva el seguimiento.');}}>Vincular cuenta registrada</button>}
      <section className="crm-section"><h4>Vehículos</h4>{!detail.vehicles.length?<p>Sin vehículos asociados a una cuenta.</p>:<ul className="crm-records">{detail.vehicles.map(vehicle=><li key={vehicle.id}><strong>{vehicle.make} {vehicle.model} · {vehicle.modelYear}</strong><span>{vehicle.plate}{vehicle.mileage!==null?` · ${Number(vehicle.mileage).toLocaleString('es-CR')} km declarados`:''}</span></li>)}</ul>}</section>
      <section className="crm-section"><h4>Solicitudes y servicios</h4>{!detail.requests.length&&!detail.orders.length?<p>Todavía no hay servicios registrados.</p>:<ul className="crm-records">{detail.requests.map(request=><li key={request.id}><strong>{request.subject} · {request.plate}</strong><span>{statuses[request.status]||request.status}{request.scheduledAt?` · ${date(request.scheduledAt)}`:''}</span></li>)}{detail.orders.map(order=><li key={order.id}><strong>Orden · {order.plate} · {statuses[order.status]||order.status}</strong>{order.summary&&<p>{order.summary}</p>}</li>)}</ul>}<small className="subtle">Se muestran las últimas 30 solicitudes y órdenes de esta cuenta.</small></section>
      <section className="crm-section"><h4>Registrar seguimiento</h4><form className="stack-form" onSubmit={createActivity}><label>Tipo de seguimiento<select value={kind} disabled={busy} onChange={event=>setKind(event.target.value as 'nota'|'tarea')}><option value="nota">Nota interna</option><option value="tarea">Tarea</option></select></label><label>Título del seguimiento<input name="title" required maxLength={160} disabled={busy}/></label><label>Detalle interno<textarea name="body" maxLength={2000} rows={3} disabled={busy}/></label>{kind==='tarea'&&<label>Vencimiento de la tarea<input name="dueAt" type="datetime-local" required disabled={busy}/></label>}<button className="primary" disabled={busy}>{busy?'Guardando…':kind==='nota'?'Guardar nota':'Crear tarea'}</button></form></section>
      <section className="crm-section"><h4>Actividad interna</h4>{!detail.activities.length?<p>Aún no hay notas ni tareas para este contacto.</p>:<ol className="crm-activities">{detail.activities.map(activity=><li key={activity.id}><div><strong>{activity.title}</strong><small>{activity.kind==='nota'?'Nota':activity.completedAt?'Tarea completada':'Tarea pendiente'} · {activity.createdBy} · {date(activity.createdAt)}</small></div>{activity.body&&<p>{activity.body}</p>}{activity.dueAt&&<p>{!activity.completedAt&&new Date(activity.dueAt).getTime()<Date.now()?'Vencida · ':''}Vence {date(activity.dueAt)}</p>}{activity.kind==='tarea'&&!activity.completedAt&&<button className="secondary" disabled={busy} aria-label={`Completar tarea: ${activity.title}`} onClick={()=>{void action(()=>api(`/api/crm/contacts/${selected}/activities/${activity.id}/complete`,{method:'POST'}),'Tarea completada.');}}><Check size={16}/>Completar tarea</button>}</li>)}</ol>}<small className="subtle">Últimas 100 actividades. Notas y tareas visibles solo para administradores.</small></section>
    </>}</section></div>
  </div>;
}
