import {useEffect, useRef, useState} from 'react';
import {Camera, CarFront, ExternalLink, Search, LoaderCircle} from 'lucide-react';
import type {Vehicle} from './domain';
import {corollaPhoto, searchVehiclePhotos, vehicleDirectory} from './photos';
import type {VehiclePhoto as Photo} from './photos';

export function VehiclePhoto({vehicle,compact=false}: {vehicle?: Pick<Vehicle,'make'|'model'|'year'|'photo'>;compact?: boolean}) {
  const isCorolla = vehicle?.make.toLowerCase() === 'toyota' && vehicle.model.toLowerCase() === 'corolla' && vehicle.year === 2022;
  const photo = vehicle?.photo || (isCorolla || !vehicle ? corollaPhoto : undefined);
  const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[photo?.url]);
  if (!photo || failed) return <div className="vehicle-photo-empty"><CarFront size={46} strokeWidth={1.2}/><span>Sin fotografía seleccionada</span><small>Busca una foto de referencia para este vehículo.</small></div>;
  return <figure className={`vehicle-photo ${compact?'compact-photo':''}`}><img src={photo.url} alt={photo.title} onError={()=>setFailed(true)} loading={compact?'lazy':'eager'} decoding="async" width={960} height={530}/><figcaption><span>Foto de referencia · puede variar la versión</span><span>{photo.author} · <a href={photo.licenseUrl} target="_blank" rel="noreferrer">{photo.license}</a> · <a href={photo.sourceUrl} target="_blank" rel="noreferrer">Fuente</a></span></figcaption></figure>;
}

export function PhotoPicker({vehicle,onSelect}: {vehicle: Pick<Vehicle,'make'|'model'|'year'>; onSelect:(photo:Photo)=>void}) {
  const [make,setMake]=useState(vehicle.make);
  const [model,setModel]=useState(vehicle.model);
  const [year,setYear]=useState(String(vehicle.year));
  const [photos,setPhotos]=useState<Photo[]>(vehicle.make==='Toyota' && vehicle.model==='Corolla' ? [corollaPhoto] : []);
  const [status,setStatus]=useState<'initial'|'loading'|'done'|'error'>('initial');
  const [error,setError]=useState('');
  const request=useRef<AbortController|null>(null);
  useEffect(()=>()=>request.current?.abort(),[]);
  const brands=Object.keys(vehicleDirectory).sort();
  return <div className="photo-picker"><p>Busca por marca y modelo. Puedes escribir cualquier marca aunque no esté en las sugerencias. Revisa el título de la foto antes de seleccionarla.</p><form className="photo-search" onSubmit={async event=>{
    event.preventDefault();request.current?.abort();const controller=new AbortController();request.current=controller;setError('');setStatus('loading');const timeout=setTimeout(()=>controller.abort(),15000);
    try {const result=await searchVehiclePhotos(make,model,year,controller.signal);if(request.current!==controller)return;setPhotos(result);setStatus('done');}
    catch(cause){if(request.current!==controller)return;setError(controller.signal.aborted?'La búsqueda tardó demasiado. Intenta de nuevo o busca sin el año.':(cause as Error).message);setStatus('error');}
    finally{clearTimeout(timeout);}
  }}><div className="form-grid"><label>Marca<input list="photo-brands" value={make} onChange={e=>setMake(e.target.value)} required maxLength={70}/><datalist id="photo-brands">{brands.map(brand=><option key={brand} value={brand}/>)}</datalist></label><label>Modelo<input list="photo-models" value={model} onChange={e=>setModel(e.target.value)} required maxLength={70}/><datalist id="photo-models">{(vehicleDirectory[make]||[]).map(name=><option key={name} value={name}/>)}</datalist></label></div><div className="photo-search-bottom"><label>Año opcional<input type="number" value={year} min={1886} max={new Date().getFullYear()+1} onChange={e=>setYear(e.target.value)} placeholder="Cualquier año"/></label><button className="primary" type="submit" disabled={status==='loading'}>{status==='loading'?<LoaderCircle size={17} className="loading-icon"/>:<Search size={17}/>} {status==='loading'?'Buscando fotos…':'Buscar fotografías'}</button></div></form><div className="photo-search-note"><Camera size={16}/><span>Wikimedia Commons · {brands.length} marcas en sugerencias · búsqueda abierta a otras marcas. La disponibilidad varía por modelo y año.</span></div>{error&&<p role="alert" className="photo-error">{error}</p>}<div className="photo-results" aria-live="polite" aria-busy={status==='loading'}>{photos.map(photo=><article className="photo-option" key={photo.url}><img src={photo.url} alt={photo.title} loading="lazy" width={480} height={265}/><div><h3>{photo.title}</h3><p>{photo.author} · <a href={photo.licenseUrl} target="_blank" rel="noreferrer">{photo.license}</a></p><a href={photo.sourceUrl} target="_blank" rel="noreferrer" className="text-button">Ver fuente <ExternalLink size={13}/></a><button className="secondary" onClick={()=>onSelect(photo)}>Usar esta fotografía</button></div></article>)}</div>{status==='done'&&photos.length===0&&<p className="photo-empty">No se encontraron fotografías con autor y licencia compatibles. Prueba sin el año o escribe el nombre internacional del modelo.</p>}<p className="photo-footnote">Seleccionar una foto no modifica la marca, modelo ni año de tu vehículo. Las fotos son referencias visuales, no imágenes de tu unidad.</p></div>;
}
