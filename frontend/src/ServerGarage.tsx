import {useEffect,useRef,useState,type FormEvent} from 'react';
import {CalendarDays,CarFront,ExternalLink,LoaderCircle,Plus,Search,Trash2} from 'lucide-react';
import type {Role} from './domain';
import {VehicleMileage} from './VehicleMileage';
import {VehiclePhotoEditor} from './VehiclePhotoEditor';
import {AppointmentCalendar,appointmentLocalToUtc} from './components/ui/appointment-calendar';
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
interface PlateRegistrySection {hasRecords:boolean|null;items:{summary:string|null;date:string|null}[]}
interface PlateResult {
  owners:string[];ownerDataStatus:'available'|'withheld'|'partial'|'unavailable';partial:boolean;sandbox:boolean;charged:boolean|null;
  ownerHistory:{name:string;identificationType:string|null;date:string|null;category:string|null;movement:string|null}[];
  historyDataStatus:'available'|'withheld'|'partial'|'error'|'unavailable';historyError:string|null;historyPartial:boolean;historyCharged:boolean|null;historyTotalRecords:number;historyOwnerChanges:number|null;chargedQueries:number;chargeStatusUnknown:boolean;
  suggestions:VinResult['suggestions'];source:VinResult['source'];
  vehicle:{plate:string|null;category:string|null;capacity:string|null;color:string|null;currentState:string|null;fiscalValue:string|null;currency:string|null;vin:string|null;body:string|null;traction:string|null;usage:string|null};
  engine:{displacement:string|null;cylinders:string|null;fuel:string|null;power:string|null};
  registry:{liens:PlateRegistrySection;annotations:PlateRegistrySection;infractions:PlateRegistrySection;liftings:PlateRegistrySection};
  inspection:{month:string|null;note:string|null;dueDate:string|null;dueStatus:string|null;dueNote:string|null};
  estimates:{marchamo:number|null;transfer:number|null;currency:string;referential:boolean};
  image:{url:string;attribution:string|null;page:string|null;license:string|null}|null;
}
interface BookableService {id:string;name:string;estimatedMinutes:number}
type PlateClass='PARTICULAR'|'CL'|'MOT';

function PlateRegistryStatus({label,section}:{label:string;section:PlateRegistrySection}){
  const state=section.hasRecords===true?'Con registros':section.hasRecords===false?'Sin registros reportados':'No disponible';
  const tone=section.hasRecords===true?'reported':section.hasRecords===false?'clear':'unknown';
  return <div className="plate-registry-row"><div className="plate-registry-label"><strong>{label}</strong><span className={`plate-registry-state ${tone}`}>{state}</span></div>{section.items.length>0&&<ul>{section.items.map((item,index)=><li key={`${item.date||'item'}-${index}`}>{item.summary}{item.date?` · ${item.date}`:''}</li>)}</ul>}</div>;
}

