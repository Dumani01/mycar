import {useEffect,useRef} from 'react';
import type {RefObject} from 'react';
export function useVisibleLoop(ref:RefObject<HTMLElement|null>,frame:(dt:number)=>void,options:{fpsCap?:number}={}){
  const frameRef=useRef(frame);const optionsRef=useRef(options);
  useEffect(()=>{frameRef.current=frame;optionsRef.current=options;if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)frame(0);});
  useEffect(()=>{
    const element=ref.current;if(!element)return;
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');let visible=true,raf=0,last=performance.now();
    const loop=(now:number)=>{raf=0;if(document.hidden||!visible||motion.matches)return;const cap=optionsRef.current.fpsCap||30;if(now-last>=1000/cap){frameRef.current(Math.min((now-last)/1000,.05));last=now;}raf=requestAnimationFrame(loop);};
    const sync=()=>{cancelAnimationFrame(raf);raf=0;last=performance.now();if(!document.hidden&&visible){if(motion.matches)frameRef.current(0);else raf=requestAnimationFrame(loop);}};
    const observer=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??true;sync();});observer.observe(element);
    document.addEventListener('visibilitychange',sync);motion.addEventListener('change',sync);sync();
    return()=>{cancelAnimationFrame(raf);observer.disconnect();document.removeEventListener('visibilitychange',sync);motion.removeEventListener('change',sync);};
  },[ref]);
}
