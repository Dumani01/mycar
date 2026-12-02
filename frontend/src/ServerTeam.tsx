import {useEffect,useState,type FormEvent} from 'react';
import {LoaderCircle,UserPlus} from 'lucide-react';
import './server-team.css';

interface Mechanic {id:string;fullName:string}

async function api<T>(path:string,options:RequestInit={}):Promise<T>{
  let response:Response;
  try{response=await fetch(path,{credentials:'same-origin',...options,headers:{...options.headers,'x-mycar-request':'same-origin'}});}
  catch{throw new Error('No hay conexión con la API de MyCar.');}
  const body=await response.json().catch(()=>null) as ({error?:string}&T)|null;
  if(!response.ok)throw new Error(body?.error||`Error del servidor (${response.status}).`);
  return body as T;
}

export function ServerTeam(){
  const [mechanics,setMechanics]=useState<Mechanic[]>([]);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [fullName,setFullName]=useState('');
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  useEffect(()=>{let active=true;api<{mechanics:Mechanic[]}>('/api/mechanics').then(result=>{if(active)setMechanics(result.mechanics);}).catch(cause=>{if(active)setError(cause.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[]);
  const create=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setBusy(true);setError('');setMessage('');
    try{const result=await api<{mechanic:Mechanic}>('/api/staff/mechanics',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({fullName,email,password})});setMechanics(previous=>[...previous,result.mechanic].sort((a,b)=>a.fullName.localeCompare(b.fullName)));setFullName('');setEmail('');setPassword('');setMessage('Cuenta de mecánico creada. Entrégale sus credenciales por un canal seguro.');}
    catch(cause){setError(cause instanceof Error?cause.message:'No se pudo crear la cuenta.');}
    finally{setBusy(false);}
  };
  return <div className="server-team"><div className="section-title"><div><span className="eyebrow">ADMINISTRACIÓN DEL TALLER</span><h2>Equipo de trabajo</h2><p>Crea cuentas de mecánico para asignar órdenes aprobadas.</p></div></div>
    {error&&<div className="info-banner error" role="alert">{error}</div>}{message&&<p className="server-requests-message" role="status">{message}</p>}
    <div className="two-column"><section className="panel"><h3>Mecánicos activos</h3>{loading?<p role="status"><LoaderCircle className="loading-icon"/> Cargando equipo…</p>:mechanics.length===0?<p>Todavía no hay mecánicos registrados.</p>:<ul className="server-team-list">{mechanics.map(mechanic=><li key={mechanic.id}>{mechanic.fullName}</li>)}</ul>}</section>
    <section className="panel"><h3><UserPlus size={18}/> Agregar mecánico</h3><form className="stack-form" onSubmit={create}><label>Nombre completo<input required maxLength={160} value={fullName} onChange={event=>setFullName(event.target.value)}/></label><label>Correo electrónico<input required type="email" maxLength={254} value={email} onChange={event=>setEmail(event.target.value)}/></label><label>Contraseña inicial<input required type="password" minLength={12} maxLength={72} autoComplete="new-password" value={password} onChange={event=>setPassword(event.target.value)}/></label><button className="primary" type="submit" disabled={busy}>{busy?'Creando…':'Crear cuenta'}</button></form></section></div>
  </div>;
}
