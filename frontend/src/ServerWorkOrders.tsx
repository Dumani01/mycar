import {useEffect,useState} from 'react';
import {ClipboardCheck,LoaderCircle,Wrench} from 'lucide-react';
import type {Role} from './domain';
import './server-work-orders.css';
import {ServerSupplements} from './ServerSupplements';

interface CheckRow {positionNo:number;label:string;completedBy:string|null}
interface OrderRow {id:string;estimateId:string;mechanicId:string;status:'assigned'|'in_progress'|'ready'|'closed';notes:string|null;subject:string;make:string;model:string;modelYear:number;plate:string;checks:CheckRow[]}

async function api<T>(path:string,options:RequestInit={}):Promise<T>{
  let response:Response;
  try{response=await fetch(path,{credentials:'same-origin',...options,headers:{...options.headers,'x-mycar-request':'same-origin'}});}
  catch{throw new Error('No hay conexión con la API de MyCar.');}
  const body=await response.json().catch(()=>null) as ({error?:string}&T)|null;
  if(!response.ok)throw new Error(body?.error||`Error del servidor (${response.status}).`);
  return body as T;
}

const statusText:Record<OrderRow['status'],string>={assigned:'Asignada',in_progress:'En ejecución',ready:'Lista para cierre',closed:'Cerrada'};

