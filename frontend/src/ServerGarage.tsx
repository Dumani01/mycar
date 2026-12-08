import {useEffect,useRef,useState,type FormEvent} from 'react';
import {CalendarDays,CarFront,ExternalLink,LoaderCircle,Plus,Search} from 'lucide-react';
import type {Role} from './domain';
import {VehicleMileage} from './VehicleMileage';
import {VehiclePhotoEditor} from './VehiclePhotoEditor';
import './server-garage.css';

interface SavedVehicle {
  id:string;make:string;model:string;modelYear:number;plate:string;vin:string|null;market:string|null;trimName:string|null;
  photoUrl:string|null;photoAuthor:string|null;photoSourceUrl:string|null;photoLicense:string|null;
}
interface VinResult {
  found:boolean;
  suggestions:{make:string|null;model:string|null;modelYear:number|null};
  source:{name:string;url:string;retrievedAt:string};
}
interface PlateResult {owners:string[];partial:boolean;suggestions:VinResult['suggestions'];source:VinResult['source']}
interface BookableService {id:string;name:string;estimatedMinutes:number}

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
  const [services,setServices]=useState<BookableService[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [editing,setEditing]=useState(false);
  const [saving,setSaving]=useState(false);
  const [decoding,setDecoding]=useState(false);
  const lookup=useRef<{sequence:number;controller:AbortController|null}>({sequence:0,controller:null});
  useEffect(()=>()=>{lookup.current.sequence++;lookup.current.controller?.abort();},[]);
  const [vin,setVin]=useState('');
  const [make,setMake]=useState('');
  const [model,setModel]=useState('');
  const [modelYear,setModelYear]=useState('');
  const [plate,setPlate]=useState('');
  const [plateResult,setPlateResult]=useState<PlateResult|null>(null);
  const [checkingPlate,setCheckingPlate]=useState(false);
  const plateLookup=useRef<{sequence:number;controller:AbortController|null}>({sequence:0,controller:null});
  useEffect(()=>()=>{plateLookup.current.sequence++;plateLookup.current.controller?.abort();},[]);
  const cancelPlate=()=>{plateLookup.current.sequence++;plateLookup.current.controller?.abort();setCheckingPlate(false);setPlateResult(null);};
  const [market,setMarket]=useState('');
  const [trimName,setTrimName]=useState('');
  const [plateChecked,setPlateChecked]=useState(false);
  const [source,setSource]=useState<VinResult['source']|null>(null);
  const [message,setMessage]=useState('');
  const [appointmentVehicle,setAppointmentVehicle]=useState<string|null>(null);
  const [appointmentService,setAppointmentService]=useState('');
  const [appointmentAt,setAppointmentAt]=useState('');
  const [appointmentReason,setAppointmentReason]=useState('');
  const [booking,setBooking]=useState(false);
  useEffect(()=>{
    if(role!=='propietario')return;
    let active=true;
    api<{vehicles:SavedVehicle[]}>('/api/vehicles').then(result=>{if(active)setVehicles(result.vehicles);}).catch(cause=>{if(active)setError(cause.message);}).finally(()=>{if(active)setLoading(false);});
    api<{services:BookableService[]}>('/api/services/bookable').then(result=>{if(active)setServices(result.services);}).catch(()=>{});
    return()=>{active=false;};
  },[role]);
  if(role!=='propietario')return <section className="panel server-garage"><h2>Mis vehículos</h2><p>Esta sección requiere una cuenta de propietario.</p></section>;
  const decode=async()=>{
    lookup.current.controller?.abort();
    const sequence=++lookup.current.sequence;
    const controller=new AbortController();lookup.current.controller=controller;
    setMessage('');setSource(null);
    const normalized=vin.trim().toUpperCase();
    if(!/^[A-HJ-NPR-Z0-9]{17}$/.test(normalized)){setMessage('Escribe un VIN válido de 17 caracteres o completa los datos manualmente.');return;}
    setDecoding(true);
    try{
      const query=modelYear?`?modelYear=${encodeURIComponent(modelYear)}`:'';
      const result=await api<VinResult>(`/api/vin/${normalized}${query}`,{signal:controller.signal});
      if(sequence!==lookup.current.sequence)return;
      setSource(result.source);
      if(result.found){
        if(result.suggestions.make)setMake(result.suggestions.make);
        if(result.suggestions.model)setModel(result.suggestions.model);
        if(result.suggestions.modelYear)setModelYear(String(result.suggestions.modelYear));
        setMessage('Sugerencias cargadas. Revisa y corrige los campos antes de guardar.');
      }else setMessage('No hubo datos suficientes. Completa los campos manualmente.');
    }catch(cause){if(sequence===lookup.current.sequence)setMessage(`${cause instanceof Error?cause.message:'No se pudo consultar el VIN.'} Puedes continuar manualmente.`);}
    finally{if(sequence===lookup.current.sequence)setDecoding(false);}
  };
  const cancelLookup=()=>{lookup.current.sequence++;lookup.current.controller?.abort();setDecoding(false);setSource(null);};
  const consultPlate=async()=>{
    cancelPlate();cancelLookup();setPlateChecked(true);setMessage('');
    if(vehicles.some(vehicle=>vehicle.plate.replace(/[ -]/g,'')===plate.trim().toUpperCase().replace(/[ -]/g,''))){setMessage('Este vehículo ya está registrado en tu cuenta.');return;}
    const sequence=++plateLookup.current.sequence,controller=new AbortController();plateLookup.current.controller=controller;setCheckingPlate(true);
    try{
      const result=await api<PlateResult>('/api/plates/lookup',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({plate}),signal:controller.signal});
      if(sequence!==plateLookup.current.sequence)return;
      setPlateResult(result);
      if(result.suggestions.make)setMake(result.suggestions.make);
      if(result.suggestions.model)setModel(result.suggestions.model);
      if(result.suggestions.modelYear)setModelYear(String(result.suggestions.modelYear));
      setMessage('Consulta recibida. Revisa los datos antes de guardar.');
    }catch(cause){if(sequence===plateLookup.current.sequence)setMessage(cause instanceof Error?cause.message:'No se pudo consultar la placa. Completa la ficha manualmente.');}
    finally{if(sequence===plateLookup.current.sequence)setCheckingPlate(false);}
  };
  const save=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();if(saving||decoding||checkingPlate)return;setSaving(true);setError('');
    try{
      const result=await api<{vehicle:SavedVehicle}>('/api/vehicles',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({make,model,modelYear:Number(modelYear),plate,vin,market,trimName})});
      setVehicles(previous=>[result.vehicle,...previous]);
      setEditing(false);setVin('');setMake('');setModel('');setModelYear('');setPlate('');setMarket('');setTrimName('');setPlateChecked(false);setSource(null);setMessage('Vehículo guardado en la cuenta.');
    }catch(cause){setError(cause instanceof Error?cause.message:'No se pudo guardar el vehículo.');}
    finally{setSaving(false);}
  };
  const reserve=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setBooking(true);setError('');
    try{
      const result=await api<{request:{expiresAt:string}}>('/api/requests',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({vehicleId:appointmentVehicle,serviceId:appointmentService,scheduledAt:new Date(appointmentAt).toISOString(),description:appointmentReason})});
      setMessage(`Horario reservado por 24 horas. Espera la confirmación del administrador antes de acudir. La reserva vence ${new Date(result.request.expiresAt).toLocaleString('es-CR')}.`);
      setAppointmentVehicle(null);setAppointmentService('');setAppointmentAt('');setAppointmentReason('');
    }catch(cause){setError(cause instanceof Error?cause.message:'No se pudo reservar el horario.');}
    finally{setBooking(false);}
  };
  return <div className="server-garage">
    <div className="section-title"><div><span className="eyebrow">CUENTA DEL TALLER</span><h2>Mis vehículos</h2><p>Registros asociados a tu cuenta. Las fotos solo se muestran si fueron guardadas con fuente y licencia.</p></div><button className="primary" type="button" disabled={saving} onClick={()=>{cancelLookup();cancelPlate();setEditing(value=>!value);}}><Plus size={17}/>{editing?'Cerrar formulario':'Agregar vehículo'}</button></div>
    {error&&<div className="info-banner error" role="alert">{error}</div>}
    {message&&<p className="server-garage-note" role="status">{message}</p>}
    {editing&&<form className="panel stack-form server-garage-form" onSubmit={save} onChangeCapture={()=>{cancelLookup();if(checkingPlate)cancelPlate();setMessage('');}}>
      <h3>Registra tu vehículo por placa</h3>
      <label>Placa<input value={plate} onChange={event=>{cancelPlate();setPlate(event.target.value.toUpperCase());setPlateChecked(false);}} maxLength={24} required placeholder="Número de placa"/></label>
      <button className="secondary" type="button" onClick={consultPlate} disabled={checkingPlate||saving||!/^[A-Z0-9 -]{2,24}$/.test(plate.trim())}>{checkingPlate?<LoaderCircle size={16} className="loading-icon"/>:<Search size={16}/>} {checkingPlate?'Consultando placa…':'Consultar placa'}</button>
      {plateResult&&<section className="plate-result" aria-label="Resultado registral" role="status"><h4>Propietario registral</h4>{plateResult.owners.length?<ul>{plateResult.owners.map((name,index)=><li key={index}>{name}</li>)}</ul>:<p>El proveedor no entregó el nombre del propietario. No se ha verificado la titularidad.</p>}<small>Fuente: <a href={plateResult.source.url} target="_blank" rel="noreferrer">{plateResult.source.name}</a> · {new Date(plateResult.source.retrievedAt).toLocaleString('es-CR')}{plateResult.partial?' · Respuesta parcial':''}</small><p>Referencia de consulta, no certificación de propiedad. Guardar el vehículo lo asocia a tu cuenta; no acredita su titularidad. El nombre consultado no se guarda ni se publica.</p></section>}

      {plateChecked&&vehicles.some(vehicle=>vehicle.plate.replace(/[ -]/g,'')===plate.trim().toUpperCase().replace(/[ -]/g,''))?<p role="status">Este vehículo ya aparece en tu garaje. Revisa su ficha más abajo.</p>:plateChecked&&<>
      <p>Completa marca, modelo, año, mercado y versión según tus documentos. El VIN es opcional; NHTSA vPIC puede sugerir marca, modelo y año, pero no confirma la placa ni la versión.</p>
      <label>VIN<input value={vin} onChange={event=>setVin(event.target.value.toUpperCase())} maxLength={17} autoComplete="off" placeholder="17 caracteres"/></label>
      <button className="secondary" type="button" onClick={decode} disabled={decoding||saving}><Search size={16}/>{decoding?'Consultando VIN…':'Consultar VIN'}</button>
      {source&&<small className="server-garage-source">Fuente: <a href={source.url} target="_blank" rel="noreferrer">{source.name} <ExternalLink size={12}/></a> · Consultado {new Date(source.retrievedAt).toLocaleString('es-CR')}</small>}
      <div className="form-grid"><label>Marca<input value={make} onChange={event=>setMake(event.target.value)} maxLength={80} required/></label><label>Modelo<input value={model} onChange={event=>setModel(event.target.value)} maxLength={80} required/></label></div>
      <div className="form-grid"><label>Año<input type="number" value={modelYear} onChange={event=>setModelYear(event.target.value)} min={1886} max={2100} required/></label><label>Mercado de origen<input value={market} onChange={event=>setMarket(event.target.value)} maxLength={80} placeholder="Por confirmar"/></label></div>
      <label>Versión o acabado<input value={trimName} onChange={event=>setTrimName(event.target.value)} maxLength={120} placeholder="Por confirmar"/></label>
      <button className="primary" type="submit" disabled={saving||decoding||checkingPlate}>{saving?<LoaderCircle size={16} className="loading-icon"/>:<CarFront size={16}/>} {saving?'Guardando…':'Guardar vehículo'}</button>
      </>}
    </form>}
    {appointmentVehicle&&<form className="panel stack-form server-garage-form" onSubmit={reserve}>
      <h3>Solicitar una cita</h3><p>La solicitud bloquea el único puesto durante 24 horas. El administrador debe confirmarla.</p>
      {services.length===0?<p>El taller todavía no ha configurado servicios con duración en su catálogo. No se puede reservar un horario.</p>:<><label>Servicio<select required value={appointmentService} onChange={event=>setAppointmentService(event.target.value)}><option value="">Selecciona un servicio</option>{services.map(service=><option key={service.id} value={service.id}>{service.name} · {service.estimatedMinutes} min</option>)}</select></label><label>Fecha y hora preferida<input type="datetime-local" required value={appointmentAt} onChange={event=>setAppointmentAt(event.target.value)}/></label><label>Motivo<textarea required minLength={5} maxLength={1500} value={appointmentReason} onChange={event=>setAppointmentReason(event.target.value)}/></label><button className="primary" type="submit" disabled={booking}>{booking?'Reservando…':'Solicitar horario'}</button></>}
      <button className="secondary" type="button" onClick={()=>setAppointmentVehicle(null)}>Cerrar</button>
    </form>}
    {loading?<div className="panel server-garage-empty" role="status"><LoaderCircle className="loading-icon"/> Cargando vehículos…</div>:vehicles.length===0?<div className="panel server-garage-empty"><CarFront size={32}/><h3>No hay vehículos registrados</h3><p>Agrega tu primer vehículo para iniciar su historial.</p></div>:<div className="vehicle-grid">{vehicles.map(vehicle=><article className="panel garage-card" key={vehicle.id}><div className="panel-title"><span className="license">{vehicle.plate}</span></div>{vehicle.photoUrl&&vehicle.photoAuthor&&vehicle.photoSourceUrl&&vehicle.photoLicense?<figure className="vehicle-photo"><img src={vehicle.photoUrl} alt={`${vehicle.make} ${vehicle.model}, foto de referencia`} loading="lazy"/><figcaption>{vehicle.photoAuthor} · {vehicle.photoLicense} · <a href={vehicle.photoSourceUrl} target="_blank" rel="noreferrer">Fuente</a></figcaption></figure>:<div className="vehicle-photo-empty"><CarFront size={38}/><span>Sin fotografía acreditada</span></div>}<h3>{vehicle.make} {vehicle.model}</h3><p>{vehicle.modelYear} · {vehicle.plate}</p><small className="subtle">Mercado: {vehicle.market||'Por confirmar'} · Versión: {vehicle.trimName||'Por confirmar'} · VIN: {vehicle.vin||'No registrado'}</small><VehiclePhotoEditor vehicle={vehicle} onSave={photo=>setVehicles(previous=>previous.map(item=>item.id===vehicle.id?{...item,...photo}:item))}/><VehicleMileage vehicleId={vehicle.id}/><button className="secondary server-garage-book" type="button" onClick={()=>{setAppointmentVehicle(vehicle.id);setAppointmentService('');setMessage('');}}><CalendarDays size={16}/> Solicitar cita</button></article>)}</div>}
  </div>;
}
