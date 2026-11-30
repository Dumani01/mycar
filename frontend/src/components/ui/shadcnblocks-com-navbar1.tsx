import {useEffect,useRef,type ReactNode,type RefObject} from 'react';
import {CarFront,ChevronDown,Menu,X} from 'lucide-react';
export type NavbarGroup={id:string;title:string;content:ReactNode};
export function Navbar1({groups,actions,children,open,onOpenChange,onHome,panelRef,menuRef}:{groups:NavbarGroup[];actions:ReactNode;children:ReactNode;open:boolean;onOpenChange:(open:boolean)=>void;onHome:()=>void;panelRef:RefObject<HTMLElement|null>;menuRef:RefObject<HTMLButtonElement|null>}){
  const root=useRef<HTMLElement>(null);
  useEffect(()=>{const close=(event:PointerEvent)=>{if(event.target instanceof Node&&!root.current?.contains(event.target))root.current?.querySelectorAll('details[open]').forEach(node=>node.removeAttribute('open'));};document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close);},[]);
  const menus=(mobile:boolean)=>groups.map(group=><details key={group.id} className="navbar-group" name={mobile?'mycar-mobile-nav':'mycar-desktop-nav'}><summary>{group.title}<ChevronDown size={15}/></summary><div className="navbar-group-panel" onClick={event=>{if((event.target as HTMLElement).closest('button'))event.currentTarget.closest('details')?.removeAttribute('open');}}>{group.content}</div></details>);
  return <header className="mycar-navbar" ref={root} onKeyDown={event=>{if(event.key==='Escape'){root.current?.querySelectorAll('details[open]').forEach(node=>{node.removeAttribute('open');node.querySelector('summary')?.focus();});}}}>
    <div className="navbar-main"><button className="navbar-brand" onClick={onHome} aria-label="MyCar, ir al inicio"><CarFront size={25}/><span>MyCar<span className="brand-dot">.</span></span></button><nav className="navbar-desktop" aria-label="Navegación principal">{menus(false)}</nav><div className="navbar-actions">{actions}<button ref={menuRef} className="icon-button navbar-menu-toggle" aria-label="Abrir navegación" aria-expanded={open} aria-controls="mycar-mobile-menu" onClick={()=>onOpenChange(!open)}><Menu size={22}/></button></div></div>
    <div className="navbar-quick-row">{children}</div>
    {open&&<><button className="navbar-overlay" aria-label="Cerrar navegación" onClick={()=>onOpenChange(false)}/><aside id="mycar-mobile-menu" className="navbar-mobile-sheet" ref={panelRef} aria-label="Menú MyCar"><div className="navbar-sheet-heading"><strong>MyCar</strong><button className="icon-button" aria-label="Cerrar menú" onClick={()=>onOpenChange(false)}><X size={21}/></button></div><nav aria-label="Navegación móvil">{menus(true)}</nav></aside></>}
  </header>;
}
