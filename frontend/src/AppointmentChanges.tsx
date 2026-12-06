import {useEffect,useId,useState,type FormEvent} from 'react';
import {CalendarClock,LoaderCircle} from 'lucide-react';
import type {Role} from './domain';

interface Change {
  id:string;
  kind:'cancel'|'reschedule';
  status:'pending'|'approved'|'rejected';
  scheduledAt:string|null;
  reason:string;
  note:string|null;
  createdAt:string;
  decidedAt:string|null;
}
interface Props {
  request:{id:string;status:string;scheduledAt:string;appointmentStatus:string;expiresAt:string|null};
  role:Role;
  protectedByEstimate:boolean;
  estimatesKnown:boolean;
  dataCurrent:boolean;
  disabled:boolean;
  revision:number;
  onBusyChange:(busy:boolean)=>void;
  onUpdated:()=>void;
}
const displayDate=(value:string|null)=>value?new Date(value).toLocaleString('es-CR',{dateStyle:'medium',timeStyle:'short'}):'Sin fecha';
const changeLabels={cancel:'Cancelación',reschedule:'Reprogramación'};
const statusLabels={pending:'Pendiente de decisión',approved:'Aprobada',rejected:'Rechazada'};

export function appointmentTiming(request:Props['request']){
  const start=new Date(request.scheduledAt).getTime();
  const expiry=request.expiresAt?new Date(request.expiresAt).getTime():NaN;
  return {
    cancelled:request.status==='cancelled'||request.appointmentStatus==='cancelled',
    past:!Number.isFinite(start)||start<=Date.now(),
    expired:request.appointmentStatus==='proposed'&&(!Number.isFinite(expiry)||expiry<=Date.now()),
  };
}

async function api<T>(path:string,options:RequestInit={}):Promise<T>{
  let response:Response;
  try{response=await fetch(path,{credentials:'same-origin',...options,headers:{'content-type':'application/json','x-mycar-request':'same-origin',...options.headers}});}
  catch{throw new Error('No hay conexión con la API de MyCar. Reintenta cuando vuelva la conexión.');}
  const body=await response.json().catch(()=>null) as ({error?:string}&T)|null;
  if(!response.ok)throw new Error(body?.error||`No se pudo completar la solicitud (${response.status}).`);
  return body as T;
}

