import {createContext,useCallback,useContext,useEffect,useState,type ComponentProps} from 'react';
import useEmblaCarousel,{type UseEmblaCarouselType} from 'embla-carousel-react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
export type CarouselApi=UseEmblaCarouselType[1];
type ContextValue={ref:UseEmblaCarouselType[0];previous:()=>void;next:()=>void;canPrevious:boolean;canNext:boolean};
const Context=createContext<ContextValue|null>(null);
function useCarousel(){const value=useContext(Context);if(!value)throw new Error('El control requiere un Carousel');return value;}
export function Carousel({setApi,children,className='',...props}:ComponentProps<'div'>&{setApi?:(api:CarouselApi)=>void}){
  const [ref,api]=useEmblaCarousel({align:'start',loop:false});
  const [canPrevious,setPrevious]=useState(false),[canNext,setNext]=useState(false);
  const update=useCallback(()=>{setPrevious(api?.canScrollPrev()??false);setNext(api?.canScrollNext()??false);},[api]);
  useEffect(()=>{if(!api)return;setApi?.(api);update();api.on('select',update);api.on('reInit',update);return()=>{api.off('select',update);api.off('reInit',update);};},[api,setApi,update]);
  return <Context.Provider value={{ref,previous:()=>api?.scrollPrev(),next:()=>api?.scrollNext(),canPrevious,canNext}}><div {...props} className={`interfaces-carousel ${className}`} role="region" aria-roledescription="carrusel" onKeyDown={event=>{props.onKeyDown?.(event);if(event.defaultPrevented||(event.target as HTMLElement).closest('input,textarea,select'))return;if(event.key==='ArrowLeft'){event.preventDefault();api?.scrollPrev();}if(event.key==='ArrowRight'){event.preventDefault();api?.scrollNext();}}}>{children}</div></Context.Provider>;
}
export function CarouselContent({children,...props}:ComponentProps<'div'>){const {ref}=useCarousel();return <div className="carousel-viewport" ref={ref}><div {...props} className="carousel-track">{children}</div></div>;}
export function CarouselItem(props:ComponentProps<'div'>){return <div {...props} className={`carousel-slide ${props.className??''}`} role="group" aria-roledescription="diapositiva"/>;}
export function CarouselPrevious(props:ComponentProps<'button'>){const {previous,canPrevious}=useCarousel();return <button {...props} type="button" className="carousel-arrow" onClick={previous} disabled={!canPrevious} aria-label="Vehículo anterior"><ChevronLeft size={19}/></button>;}
export function CarouselNext(props:ComponentProps<'button'>){const {next,canNext}=useCarousel();return <button {...props} type="button" className="carousel-arrow" onClick={next} disabled={!canNext} aria-label="Vehículo siguiente"><ChevronRight size={19}/></button>;}

\n