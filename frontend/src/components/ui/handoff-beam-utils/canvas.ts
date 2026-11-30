import {useEffect,useState} from 'react';
import type {RefObject} from 'react';
export function useElementSize(ref:RefObject<HTMLElement|null>){
  const [size,setSize]=useState({width:0,height:0});
  useEffect(()=>{const element=ref.current;if(!element)return;const update=()=>{const rect=element.getBoundingClientRect();setSize(previous=>previous.width===rect.width&&previous.height===rect.height?previous:{width:rect.width,height:rect.height});};const observer=new ResizeObserver(update);observer.observe(element);update();return()=>observer.disconnect();},[ref]);
  return size;
}
