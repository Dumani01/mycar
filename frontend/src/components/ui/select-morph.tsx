import {useEffect,useRef,useState} from 'react';
import {Check,ChevronDown} from 'lucide-react';
import './select-morph.css';

export function MorphSelect({value,options,onValueChange,label}:{value:string;options:{value:string;label:string}[];onValueChange:(value:string)=>void;label:string}){
  const [open,setOpen]=useState(false);
  const [active,setActive]=useState(0);
  const root=useRef<HTMLDivElement>(null);
  const selected=options.find(option=>option.value===value);
  useEffect(()=>{if(!open)return;const outside=(event:PointerEvent)=>{if(event.target instanceof Node&&!root.current?.contains(event.target))setOpen(false);};document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside);},[open]);
  const choose=(index:number)=>{const option=options[index];if(option){onValueChange(option.value);setActive(index);setOpen(false);root.current?.querySelector<HTMLButtonElement>('.morph-select-trigger')?.focus();}};
  return <div ref={root} className={`morph-select${open?' is-open':''}`} onKeyDown={event=>{if(event.key==='Escape'){setOpen(false);root.current?.querySelector<HTMLButtonElement>('.morph-select-trigger')?.focus();}if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();const next=(active+(event.key==='ArrowDown'?1:-1)+options.length)%options.length;setActive(next);setOpen(true);}if(event.key==='Enter'&&open){event.preventDefault();choose(active);}}}>
    <button type="button" className="morph-select-trigger" aria-label={label} aria-haspopup="listbox" aria-expanded={open} onClick={()=>{setActive(Math.max(0,options.findIndex(option=>option.value===value)));setOpen(!open);}}><span>{selected?.label||label}</span><ChevronDown size={15}/></button>
    {open&&<div className="morph-select-panel" role="listbox" aria-label={label}>{options.map((option,index)=><button key={option.value} type="button" role="option" aria-selected={option.value===value} className={active===index?'is-active':''} onMouseEnter={()=>setActive(index)} onClick={()=>choose(index)}>{option.label}{option.value===value&&<Check size={15}/>}</button>)}</div>}
  </div>;
}
