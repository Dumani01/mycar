import {useEffect} from 'react';
const SURFACES='.panel,.stat-card,.garage-card,.quick-actions>button,.chat-message,.info-banner';
/** One pointer listener supplies the supplied proximity glow to every content card. */
export function GlowingEffect(){
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    let cards:HTMLElement[]=[];let frame=0;let x=-1000;let y=-1000;
    const collect=()=>{cards=Array.from(document.querySelectorAll<HTMLElement>(SURFACES));cards.forEach(card=>card.classList.add('glowing-surface'));};
    collect();const observer=new MutationObserver(collect);observer.observe(document.getElementById('root')??document.body,{childList:true,subtree:true});
    const paint=()=>{frame=0;for(const card of cards){const r=card.getBoundingClientRect();const active=x>r.left-64&&x<r.right+64&&y>r.top-64&&y<r.bottom+64;card.style.setProperty('--glow-active',active?'1':'0');if(active)card.style.setProperty('--glow-angle',`${Math.atan2(y-r.top-r.height/2,x-r.left-r.width/2)*180/Math.PI+90}deg`);}};
    const move=(event:PointerEvent)=>{if(event.pointerType==='touch'||media.matches)return;x=event.clientX;y=event.clientY;if(!frame)frame=requestAnimationFrame(paint);};
    const clear=()=>cards.forEach(card=>card.style.setProperty('--glow-active','0'));
    document.addEventListener('pointermove',move,{passive:true});document.addEventListener('pointerleave',clear);window.addEventListener('scroll',clear,{passive:true});
    return()=>{observer.disconnect();cancelAnimationFrame(frame);document.removeEventListener('pointermove',move);document.removeEventListener('pointerleave',clear);window.removeEventListener('scroll',clear);cards.forEach(card=>{card.classList.remove('glowing-surface');card.style.removeProperty('--glow-angle');card.style.removeProperty('--glow-active');});};
  },[]);return null;
}