export function ServerWorkOrders({role,history=false}:{role:Role;history?:boolean}){
  const [supplementBlocks,setSupplementBlocks]=useState<Record<string,boolean>>({});
  const [orders,setOrders]=useState<OrderRow[]>([]);
  const [loading,setLoading]=useState(true);
  const [current,setCurrent]=useState(false);
  const [refreshing,setRefreshing]=useState(true);
  const [loadError,setLoadError]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [refresh,setRefresh]=useState(0);
  const [drafts,setDrafts]=useState<Record<string,{notes:string;positions:number[]}>>({});
  useEffect(()=>{let active=true;setCurrent(false);setRefreshing(true);setLoadError('');api<{orders:OrderRow[]}>('/api/work-orders').then(result=>{if(active){setOrders(result.orders);setDrafts(Object.fromEntries(result.orders.map(order=>[order.id,{notes:order.notes||'',positions:order.checks.filter(item=>item.completedBy).map(item=>item.positionNo)}])));setCurrent(true);}}).catch(cause=>{if(active)setLoadError(cause instanceof Error?cause.message:'No se pudieron consultar las órdenes.');}).finally(()=>{if(active){setLoading(false);setRefreshing(false);}});return()=>{active=false;};},[refresh,role]);
  const actionsBlocked=busy||!current;
  const reload=()=>{setCurrent(false);setRefresh(value=>value+1);};
  const run=async(path:string,method:'POST'|'PUT',body:object|undefined,success:string)=>{if(actionsBlocked)return;setBusy(true);setError('');setMessage('');try{await api(path,{method,headers:body?{'content-type':'application/json'}:{},body:body?JSON.stringify(body):undefined});setMessage(success);reload();}catch(cause){setError(cause instanceof Error?cause.message:'No se pudo completar la acción.');}finally{setBusy(false);}};
  const shown=orders.filter(order=>history?order.status==='closed':order.status!=='closed');
  return <div className="server-work-orders"><div className="section-title"><div><span className="eyebrow">SERVICIOS DEL TALLER</span><h2>{history?'Historial de servicios':'Órdenes de trabajo'}</h2><p>{role==='mecanico'?'Documenta únicamente tus órdenes asignadas.':role==='administrador'?'Supervisa el avance y autoriza el cierre.':'Consulta el estado del trabajo de tu vehículo.'}</p></div></div>
    {loadError&&<div className="info-banner error" role="alert"><span>No se pudieron actualizar las órdenes. Los datos anteriores pueden estar desactualizados. {loadError}</span><button className="secondary" type="button" disabled={busy||refreshing} onClick={reload}>Reintentar órdenes</button></div>}
    {refreshing&&!loading&&<p role="status">Actualizando órdenes…</p>}
    {error&&<div className="info-banner error" role="alert">{error}</div>}{message&&<p className="server-requests-message" role="status">{current?message:'Operación registrada. Reintenta la consulta para comprobar el estado vigente.'}</p>}
    {loading?<section className="panel server-garage-empty" role="status"><LoaderCircle className="loading-icon"/> Cargando órdenes…</section>:shown.length===0?<section className="panel server-garage-empty"><Wrench size={30}/><h3>{loadError?'Órdenes sin comprobar':history?'Todavía no hay servicios cerrados':'No hay órdenes en esta sección'}</h3></section>:shown.map(order=>{const draft=drafts[order.id]||{notes:order.notes||'',positions:[]};return <section className="panel server-work-order" data-order-id={order.id} key={order.id}><div className="panel-title"><div><span className="eyebrow">{order.plate} · {order.make} {order.model} {order.modelYear}</span><h3>{order.subject}</h3></div><span className="pill">{statusText[order.status]}</span></div><p>Orden {order.id.slice(0,8).toUpperCase()}</p>
      {role==='mecanico'&&order.status==='assigned'&&<button className="primary" type="button" disabled={actionsBlocked} onClick={()=>void run(`/api/work-orders/${order.id}/start`,'POST',undefined,'Trabajo iniciado.')}>Iniciar trabajo</button>}
      {(role==='mecanico'||order.status!=='assigned')&&<div className="server-work-checks"><h4><ClipboardCheck size={16}/> Checklist</h4>{order.checks.map(item=><label key={item.positionNo}><input type="checkbox" checked={draft.positions.includes(item.positionNo)} disabled={actionsBlocked||role!=='mecanico'||order.status!=='in_progress'} onChange={event=>setDrafts(previous=>({...previous,[order.id]:{...draft,positions:event.target.checked?[...draft.positions,item.positionNo]:draft.positions.filter(position=>position!==item.positionNo)}}))}/>{item.label}</label>)}</div>}
      {(role==='mecanico'||order.notes)&&<label className="server-work-notes">Observaciones<textarea value={draft.notes} maxLength={2500} readOnly={actionsBlocked||role!=='mecanico'||order.status!=='in_progress'} onChange={event=>setDrafts(previous=>({...previous,[order.id]:{...draft,notes:event.target.value}}))}/></label>}
      {role==='mecanico'&&order.status==='in_progress'&&<div className="server-work-actions"><button className="secondary" type="button" disabled={actionsBlocked} onClick={()=>void run(`/api/work-orders/${order.id}/progress`,'PUT',{notes:draft.notes,completedPositions:draft.positions},'Avance guardado.')}>Guardar avance</button><button className="primary" type="button" onClick={async()=>{if(actionsBlocked)return;setBusy(true);setError('');setMessage('');try{await api(`/api/work-orders/${order.id}/progress`,{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({notes:draft.notes,completedPositions:draft.positions})});await api(`/api/work-orders/${order.id}/ready`,{method:'POST'});setMessage('Orden enviada para cierre.');reload();}catch(cause){setError(cause instanceof Error?cause.message:'No se pudo solicitar el cierre.');}finally{setBusy(false);}}} disabled={actionsBlocked||supplementBlocks[order.id]!==false}>Solicitar cierre</button></div>}
      {role==='administrador'&&order.status==='ready'&&<button className="primary" type="button" disabled={actionsBlocked||supplementBlocks[order.id]!==false} onClick={()=>void run(`/api/work-orders/${order.id}/close`,'POST',undefined,'Orden cerrada y añadida al historial.')}>Cerrar servicio</button>}
      <ServerSupplements order={order} role={role} revision={refresh} disabled={actionsBlocked} onBlocked={value=>setSupplementBlocks(previous=>previous[order.id]===value?previous:{...previous,[order.id]:value})} onUpdated={reload}/>
    </section>;})}
  </div>;
}