export function AppointmentChanges({request,role,protectedByEstimate,estimatesKnown,dataCurrent,disabled,revision,onBusyChange,onUpdated}:Props){
  const baseId=useId();
  const [changes,setChanges]=useState<Change[]>([]);
  const [loading,setLoading]=useState(true);
  const [loadError,setLoadError]=useState('');
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [retry,setRetry]=useState(0);
  const [open,setOpen]=useState(false);
  const [kind,setKind]=useState<'cancel'|'reschedule'>('reschedule');
  const [busy,setBusy]=useState(false);
  const [decisionNotes,setDecisionNotes]=useState<Record<string,string>>({});
  useEffect(()=>{
    const controller=new AbortController();setLoading(true);setLoadError('');
    api<{changes:Change[]}>(`/api/requests/${request.id}/changes`,{signal:controller.signal}).then(result=>setChanges(result.changes)).catch(cause=>{if(!controller.signal.aborted)setLoadError(cause instanceof Error?cause.message:'No se pudieron cargar los cambios de agenda.');}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return()=>controller.abort();
  },[request.id,revision,retry]);
  const pending=changes.find(change=>change.status==='pending');
  const {cancelled,past,expired}=appointmentTiming(request);
  const available=dataCurrent&&estimatesKnown&&!cancelled&&!past&&!expired&&!protectedByEstimate;
  const blocked=busy||disabled;
  const minimumDate=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16);
  const execute=async(action:()=>Promise<unknown>,success:string)=>{
    if(blocked)return false;
    setBusy(true);onBusyChange(true);setError('');setMessage('');
    try{await action();setMessage(success);onUpdated();return true;}
    catch(cause){setError(cause instanceof Error?cause.message:'No se pudo guardar el cambio. Los datos del formulario se conservan.');return false;}
    finally{setBusy(false);onBusyChange(false);}
  };
  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();const form=event.currentTarget,data=new FormData(form);
    if(!available){setError('No se puede solicitar el cambio mientras la cita o sus presupuestos no estén disponibles para revisión.');return;}
    let scheduledAt:string|undefined;
    if(kind==='reschedule'){
      const date=new Date(String(data.get('scheduledAt')));
      if(!Number.isFinite(date.getTime())||date.getTime()<=Date.now()){setError('Selecciona una fecha y hora futuras.');return;}
      scheduledAt=date.toISOString();
    }
    const saved=await execute(()=>api(`/api/requests/${request.id}/changes`,{method:'POST',body:JSON.stringify({kind,scheduledAt,reason:String(data.get('reason')).trim()})}),'Solicitud enviada. El horario actual se conserva hasta la decisión del administrador.');
    if(saved){form.reset();setOpen(false);}
  };
  const decide=async(change:Change,decision:'approved'|'rejected')=>{
    if(loading||loadError)return;
    if(decision==='approved'&&!available){setError('Comprueba los presupuestos y la vigencia de la cita antes de aprobar. Puedes rechazar la solicitud con un comentario.');return;}
    const saved=await execute(()=>api(`/api/request-changes/${change.id}/decision`,{method:'POST',body:JSON.stringify({decision,note:decisionNotes[change.id]||''})}),decision==='rejected'?'Cambio rechazado. La cita conserva su horario anterior.':change.kind==='cancel'?'Cancelación aprobada. El horario quedó liberado.':'Reprogramación aprobada. La agenda muestra el nuevo horario.');
    if(saved)setDecisionNotes(previous=>({...previous,[change.id]:''}));
  };
  return <section className="appointment-changes" aria-labelledby={`${baseId}-title`} aria-busy={busy}>
    <div className="appointment-changes-heading"><h4 id={`${baseId}-title`}><CalendarClock size={18} aria-hidden="true"/> Cambios de agenda</h4>{role==='propietario'&&available&&!pending&&!loading&&!loadError&&<button className="secondary" type="button" disabled={blocked} aria-expanded={open} aria-controls={`${baseId}-form`} onClick={()=>{setOpen(value=>!value);setError('');setMessage('');}}>{open?'Cerrar solicitud de cambio':'Solicitar cambio de cita'}</button>}</div>
    {loading&&<p className="appointment-change-status" role="status"><LoaderCircle size={16} className="loading-icon" aria-hidden="true"/> Cargando cambios de agenda…</p>}
    {loadError&&<div className="info-banner error" role="alert"><span>{loadError}</span><button className="secondary" type="button" disabled={blocked} onClick={()=>setRetry(value=>value+1)}>Reintentar cambios de agenda</button></div>}
    {error&&<p className="info-banner error" role="alert">{error}</p>}
    {message&&<p className="appointment-change-message" role="status">{dataCurrent?message:'Cambio registrado. Actualiza la agenda para comprobar su estado y horario vigentes.'}</p>}
    {pending&&<p className="appointment-change-notice">Hay una solicitud de {pending.kind==='cancel'?'cancelación':'reprogramación'} pendiente. La cita mantiene el horario actual; el administrador revisará la disponibilidad al decidir.</p>}
    {role==='propietario'&&!available&&<p className="appointment-change-help">{!dataCurrent?'Actualiza la agenda para comprobar la fecha y el estado vigentes antes de solicitar otro cambio.':!estimatesKnown?'Primero debemos comprobar los presupuestos de esta cita. Reintenta su consulta si aparece un error.':cancelled?'Esta cita está cancelada.':past?'La fecha de esta cita ya pasó.':expired?'La reserva venció. Solicita un nuevo horario desde Mis vehículos.':'Esta solicitud ya tiene un presupuesto enviado o aprobado. El taller debe revisar cualquier cambio antes de modificar el servicio.'}</p>}
    {role==='propietario'&&open&&available&&!pending&&!loading&&!loadError&&<form id={`${baseId}-form`} className="stack-form appointment-change-form" onSubmit={submit}>
      <p>El propietario solicita el cambio y el administrador lo confirma. La fecha propuesta no reserva otro espacio mientras espera aprobación.</p>
      <label htmlFor={`${baseId}-kind`}>Tipo de cambio</label><select id={`${baseId}-kind`} value={kind} disabled={blocked} onChange={event=>setKind(event.target.value as 'cancel'|'reschedule')}><option value="reschedule">Reprogramar cita</option><option value="cancel">Cancelar cita</option></select>
      {kind==='reschedule'&&<label>Nueva fecha y hora preferida<input name="scheduledAt" type="datetime-local" min={minimumDate} required disabled={blocked}/></label>}
      <label>Motivo del cambio<textarea name="reason" required minLength={5} maxLength={1500} rows={3} disabled={blocked}/></label>
      <button className="primary" type="submit" disabled={blocked}>{busy?'Enviando solicitud…':kind==='cancel'?'Solicitar cancelación':'Solicitar reprogramación'}</button>
    </form>}
    {!loading&&!loadError&&changes.length===0&&<p className="appointment-change-help">Todavía no hay solicitudes de cambio para esta cita.</p>}
    {!loadError&&changes.length>0&&<ol className="appointment-change-history" aria-label="Historial de cambios de agenda">{changes.map(change=><li key={change.id}>
      <div className="appointment-change-summary"><strong>{changeLabels[change.kind]}</strong><span className="pill">{statusLabels[change.status]}</span></div>
      <small>Solicitada {displayDate(change.createdAt)}{change.decidedAt?` · Decidida ${displayDate(change.decidedAt)}`:''}</small>
      {change.kind==='reschedule'&&<p><strong>Fecha propuesta:</strong> {displayDate(change.scheduledAt)}</p>}
      <p className="appointment-change-text"><strong>Motivo:</strong> {change.reason}</p>{change.note&&<p className="appointment-change-text"><strong>Respuesta del taller:</strong> {change.note}</p>}
      {role==='administrador'&&change.status==='pending'&&<div className="stack-form appointment-change-decision"><label>Comentario sobre el cambio<textarea maxLength={1500} rows={3} value={decisionNotes[change.id]||''} disabled={blocked||loading} onChange={event=>setDecisionNotes(previous=>({...previous,[change.id]:event.target.value}))}/></label><div className="dialog-actions"><button className="secondary" type="button" disabled={blocked||loading} onClick={()=>void decide(change,'rejected')}>Rechazar cambio</button><button className="primary" type="button" disabled={blocked||loading||!available} onClick={()=>void decide(change,'approved')}>{busy?'Guardando decisión…':change.kind==='cancel'?'Aprobar cancelación':'Aprobar reprogramación'}</button></div>{!available&&<p className="appointment-change-help">{!dataCurrent?'No se puede aprobar con datos de agenda desactualizados. Reintenta la consulta o rechaza la solicitud con un comentario.':!estimatesKnown?'No se puede aprobar sin comprobar los presupuestos. Puedes reintentar la consulta o rechazar la solicitud con un comentario.':'La cita ya no admite este cambio. Puedes rechazar la solicitud con un comentario.'}</p>}</div>}
    </li>)}</ol>}
  </section>;
}
