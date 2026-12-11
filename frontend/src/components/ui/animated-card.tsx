import {useEffect,type ReactNode} from 'react';
import './animated-card.css';

const SURFACES='.panel,.stat-card,.quick-actions>button,.info-banner,.photo-option';
function position(card:HTMLElement,x:number,y:number){const r=card.getBoundingClientRect();card.style.setProperty('--animated-card-x',`${x-r.left}px`);card.style.setProperty('--animated-card-y',`${y-r.top}px`);}

/** MyCar card styling: pointer reflection on the border only. */
export function Component({title,description,children,className=''}:{title?:string;description?:string;children?:ReactNode;className?:string;circleSize?:number}){
  return <div className={`animated-card ${className}`} onPointerMove={event=>{if(event.pointerType!=='touch')position(event.currentTarget,event.clientX,event.clientY);}}>{children}{(title||description)&&<div className="animated-card-copy">{title&&<h3>{title}</h3>}{description&&<p>{description}</p>}</div>}</div>;
}

/** Decorates existing cards without changing their layout, controls or content. */
export function AnimatedCards(){
  useEffect(()=>{
    let cards:HTMLElement[]=[];let frame=0;let last:PointerEvent|null=null;
    const collect=()=>{document.querySelectorAll<HTMLElement>('.car-chat .chat-message').forEach(card=>{card.classList.remove('animated-card');card.style.removeProperty('--animated-card-x');card.style.removeProperty('--animated-card-y');});cards=Array.from(document.querySelectorAll<HTMLElement>(SURFACES));cards.forEach(card=>card.classList.add('animated-card'));};
    collect();const observer=new MutationObserver(collect);observer.observe(document.getElementById('root')??document.body,{childList:true,subtree:true});
    const move=(event:PointerEvent)=>{if(event.pointerType==='touch')return;last=event;if(frame)return;frame=requestAnimationFrame(()=>{frame=0;if(!last)return;const target=last.target instanceof Element?last.target.closest<HTMLElement>('.animated-card'):null;if(target)position(target,last.clientX,last.clientY);});};
    document.addEventListener('pointermove',move,{passive:true});
    return()=>{observer.disconnect();cancelAnimationFrame(frame);document.removeEventListener('pointermove',move);cards.forEach(card=>{card.classList.remove('animated-card');card.style.removeProperty('--animated-card-x');card.style.removeProperty('--animated-card-y');});};
  },[]);return null;
}
export default Component;
