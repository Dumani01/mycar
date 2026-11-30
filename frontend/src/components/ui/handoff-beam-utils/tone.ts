import {useEffect,useState,useSyncExternalStore} from 'react';
import type {BjorkTone} from './palette';
export function useBjorkTone(explicit?:BjorkTone){
  const [tone,setTone]=useState<BjorkTone>('dark');
  useEffect(()=>{const update=()=>setTone(document.documentElement.classList.contains('dark')?'dark':'light');update();const observer=new MutationObserver(update);observer.observe(document.documentElement,{attributes:true,attributeFilter:['class']});return()=>observer.disconnect();},[]);
  return explicit||tone;
}
const subscribe=(change:()=>void)=>{const query=window.matchMedia('(prefers-reduced-motion: reduce)');query.addEventListener('change',change);return()=>query.removeEventListener('change',change);};
export function useReducedMotion(){return useSyncExternalStore(subscribe,()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches,()=>false);}