function formatCrc(amount:number|null){return amount===null?null:new Intl.NumberFormat('es-CR',{style:'currency',currency:'CRC',maximumFractionDigits:0}).format(amount);}
function comparablePlate(value:string){return value.toUpperCase().replace(/[ -]/g,'');}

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
  const [deleteConfirmVehicleId,setDeleteConfirmVehicleId]=useState<string|null>(null);
  const [deletingVehicleId,setDeletingVehicleId]=useState<string|null>(null);
  const [deleteError,setDeleteError]=useState('');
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
  const [plateClass,setPlateClass]=useState<PlateClass>('PARTICULAR');
  const [plateResult,setPlateResult]=useState<PlateResult|null>(null);
  const [checkingPlate,setCheckingPlate]=useState(false);
  const [plateNotice,setPlateNotice]=useState('');
  const [plateNoticeKind,setPlateNoticeKind]=useState<'info'|'success'|'error'>('info');
  const plateLookup=useRef<{sequence:number;controller:AbortController|null}>({sequence:0,controller:null});
  useEffect(()=>()=>{plateLookup.current.sequence++;plateLookup.current.controller?.abort();},[]);
  const cancelPlate=()=>{plateLookup.current.sequence++;plateLookup.current.controller?.abort();setCheckingPlate(false);setPlateResult(null);setPlateNotice('');setPlateNoticeKind('info');};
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
  const [availability,setAvailability]=useState<'idle'|'checking'|'available'|'busy'|'error'>('idle');
  useEffect(()=>{
    if(role!=='propietario')return;
    let active=true;
    api<{vehicles:SavedVehicle[]}>('/api/vehicles').then(result=>{if(active)setVehicles(result.vehicles);}).catch(cause=>{if(active)setError(cause.message);}).finally(()=>{if(active)setLoading(false);});
    api<{services:BookableService[]}>('/api/services/bookable').then(result=>{if(active)setServices(result.services);}).catch(()=>{});
    return()=>{active=false;};
  },[role]);
  useEffect(()=>{
    const scheduledAt=appointmentLocalToUtc(appointmentAt);
    if(!appointmentService||!scheduledAt){setAvailability('idle');return;}
    const controller=new AbortController();
    const timer=window.setTimeout(()=>{
      setAvailability('checking');
      const query=new URLSearchParams({serviceId:appointmentService,scheduledAt});
      api<{available:boolean}>(`/api/availability?${query}`,{signal:controller.signal})
        .then(result=>setAvailability(result.available?'available':'busy'))
        .catch(cause=>{if(!controller.signal.aborted)setAvailability('error');});
    },250);
    return()=>{window.clearTimeout(timer);controller.abort();};
  },[appointmentService,appointmentAt]);
  const registeredPlateVehicle=vehicles.find(vehicle=>comparablePlate(vehicle.plate)===comparablePlate(plate));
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
    const alreadyRegistered=vehicles.find(vehicle=>comparablePlate(vehicle.plate)===comparablePlate(plate));
    const sequence=++plateLookup.current.sequence,controller=new AbortController();plateLookup.current.controller=controller;setCheckingPlate(true);
    setPlateNotice('Consultando la ficha y el historial en el Registro. Puede tardar unos segundos.');setPlateNoticeKind('info');
    try{
      const result=await api<PlateResult>('/api/plates/lookup',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({plate,vehicleClass:plateClass}),signal:controller.signal});
      if(sequence!==plateLookup.current.sequence)return;
      setPlateResult(result);
      if(!alreadyRegistered){
        if(result.suggestions.make)setMake(result.suggestions.make);
        if(result.suggestions.model)setModel(result.suggestions.model);
        if(result.suggestions.modelYear)setModelYear(String(result.suggestions.modelYear));
        if(result.vehicle.vin)setVin(result.vehicle.vin);
      }
      const resultMessage=alreadyRegistered
        ? `Consulta lista. ${alreadyRegistered.make} ${alreadyRegistered.model} ya está en tu garaje; no se creará un registro duplicado.`
        : result.owners.length
        ? `Consulta lista: se recibió el titular actual y ${result.ownerHistory.length} registros de historial.`
        : 'La ficha del vehículo llegó; revisa el titular y el historial en el resultado.';
      setMessage(resultMessage);setPlateNotice(resultMessage);setPlateNoticeKind('success');
    }catch(cause){if(sequence===plateLookup.current.sequence){const failure=cause instanceof Error?cause.message:'No se pudo consultar la placa. Completa la ficha manualmente.';setMessage(failure);setPlateNotice(failure);setPlateNoticeKind('error');}}
    finally{if(sequence===plateLookup.current.sequence)setCheckingPlate(false);}
  };
  const save=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();if(saving||decoding||checkingPlate)return;if(plateResult?.sandbox){setError('La ficha DEMO es ficticia y no se puede guardar como vehículo. Usa una placa real.');return;}setSaving(true);setError('');
    try{
      const result=await api<{vehicle:SavedVehicle}>('/api/vehicles',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({make,model,modelYear:Number(modelYear),plate,vin,market,trimName})});
      setVehicles(previous=>[result.vehicle,...previous]);
      setEditing(false);setVin('');setMake('');setModel('');setModelYear('');setPlate('');setPlateClass('PARTICULAR');setPlateResult(null);setMarket('');setTrimName('');setPlateChecked(false);setSource(null);setMessage('Vehículo guardado en la cuenta.');
    }catch(cause){setError(cause instanceof Error?cause.message:'No se pudo guardar el vehículo.');}
    finally{setSaving(false);}
  };
  const deleteVehicle=async(vehicle:SavedVehicle)=>{
    if(deletingVehicleId)return;
    setDeletingVehicleId(vehicle.id);setDeleteError('');setError('');setMessage('');
    try{
      await api<{deleted:boolean}>(`/api/vehicles/${encodeURIComponent(vehicle.id)}`,{method:'DELETE'});
      setVehicles(previous=>previous.filter(item=>item.id!==vehicle.id));
      setDeleteConfirmVehicleId(null);
      if(appointmentVehicle===vehicle.id){setAppointmentVehicle(null);setAppointmentService('');setAppointmentAt('');setAppointmentReason('');setAvailability('idle');}
      setMessage(`${vehicle.make} ${vehicle.model} se eliminó del garaje junto con sus lecturas de kilometraje.`);
    }catch(cause){setDeleteError(cause instanceof Error?cause.message:'No se pudo eliminar el vehículo.');}
    finally{setDeletingVehicleId(null);}
  };
  const reserve=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();const scheduledAt=appointmentLocalToUtc(appointmentAt);if(!scheduledAt){setError('Selecciona una fecha y hora futura para continuar.');return;}if(availability==='busy'){setError('Ese horario ya está ocupado. Selecciona otra fecha u hora.');return;}setBooking(true);setError('');
    try{
      const result=await api<{request:{expiresAt:string}}>('/api/requests',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({vehicleId:appointmentVehicle,serviceId:appointmentService,scheduledAt,description:appointmentReason})});
      setMessage(`Horario reservado por 24 horas. Espera la confirmación del administrador antes de acudir. La reserva vence ${new Date(result.request.expiresAt).toLocaleString('es-CR')}.`);
      setAppointmentVehicle(null);setAppointmentService('');setAppointmentAt('');setAppointmentReason('');setAvailability('idle');
    }catch(cause){setError(cause instanceof Error?cause.message:'No se pudo reservar el horario.');}
    finally{setBooking(false);}
  };
  return <div className="server-garage">
    <div className="section-title"><div><span className="eyebrow">CUENTA DEL TALLER</span><h2>Mis vehículos</h2><p>Registros asociados a tu cuenta. Las fotos solo se muestran si fueron guardadas con fuente y licencia.</p></div><button className="primary" type="button" disabled={saving} onClick={()=>{cancelLookup();cancelPlate();setEditing(value=>!value);}}><Plus size={17}/>{editing?'Cerrar formulario':'Agregar vehículo'}</button></div>
    {error&&<div className="info-banner error" role="alert">{error}</div>}
    {message&&<p className="server-garage-note" role="status">{message}</p>}
    {editing&&<form className="panel stack-form server-garage-form" onSubmit={save} onChangeCapture={()=>{cancelLookup();if(checkingPlate)cancelPlate();setMessage('');}}>
      <h3>Registra tu vehículo por placa</h3>
      <label>Tipo de placa<select value={plateClass} onChange={event=>{cancelPlate();setPlateClass(event.target.value as PlateClass);setPlateChecked(false);setPlateResult(null);setMessage('');}} disabled={checkingPlate||saving}><option value="PARTICULAR">Particular / automóvil</option><option value="CL">Carga liviana (CL)</option><option value="MOT">Motocicleta (M / MOT)</option></select></label>
      <label>Placa<input value={plate} onChange={event=>{cancelPlate();setPlate(event.target.value.toUpperCase());setPlateChecked(false);setPlateResult(null);}} maxLength={24} required placeholder={plateClass==='CL'?'Número sin el prefijo CL':plateClass==='MOT'?'Número sin el prefijo M':'ABC123 o número de placa'}/></label>
      <small className="plate-query-disclosure">La API permite consultar particulares, carga liviana (CL) y motocicletas (M/MOT). Taxi, bus, camión pesado, bicimoto y vehículos especiales no están habilitados por este proveedor; puedes registrar esos vehículos manualmente. La ficha e historial pueden descontar hasta 2 créditos; las placas DEMO son gratuitas.</small>
      <button className="secondary" type="button" onClick={consultPlate} disabled={checkingPlate||saving||!/^[A-Z0-9 -]{1,24}$/.test(plate.trim())}>{checkingPlate?<LoaderCircle size={16} className="loading-icon"/>:<Search size={16}/>} {checkingPlate?'Consultando placa…':'Consultar en el Registro'}</button>
      {plateNotice&&<p className={`plate-query-notice ${plateNoticeKind}`} role={plateNoticeKind==='error'?'alert':'status'} aria-live={plateNoticeKind==='error'?'assertive':'polite'}>{plateNotice}</p>}
      {plateResult&&<section className="plate-result" aria-label="Ficha consultada del vehículo" role="status">
        <div className="plate-result-heading"><div><span className="eyebrow">FICHA DEL REGISTRO</span><h4>{plateResult.suggestions.make||'Vehículo'} {plateResult.suggestions.model||''}</h4><p>{plateResult.suggestions.modelYear||'Año no informado'} · Placa {plateResult.vehicle.plate||plate}</p></div><span className="license">{plateResult.sandbox?'PRUEBA':plateResult.vehicle.plate||plate}</span></div>
        {plateResult.sandbox&&<p className="plate-sandbox-note">Datos ficticios del entorno de prueba; no corresponden a un vehículo real y no se pueden guardar.</p>}
        {plateResult.partial&&<p className="plate-query-warning">El Registro devolvió una ficha parcial. Los campos ausentes quedan sin confirmar.</p>}
        <div className={`plate-current-owner${plateResult.owners.length?' has-owner':''}`}><strong>Titular registral actual</strong>{plateResult.owners.length?<ul>{plateResult.owners.map((name,index)=><li key={`${name}-${index}`}>{name}</li>)}</ul>:<p>{plateResult.ownerDataStatus==='withheld'
          ? 'El proveedor devolvió el registro, pero el nombre del titular viene oculto para esta cuenta API. La cuenta debe estar identificada y habilitada para recibir datos de propietarios.'
          : plateResult.ownerDataStatus==='partial'
            ? 'La respuesta registral llegó incompleta y no incluyó el titular. Esta consulta parcial no se cobra; vuelve a intentar más tarde.'
            : 'El proveedor no incluyó el nombre del titular en esta respuesta. MyCar no inventa ese dato; revisa con el proveedor que tu cuenta API tenga acceso a datos de propietarios.'}</p>}</div>
        <section className="plate-owner-history" aria-label="Historial registral de propietarios">
          <div className="plate-owner-history-heading"><strong>Últimos titulares registrados</strong><span>{plateResult.historyTotalRecords} registros · {plateResult.historyOwnerChanges===null?'cambios de dueño sin confirmar':`${plateResult.historyOwnerChanges} cambios de dueño`}</span></div>
          {plateResult.ownerHistory.length>0?<ol className="plate-owner-history-list">{plateResult.ownerHistory.map((entry,index)=><li key={`${entry.name}-${entry.date||index}`} className="plate-owner-history-item">
            <div><span className="plate-owner-history-number">#{Math.max(1,plateResult.historyTotalRecords-index)}</span><strong>{entry.name}</strong>{entry.identificationType&&<small>{entry.identificationType}</small>}</div>
            <div className="plate-owner-history-meta"><span>{entry.category==='DATOS_DEL_DUENO'?'Actualización de datos':entry.category==='CAMBIO_DE_DUENO'?'Traspaso':entry.category||'Registro'}</span>{entry.date&&<time>{entry.date}</time>}</div>
          </li>)}</ol>:<p className="plate-owner-history-empty">{plateResult.historyDataStatus==='withheld'
            ? 'El proveedor ocultó los nombres del historial para esta cuenta API. Se requiere una cuenta identificada y habilitada para datos de propietarios.'
            : plateResult.historyDataStatus==='partial'
              ? 'El Registro devolvió un historial parcial; algunos titulares no se pudieron leer. No se inventan nombres.'
              : plateResult.historyDataStatus==='error'
                ? plateResult.historyError||'El historial no respondió. La ficha actual sigue disponible; vuelve a consultar el historial más tarde.'
                : 'El Registro no entregó nombres de propietarios anteriores para esta placa.'}</p>}
          {plateResult.historyPartial&&<small className="plate-query-warning">El historial está incompleto; puede faltar algún registro. El proveedor indica que una respuesta parcial no se cobra.</small>}
          <small className="plate-owner-history-privacy">Se muestran nombres y fechas del Registro; MyCar no muestra números de identificación ni guarda el historial de esta consulta.</small>
        </section>
        <div className="plate-result-spec-grid">{[
          ['Categoría',plateResult.vehicle.category],['Color',plateResult.vehicle.color],['Carrocería',plateResult.vehicle.body],['Capacidad',plateResult.vehicle.capacity],['Cilindrada',plateResult.engine.displacement],['Cilindros',plateResult.engine.cylinders],['Combustible',plateResult.engine.fuel],['Potencia',plateResult.engine.power],['Tracción',plateResult.vehicle.traction],['Uso',plateResult.vehicle.usage],['VIN',plateResult.vehicle.vin],['Valor fiscal',plateResult.vehicle.fiscalValue?`${plateResult.vehicle.fiscalValue} ${plateResult.vehicle.currency||''}`:null],
        ].filter((fact):fact is [string,string]=>Boolean(fact[1])).map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>
        {(plateResult.inspection.month||plateResult.inspection.dueDate||plateResult.vehicle.currentState)&&<div className="plate-inspection"><strong>Estado e inspección</strong><span>{plateResult.vehicle.currentState||'Estado registral no informado'}</span>{plateResult.inspection.dueDate&&<span>DEKRA: {plateResult.inspection.dueStatus||'estado no confirmado'} · {plateResult.inspection.dueDate}</span>}{plateResult.inspection.month&&<span>Mes sugerido para inspección: {plateResult.inspection.month}</span>}{plateResult.inspection.dueNote&&<small>{plateResult.inspection.dueNote}</small>}</div>}
        <div className="plate-registry"><h5>Situación registral</h5><PlateRegistryStatus label="Gravámenes" section={plateResult.registry.liens}/><PlateRegistryStatus label="Anotaciones" section={plateResult.registry.annotations}/><PlateRegistryStatus label="Infracciones registrales" section={plateResult.registry.infractions}/><PlateRegistryStatus label="Levantamientos" section={plateResult.registry.liftings}/></div>
        {(plateResult.estimates.marchamo!==null||plateResult.estimates.transfer!==null)&&<div className="plate-estimates"><strong>Estimaciones referenciales</strong>{plateResult.estimates.marchamo!==null&&<span>Marchamo: {formatCrc(plateResult.estimates.marchamo)}</span>}{plateResult.estimates.transfer!==null&&<span>Traspaso: {formatCrc(plateResult.estimates.transfer)}</span>}<small>No son montos de cobro ni sustituyen el cálculo oficial.</small></div>}
        {plateResult.image&&<figure className="plate-reference-image"><img src={plateResult.image.url} alt={`Imagen referencial de ${plateResult.suggestions.make||'vehículo'} ${plateResult.suggestions.model||''}`} loading="lazy" referrerPolicy="no-referrer"/><figcaption>{plateResult.image.attribution||'Imagen referencial'}{plateResult.image.license?` · ${plateResult.image.license}`:''}{plateResult.image.page&&<> · <a href={plateResult.image.page} target="_blank" rel="noreferrer">Fuente</a></>}</figcaption></figure>}
        <div className="plate-result-footer"><small>Fuente: <a href={plateResult.source.url} target="_blank" rel="noreferrer">{plateResult.source.name}</a> · {new Date(plateResult.source.retrievedAt).toLocaleString('es-CR')}</small><small>{plateResult.chargedQueries===1?'Se descontó 1 consulta':plateResult.chargedQueries>1?`Se descontaron ${plateResult.chargedQueries} consultas`:plateResult.chargeStatusUnknown?'El proveedor no confirmó el cobro':'No se cobraron consultas'}{plateResult.chargeStatusUnknown?' · cobro del historial sin confirmar':''}</small></div>
        <p className="plate-result-disclaimer">Información referencial consultada a solicitud. No sustituye una certificación registral. El resultado solo se muestra en esta consulta; MyCar no guarda ni publica la identificación del titular.</p>
      </section>}

      {registeredPlateVehicle&&<p className="plate-query-duplicate-note" role="status">{registeredPlateVehicle.make} {registeredPlateVehicle.model} · {registeredPlateVehicle.plate} ya está en tu garaje. Puedes consultar el Registro; MyCar no creará un vehículo duplicado.</p>}
      {plateChecked&&!registeredPlateVehicle&&<>
      <p>Completa marca, modelo, año, mercado y versión según tus documentos. El VIN es opcional; NHTSA vPIC puede sugerir marca, modelo y año, pero no confirma la placa ni la versión.</p>
      <label>VIN<input value={vin} onChange={event=>setVin(event.target.value.toUpperCase())} maxLength={17} autoComplete="off" placeholder="17 caracteres"/></label>
      <button className="secondary" type="button" onClick={decode} disabled={decoding||saving}><Search size={16}/>{decoding?'Consultando VIN…':'Consultar VIN'}</button>
      {source&&<small className="server-garage-source">Fuente: <a href={source.url} target="_blank" rel="noreferrer">{source.name} <ExternalLink size={12}/></a> · Consultado {new Date(source.retrievedAt).toLocaleString('es-CR')}</small>}
      <div className="form-grid"><label>Marca<input value={make} onChange={event=>setMake(event.target.value)} maxLength={80} required/></label><label>Modelo<input value={model} onChange={event=>setModel(event.target.value)} maxLength={80} required/></label></div>
      <div className="form-grid"><label>Año<input type="number" value={modelYear} onChange={event=>setModelYear(event.target.value)} min={1886} max={2100} required/></label><label>Mercado de origen<input value={market} onChange={event=>setMarket(event.target.value)} maxLength={80} placeholder="Por confirmar"/></label></div>
      <label>Versión o acabado<input value={trimName} onChange={event=>setTrimName(event.target.value)} maxLength={120} placeholder="Por confirmar"/></label>
      <button className="primary" type="submit" disabled={saving||decoding||checkingPlate||plateResult?.sandbox}>{saving?<LoaderCircle size={16} className="loading-icon"/>:<CarFront size={16}/>} {saving?'Guardando…':'Guardar vehículo'}</button>
      </>}
    </form>}
    {appointmentVehicle&&<form className="panel stack-form server-garage-form" onSubmit={reserve}>
      <h3>Solicitar una cita</h3><p>La solicitud bloquea el único puesto durante 24 horas. El administrador debe confirmarla.</p>
      {services.length===0?<p>El catálogo aún no tiene servicios disponibles. El administrador debe aplicar la migración inicial del catálogo para activar las citas.</p>:<><label>Servicio<select required value={appointmentService} onChange={event=>{setAppointmentService(event.target.value);setAvailability('idle');}}><option value="">Selecciona un servicio</option>{services.map(service=><option key={service.id} value={service.id}>{service.name} · aprox. {service.estimatedMinutes} min</option>)}</select></label><AppointmentCalendar value={appointmentAt} onChange={setAppointmentAt} disabled={booking}/>{availability!=='idle'&&<p className={`appointment-slot-status ${availability==='available'?'available':availability==='busy'?'busy':''}`} role="status">{availability==='checking'?'Verificando disponibilidad…':availability==='available'?'Ese horario aparece disponible. El administrador confirmará la reserva.':availability==='busy'?'Ese horario está ocupado. Selecciona otra fecha u hora.':'No se pudo verificar ahora; el servidor volverá a comprobarlo al enviar la solicitud.'}</p>}<label className="appointment-reason">Motivo<textarea required minLength={5} maxLength={1500} value={appointmentReason} onChange={event=>setAppointmentReason(event.target.value)}/></label><button className="primary" type="submit" disabled={booking||availability==='checking'||availability==='busy'}>{booking?'Reservando…':'Solicitar horario'}</button></>}
      <button className="secondary" type="button" onClick={()=>{setAppointmentVehicle(null);setAppointmentService('');setAppointmentAt('');setAppointmentReason('');setAvailability('idle');}}>Cerrar</button>
    </form>}
    {loading?<div className="panel server-garage-empty" role="status"><LoaderCircle className="loading-icon"/> Cargando vehículos…</div>:vehicles.length===0?<div className="panel server-garage-empty"><CarFront size={32}/><h3>No hay vehículos registrados</h3><p>Agrega tu primer vehículo para iniciar su historial.</p><small className="subtle">Cuando guardes uno, encontrarás “Eliminar” en su ficha.</small></div>:<div className="vehicle-grid">{vehicles.map(vehicle=><article className="panel garage-card" key={vehicle.id}><div className="panel-title"><span className="license">{vehicle.plate}</span><button className="secondary server-garage-delete-trigger" type="button" aria-label={`Eliminar ${vehicle.make} ${vehicle.model} del garaje`} aria-expanded={deleteConfirmVehicleId===vehicle.id} disabled={deletingVehicleId!==null} onClick={()=>{setDeleteError('');setDeleteConfirmVehicleId(current=>current===vehicle.id?null:vehicle.id);}}><Trash2 size={15}/><span>Eliminar</span></button></div>{vehicle.photoUrl&&vehicle.photoAuthor&&vehicle.photoSourceUrl&&vehicle.photoLicense?<figure className="vehicle-photo"><img src={vehicle.photoUrl} alt={`${vehicle.make} ${vehicle.model}, foto de referencia`} loading="lazy"/><figcaption>{vehicle.photoAuthor} · {vehicle.photoLicense} · <a href={vehicle.photoSourceUrl} target="_blank" rel="noreferrer">Fuente</a></figcaption></figure>:<div className="vehicle-photo-empty"><CarFront size={38}/><span>Sin fotografía acreditada</span></div>}<h3>{vehicle.make} {vehicle.model}</h3><p>{vehicle.modelYear} · {vehicle.plate}</p><small className="subtle">Mercado: {vehicle.market||'Por confirmar'} · Versión: {vehicle.trimName||'Por confirmar'} · VIN: {vehicle.vin||'No registrado'}</small><VehiclePhotoEditor vehicle={vehicle} onSave={photo=>setVehicles(previous=>previous.map(item=>item.id===vehicle.id?{...item,...photo}:item))}/><VehicleMileage vehicleId={vehicle.id}/><button className="secondary server-garage-book" type="button" onClick={()=>{setAppointmentVehicle(vehicle.id);setAppointmentService('');setAppointmentAt('');setAppointmentReason('');setAvailability('idle');setMessage('');}}><CalendarDays size={16}/> Solicitar cita</button>{deleteConfirmVehicleId===vehicle.id&&<div className="server-garage-delete-confirm" role="group" aria-label={`Confirmar eliminación de ${vehicle.make} ${vehicle.model}`}><div><strong>¿Eliminar este vehículo?</strong><p>Se borrarán sus lecturas de kilometraje. Si conserva citas, historial del taller, registros de asistencia o un anuncio, MyCar bloqueará la eliminación para proteger esos datos.</p></div>{deleteError&&<p className="server-garage-delete-error" role="alert">{deleteError}</p>}<div className="server-garage-delete-actions"><button className="secondary" type="button" disabled={deletingVehicleId!==null} onClick={()=>{setDeleteConfirmVehicleId(null);setDeleteError('');}}>Cancelar</button><button className="secondary server-garage-delete-confirm-action" type="button" disabled={deletingVehicleId!==null} onClick={()=>deleteVehicle(vehicle)}>{deletingVehicleId===vehicle.id?<LoaderCircle className="loading-icon" size={15}/>:<Trash2 size={15}/>} {deletingVehicleId===vehicle.id?'Eliminando…':'Sí, eliminar vehículo'}</button></div></div>}</article>)}</div>}
  </div>;
}
