import {useEffect,useState} from 'react';
import {CarFront,Gauge,Pencil,Plus} from 'lucide-react';
import {Carousel,CarouselContent,CarouselItem,CarouselNext,CarouselPrevious,type CarouselApi} from './components/ui/interfaces-carousel';
import {VehiclePhoto} from './VehiclePhoto';
import type {Vehicle} from './domain';
import {MorphSelect} from './components/ui/select-morph';
import './vehicle-carousel.css';

export function VehicleCarousel({vehicles,selectedId,onSelect,onPhoto,onEditKm,onAdd}:{vehicles:Vehicle[];selectedId:string;onSelect:(id:string)=>void;onPhoto:(id:string)=>void;onEditKm:(id:string)=>void;onAdd:()=>void}){
  const [api,setApi]=useState<CarouselApi>();
  const index=Math.max(0,vehicles.findIndex(vehicle=>vehicle.id===selectedId));
  const vehicleIds=vehicles.map(vehicle=>vehicle.id).join('|');
  useEffect(()=>{
    if(!api)return;
    const select=()=>{const vehicle=vehicles[api.selectedScrollSnap()];if(vehicle)onSelect(vehicle.id);};
    api.on('select',select);
    return()=>{api.off('select',select);};
  },[api,vehicles,onSelect]);
  // New cars must be measured before selecting their newly-created slide.
  useEffect(()=>{if(!api)return;api.reInit();api.scrollTo(index,true);},[api,vehicleIds]);
  useEffect(()=>{if(api&&api.selectedScrollSnap()!==index)api.scrollTo(index,matchMedia('(prefers-reduced-motion: reduce)').matches);},[api,index]);
  if(!vehicles.length)return null;
  return <Carousel setApi={setApi} aria-label="Vehículos de mi garaje" className="vehicle-carousel">
    <div className="panel-title"><span className="card-label"><CarFront size={17}/> MI VEHÍCULO</span>{vehicles.length>1&&<MorphSelect label="Seleccionar vehículo" value={vehicles[index].id} onValueChange={onSelect} options={vehicles.map(vehicle=>({value:vehicle.id,label:`${vehicle.make} ${vehicle.model} · ${vehicle.plate}`}))}/>}</div>
    <CarouselContent>{vehicles.map((vehicle,slide)=><CarouselItem key={vehicle.id} aria-label={`${slide+1} de ${vehicles.length}: ${vehicle.make} ${vehicle.model}`} aria-hidden={slide!==index} inert={slide!==index} data-vehicle-id={vehicle.id}>
      <div className="vehicle-heading"><div><h2>{vehicle.make} <span>{vehicle.model}</span></h2><p>{vehicle.year} <i/> Vehículo registrado</p></div><span className="license">{vehicle.plate}</span></div>
      <div className="car-stage photo-stage vehicle-photo-navigation"><VehiclePhoto vehicle={vehicle}/><div className="vehicle-photo-arrows"><CarouselPrevious/><CarouselNext/></div></div>
      <dl className="vehicle-specifications"><div><dt>Marca</dt><dd>{vehicle.make}</dd></div><div><dt>Modelo</dt><dd>{vehicle.model}</dd></div><div><dt>Año</dt><dd>{vehicle.year}</dd></div><div><dt>VIN</dt><dd>{vehicle.vin||'Sin registrar'}</dd></div></dl>
      <div className="vehicle-footer"><div><Gauge size={22}/><span><small>Kilometraje declarado</small><strong>{vehicle.km.toLocaleString('es')} <em>km</em></strong></span></div><div className="vehicle-footer-actions"><button className="text-button" onClick={()=>onPhoto(vehicle.id)}>Cambiar foto</button><button className="secondary" onClick={()=>onEditKm(vehicle.id)}><Pencil size={15}/> Actualizar</button></div></div>
    </CarouselItem>)}</CarouselContent>
    <span className="sr-only" role="status" aria-live="polite">Vehículo {index+1} de {vehicles.length}</span><div className="vehicle-carousel-controls"><button className="text-button" onClick={onAdd}><Plus size={15}/>Agregar vehículo</button></div>
  </Carousel>;
}
