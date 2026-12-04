import {useState} from 'react';
import {PhotoPicker} from './VehiclePhoto';
import type {VehiclePhoto} from './photos';

export interface SavedPhoto {photoUrl:string;photoAuthor:string;photoSourceUrl:string;photoLicense:string}
export function VehiclePhotoEditor({vehicle,onSave}:{vehicle:{id:string;make:string;model:string;modelYear:number};onSave:(photo:SavedPhoto)=>void}){
  const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const save=async(photo:VehiclePhoto)=>{
    if(busy)return;setBusy(true);setError('');
    try{
      const response=await fetch(`/api/vehicles/${vehicle.id}/photo`,{method:'PUT',credentials:'same-origin',headers:{'content-type':'application/json','x-mycar-request':'same-origin'},body:JSON.stringify({sourceUrl:photo.sourceUrl})});
      const body=await response.json();if(!response.ok)throw Error(body.error||'No se pudo guardar la foto.');onSave(body.photo);setOpen(false);
    }catch(cause){setError(cause instanceof Error?cause.message:'No se pudo guardar la foto.');}finally{setBusy(false);}
  };
  return <div className="vehicle-photo-editor"><button className="secondary" type="button" disabled={busy} onClick={()=>setOpen(value=>!value)}>{open?'Cerrar selección':'Elegir fotografía'}</button>{busy&&<p role="status">Verificando fuente y guardando…</p>}{error&&<p role="alert">{error}</p>}{open&&<fieldset disabled={busy} className="vehicle-photo-fieldset"><legend>Fotografía de referencia</legend><PhotoPicker vehicle={{make:vehicle.make,model:vehicle.model,year:vehicle.modelYear}} onSelect={photo=>void save(photo)}/></fieldset>}</div>;
}
