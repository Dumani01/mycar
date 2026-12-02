import {useEffect,useState,type FormEvent} from 'react';
import {BookOpen,LoaderCircle,Plus} from 'lucide-react';

interface CatalogService {
  id:string;code:string;name:string;category:'servicio'|'repuesto'|'mano_obra';description:string|null;estimatedMinutes:number|null;
  isActive:number|boolean;priceCRC:string|null;priceUSD:string|null;
}

async function catalogApi<T>(path:string,options:RequestInit={}):Promise<T>{
  let response:Response;
  try{response=await fetch(path,{credentials:'same-origin',...options,headers:{...options.headers,'x-mycar-request':'same-origin'}});}
  catch{throw new Error('No hay conexión con la API de MyCar.');}
  const body=await response.json().catch(()=>null) as ({error?:string}&T)|null;
  if(!response.ok)throw new Error(body?.error||`Error del servidor (${response.status}).`);
  return body as T;
}

export function ServerCatalog(){
  const [services,setServices]=useState<CatalogService[]>([]);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [category,setCategory]=useState<'servicio'|'repuesto'|'mano_obra'>('servicio');
  useEffect(()=>{let active=true;catalogApi<{services:CatalogService[]}>('/api/services').then(result=>{if(active)setServices(result.services);}).catch(cause=>{if(active)setError(cause.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[]);
  const save=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setError('');setMessage('');setSaving(true);
    const form=event.currentTarget;const data=new FormData(form);
    try{
      const result=await catalogApi<{service:CatalogService}>('/api/services',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code:String(data.get('code')),name:String(data.get('name')),category,description:String(data.get('description')),estimatedMinutes:category==='servicio'?Number(data.get('estimatedMinutes')):null,priceCRC:String(data.get('priceCRC')||''),priceUSD:String(data.get('priceUSD')||'')})});
      setServices(previous=>[...previous,result.service].sort((a,b)=>a.name.localeCompare(b.name,'es')));
      setMessage('Elemento guardado en el catálogo del taller.');form.reset();setCategory('servicio');
    }catch(cause){setError(cause instanceof Error?cause.message:'No se pudo guardar el servicio.');}
    finally{setSaving(false);}
  };
  const money=(value:string|null,currency:'CRC'|'USD')=>value===null?'Sin precio':new Intl.NumberFormat('es-CR',{style:'currency',currency}).format(Number(value));
  return <div className="server-garage">
    <div className="section-title"><div><span className="eyebrow">CATÁLOGO DEL TALLER</span><h2>Servicios y duración</h2><p>Un puesto disponible. Cada precio se registra por moneda; no se convierte automáticamente.</p></div></div>
    {error&&<div className="info-banner error" role="alert">{error}</div>}{message&&<p role="status">{message}</p>}
    <form className="panel stack-form server-garage-form" onSubmit={save}>
      <h3>Agregar servicio</h3>
      <div className="form-grid"><label>Código<input name="code" required minLength={2} maxLength={40} pattern="[A-Za-z0-9_-]+" placeholder="ACEITE"/></label><label>Nombre<input name="name" required maxLength={160} placeholder="Cambio de aceite"/></label></div>
      <label>Categoría<select name="category" value={category} onChange={event=>setCategory(event.target.value as typeof category)}><option value="servicio">Servicio</option><option value="repuesto">Repuesto</option><option value="mano_obra">Mano de obra</option></select></label>
      <label>Descripción<textarea name="description" maxLength={5000}/></label>
      {category==='servicio'&&<div className="form-grid"><label>Duración en minutos<input name="estimatedMinutes" type="number" required min={1} max={1440} step={1}/></label><div/></div>}
      <div className="form-grid"><label>Precio CRC, opcional<input name="priceCRC" inputMode="decimal" pattern="(?:0|[1-9][0-9]{0,11})(?:\.[0-9]{1,2})?" placeholder="Sin precio hasta confirmarlo"/></label><label>Precio USD, opcional<input name="priceUSD" inputMode="decimal" pattern="(?:0|[1-9][0-9]{0,11})(?:\.[0-9]{1,2})?" placeholder="Sin precio hasta confirmarlo"/></label></div>
      <small className="subtle">El IVA del 13 % se desglosará al emitir un presupuesto. Aquí no se inventan precios.</small>
      <button className="primary" type="submit" disabled={saving}>{saving?<LoaderCircle size={16} className="loading-icon"/>:<Plus size={16}/>} {saving?'Guardando…':'Guardar servicio'}</button>
    </form>
    {loading?<div className="panel server-garage-empty" role="status"><LoaderCircle className="loading-icon"/> Cargando catálogo…</div>:services.length===0?<div className="panel server-garage-empty"><BookOpen size={30}/><h3>Catálogo vacío</h3><p>Agrega un servicio y su duración para habilitar las reservas.</p></div>:<div className="agent-grid">{services.map(service=><article className="panel service-card" key={service.id}><span className="eyebrow">{service.code} · {service.category==='mano_obra'?'Mano de obra':service.category==='repuesto'?'Repuesto':'Servicio'}</span><h3>{service.name}</h3><p>{service.description||'Sin descripción'}</p><small>{service.estimatedMinutes===null?'Duración: no aplica':`Duración: ${service.estimatedMinutes} min`}</small><div className="server-catalog-prices"><span>CRC: {money(service.priceCRC,'CRC')}</span><span>USD: {money(service.priceUSD,'USD')}</span></div></article>)}</div>}
  </div>;
}
