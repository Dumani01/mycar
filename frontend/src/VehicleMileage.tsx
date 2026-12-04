import {useEffect,useId,useState,type FormEvent} from 'react';

interface Reading {id:string;valueKm:number;source:string;recordedAt:string}
export function VehicleMileage({vehicleId}:{vehicleId:string}){
  const [readings,setReadings]=useState<Reading[]>([]);
  const [value,setValue]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [loaded,setLoaded]=useState(false);
  const [status,setStatus]=useState('');
  const inputId=useId();
  useEffect(()=>{let active=true;fetch(`/api/vehicles/${vehicleId}/mileage`,{credentials:'same-origin'}).then(async response=>{const body=await response.json();if(!response.ok)throw Error(body.error||'No se pudo cargar el kilometraje.');if(active){setReadings(body.readings);setLoaded(true);}}).catch(cause=>{if(active)setError(cause.message);});return()=>{active=false;};},[vehicleId]);
  const save=async(event:FormEvent)=>{
    event.preventDefault();setBusy(true);setError('');setStatus('');
    try{
      const response=await fetch(`/api/vehicles/${vehicleId}/mileage`,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json','x-mycar-request':'same-origin'},body:JSON.stringify({valueKm:Number(value)})});
      const body=await response.json();if(!response.ok)throw Error(body.error||'No se pudo guardar la lectura.');
      setReadings(previous=>[{...body.reading,recordedAt:new Date().toISOString()},...previous]);setValue('');setStatus('Kilometraje guardado en tu cuenta.');
    }catch(cause){setError(cause instanceof Error?cause.message:'No se pudo guardar el kilometraje.');}finally{setBusy(false);}
  };
  return <div className="vehicle-mileage"><p><strong>Kilometraje declarado: </strong>{loaded?(readings[0]?`${readings[0].valueKm.toLocaleString('es-CR')} km`:'Sin registrar'):'Cargando…'}</p><form onSubmit={save}><label htmlFor={inputId}>Nueva lectura (km)</label><div className="vehicle-mileage-input"><input id={inputId} type="number" min={readings[0]?.valueKm??0} max={4294967295} step={1} required value={value} onChange={event=>setValue(event.target.value)}/><button className="secondary" disabled={busy||!loaded} type="submit">{busy?'Guardando…':'Guardar km'}</button></div></form>{error&&<p role="alert">{error}</p>}{status&&<p role="status">{status}</p>}</div>;
}
