import {useEffect,useState,type FormEvent} from 'react';
import {CarFront,ExternalLink,LoaderCircle,Plus,Search} from 'lucide-react';
import type {Role} from './domain';
import './server-garage.css';

interface SavedVehicle {
  id:string;make:string;model:string;modelYear:number;plate:string;vin:string|null;
  photoUrl:string|null;photoAuthor:string|null;photoSourceUrl:string|null;photoLicense:string|null;
}
interface VinResult {
  found:boolean;
  suggestions:{make:string|null;model:string|null;modelYear:number|null};
  source:{name:string;url:string;retrievedAt:string};
}

async function api<T>(path:string,options:RequestInit={}):Promise<T>{
  let response:Response;
  try{response=await fetch(path,{credentials:'same-origin',...options,headers:{...options.headers,'x-mycar-request':'same-origin'}});}
  catch{throw new Error('No hay conexión con la API de MyCar.');}
  const body=await response.json().catch(()=>null) as ({error?:string}&T)|null;
  if(!response.ok)throw new Error(body?.error||`Error del servidor (${response.status}).`);
  return body as T;
}

export function ServerGarage({role}: {role:Role}){
  const [vehicles,setVehicles]=useState<SavedVehicle[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [editing,setEditing]=useState(false);
  const [saving,setSaving]=useState(false);
  const [decoding,setDecoding]=useState(false);
  const [vin,setVin]=useState('');
  const [make,setMake]=useState('');
  const [model,setModel]=useState('');
  const [modelYear,setModelYear]=useState('');
  const [plate,setPlate]=useState('');
  const [source,setSource]=useState<VinResult['source']|null>(null);
  const [message,setMessage]=useState('');
  useEffect(()=>{
    if(role!=='propietario')return;
    let active=true;
    api<{vehicles:SavedVehicle[]}>('/api/vehicles').then(result=>{if(active)setVehicles(result.vehicles);}).catch(cause=>{if(active)setError(cause.message);}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[role]);
  if(role!=='propietario')return <section className="panel server-garage"><h2>Mis vehículos</h2><p>Esta sección requiere una cuenta de propietario.</p></section>;
  const decode=async()=>{
    setMessage('');setSource(null);
    const normalized=vin.trim().toUpperCase();
    if(!/^[A-HJ-NPR-Z0-9]{17}$/.test(normalized)){setMessage('Escribe un VIN válido de 17 caracteres o completa los datos manualmente.');return;}
    setDecoding(true);
    try{
      const query=modelYear?`?modelYear=${encodeURIComponent(modelYear)}`:'';
      const result=await api<VinResult>(`/api/vin/${normalized}${query}`);
      setSource(result.source);
      if(result.found){
        if(result.suggestions.make)setMake(result.suggestions.make);
        if(result.suggestions.model)setModel(result.suggestions.model);
        if(result.suggestions.modelYear)setModelYear(String(result.suggestions.modelYear));
        setMessage('Sugerencias cargadas. Revisa y corrige los campos antes de guardar.');
      }else setMessage('No hubo datos suficientes. Completa los campos manualmente.');
    }catch(cause){setMessage(`${cause instanceof Error?cause.message:'No se pudo consultar el VIN.'} Puedes continuar manualmente.`);}
    finally{setDecoding(false);}
  };
  const save=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setSaving(true);setError('');
    try{
      const result=await api<{vehicle:SavedVehicle}>('/api/vehicles',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({make,model,modelYear:Number(modelYear),plate,vin})});
      setVehicles(previous=>[result.vehicle,...previous]);
      setEditing(false);setVin('');setMake('');setModel('');setModelYear('');setPlate('');setSource(null);setMessage('Vehículo guardado en la cuenta.');
    }catch(cause){setError(cause instanceof Error?cause.message:'No se pudo guardar el vehículo.');}
    finally{setSaving(false);}
  };
  return <div className="server-garage">
    <div className="section-title"><div><span className="eyebrow">CUENTA DEL TALLER</span><h2>Mis vehículos</h2><p>Registros asociados a tu cuenta. Las fotos solo se muestran si fueron guardadas con fuente y licencia.</p></div><button className="primary" type="button" onClick={()=>setEditing(value=>!value)}><Plus size={17}/>{editing?'Cerrar formulario':'Agregar vehículo'}</button></div>
    {error&&<div className="info-banner error" role="alert">{error}</div>}
    {message&&<p className="server-garage-note" role="status">{message}</p>}
    {editing&&<form className="panel stack-form server-garage-form" onSubmit={save}>
      <h3>Datos del vehículo</h3>
      <p>El VIN es opcional. La consulta a NHTSA vPIC ofrece sugerencias; los campos siguen siendo editables.</p>
      <label>VIN<input value={vin} onChange={event=>setVin(event.target.value.toUpperCase())} maxLength={17} autoComplete="off" placeholder="17 caracteres"/></label>
      <button className="secondary" type="button" onClick={decode} disabled={decoding||saving}><Search size={16}/>{decoding?'Consultando VIN…':'Consultar VIN'}</button>
      {source&&<small className="server-garage-source">Fuente: <a href={source.url} target="_blank" rel="noreferrer">{source.name} <ExternalLink size={12}/></a> · Consultado {new Date(source.retrievedAt).toLocaleString('es-CR')}</small>}
      <div className="form-grid"><label>Marca<input value={make} onChange={event=>setMake(event.target.value)} maxLength={80} required/></label><label>Modelo<input value={model} onChange={event=>setModel(event.target.value)} maxLength={80} required/></label></div>
      <div className="form-grid"><label>Año<input type="number" value={modelYear} onChange={event=>setModelYear(event.target.value)} min={1886} max={2100} required/></label><label>Placa<input value={plate} onChange={event=>setPlate(event.target.value.toUpperCase())} maxLength={24} required/></label></div>
      <button className="primary" type="submit" disabled={saving}>{saving?<LoaderCircle size={16} className="loading-icon"/>:<CarFront size={16}/>} {saving?'Guardando…':'Guardar vehículo'}</button>
    </form>}
    {loading?<div className="panel server-garage-empty" role="status"><LoaderCircle className="loading-icon"/> Cargando vehículos…</div>:vehicles.length===0?<div className="panel server-garage-empty"><CarFront size={32}/><h3>No hay vehículos registrados</h3><p>Agrega tu primer vehículo para iniciar su historial.</p></div>:<div className="vehicle-grid">{vehicles.map(vehicle=><article className="panel garage-card" key={vehicle.id}><div className="panel-title"><span className="license">{vehicle.plate}</span></div>{vehicle.photoUrl&&vehicle.photoAuthor&&vehicle.photoSourceUrl&&vehicle.photoLicense?<figure className="vehicle-photo"><img src={vehicle.photoUrl} alt={`${vehicle.make} ${vehicle.model}, foto de referencia`} loading="lazy"/><figcaption>{vehicle.photoAuthor} · {vehicle.photoLicense} · <a href={vehicle.photoSourceUrl} target="_blank" rel="noreferrer">Fuente</a></figcaption></figure>:<div className="vehicle-photo-empty"><CarFront size={38}/><span>Sin fotografía acreditada</span></div>}<h3>{vehicle.make} {vehicle.model}</h3><p>{vehicle.modelYear} · {vehicle.plate}</p><small className="subtle">VIN: {vehicle.vin||'No registrado'}</small></article>)}</div>}
  </div>;
}
