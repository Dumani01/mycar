import {useEffect,useRef,useState,type ReactNode,type RefObject} from 'react';
import {ChevronDown,ChevronRight,Menu,X} from 'lucide-react';
import {MyCarMark} from './mycar-mark';

type MegaGroup={id:string;title:string;content:ReactNode};
type Navbar2Props={groups:MegaGroup[];actions:ReactNode;preview:ReactNode;open:boolean;onOpenChange:(open:boolean)=>void;onHome:()=>void;onMarketplace:()=>void;panelRef:RefObject<HTMLElement|null>;menuRef:RefObject<HTMLButtonElement|null>;ctaLabel:string;onAction:()=>void};

/** Rounded, expanding mega navigation adapted from the supplied Navbar2. */
export default function Navbar2({groups,actions,preview,open,onOpenChange,onHome,onMarketplace,panelRef,menuRef,ctaLabel,onAction}:Navbar2Props){
  const [openMenu,setOpenMenu]=useState<string|null>(null);
  const [scrolled,setScrolled]=useState(false);
  const root=useRef<HTMLElement>(null);
  const active=groups.find(group=>group.id===openMenu);
  useEffect(()=>{const outside=(event:PointerEvent)=>{if(event.target instanceof Node&&!root.current?.contains(event.target))setOpenMenu(null);};document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside);},[]);
  useEffect(()=>{const update=()=>setScrolled(window.scrollY>10);update();window.addEventListener('scroll',update,{passive:true});return()=>window.removeEventListener('scroll',update);},[]);
  useEffect(()=>{if(!open)return;const previous=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=previous;};},[open]);
  const close=()=>{setOpenMenu(null);onOpenChange(false);};
  const home=()=>{close();onHome();};
  const toggle=(id:string)=>setOpenMenu(previous=>previous===id?null:id);
  const content=(group:MegaGroup)=><div className="navbar2-links" onClick={event=>{if((event.target as HTMLElement).closest('button'))close();}} onChange={close}>{group.content}</div>;
  return <header className={`navbar2-shell${scrolled?' is-scrolled':''}`} ref={root} onKeyDown={event=>{if(event.key==='Escape'){setOpenMenu(null);if(open)onOpenChange(false);else root.current?.querySelector<HTMLButtonElement>(`[data-mega-trigger="${openMenu}"]`)?.focus();}}}>
    <div className="navbar2-card">
      <div className="navbar2-row"><button className="navbar2-brand" aria-label="MyCar, ir al inicio" onClick={home}><MyCarMark width={48} height={48}/><span>MyCar<span>.</span></span></button>
        <nav className="navbar2-desktop-nav" aria-label="Navegación principal"><button onClick={()=>{close();onMarketplace();}}>Marketplace</button>{groups.map(group=><button key={group.id} data-mega-trigger={group.id} aria-expanded={openMenu===group.id} aria-controls="navbar2-mega-menu" onClick={()=>toggle(group.id)}>{group.title}<ChevronDown size={16}/></button>)}</nav>
        <div className="navbar2-actions">{actions}<button className="navbar2-cta" onClick={()=>{close();onAction();}}>{ctaLabel}</button><button ref={menuRef} className="icon-button navbar2-mobile-toggle" aria-label={open?'Cerrar navegación':'Abrir navegación'} aria-controls="navbar2-mobile-menu" aria-expanded={open} onClick={()=>{setOpenMenu(null);onOpenChange(!open);}}>{open?<X size={22}/>:<Menu size={22}/>}</button></div>
      </div>
      {active&&<section id="navbar2-mega-menu" className="navbar2-mega" aria-label={active.title}>
        <div className="navbar2-mega-main"><h2>{active.title}</h2>{content(active)}</div>
        <div className="navbar2-mega-secondary"><h2>Explora MyCar</h2>{groups.filter(group=>group.id!==active.id).map(group=><button key={group.id} onClick={()=>toggle(group.id)}>{group.title}<ChevronRight size={17}/></button>)}<button onClick={home}>Ir al inicio<ChevronRight size={17}/></button></div>
        <div className="navbar2-preview">{preview}</div>
      </section>}
      {open&&<section className="navbar2-mobile-panel" id="navbar2-mobile-menu" ref={panelRef} aria-label="Menú MyCar"><button className="navbar2-close" onClick={close}><X size={17}/>Cerrar menú</button><nav aria-label="Navegación móvil"><div className="navbar2-mobile-group"><button onClick={()=>{close();onMarketplace();}}>Marketplace</button></div>{groups.map(group=><div className="navbar2-mobile-group" key={group.id}><button aria-expanded={openMenu===group.id} onClick={()=>toggle(group.id)}>{group.title}<ChevronDown size={17}/></button>{openMenu===group.id&&content(group)}</div>)}</nav><button className="navbar2-cta" onClick={()=>{close();onAction();}}>{ctaLabel}</button></section>}
    </div>
  </header>;
}
