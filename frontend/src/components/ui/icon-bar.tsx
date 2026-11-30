import {createContext,useContext,useState,type ButtonHTMLAttributes,type ReactNode} from 'react';
import type {LucideIcon} from 'lucide-react';
const Context=createContext<{value:string|null;select:(value:string)=>void}>({value:null,select:()=>{}});
export function IconBar({value,defaultValue=null,onValueChange,children}:{value?:string|null;defaultValue?:string|null;onValueChange?:(value:string)=>void;children:ReactNode}){
  const [local,setLocal]=useState(defaultValue);
  return <Context.Provider value={{value:value===undefined?local:value,select:next=>{setLocal(next);onValueChange?.(next);}}}><div className="mycar-icon-bar" role="toolbar" aria-label="Accesos rápidos" aria-orientation="horizontal">{children}</div></Context.Provider>;
}
export function IconBarItem({icon:Icon,label,value,...props}:Omit<ButtonHTMLAttributes<HTMLButtonElement>,'value'>&{icon:LucideIcon;label:string;value:string}){
  const context=useContext(Context);
  return <button {...props} type="button" className="mycar-icon-item" aria-label={label} aria-pressed={context.value===value} title={label} onClick={event=>{context.select(value);props.onClick?.(event);}}><span className="icon-cell"><Icon size={18} strokeWidth={1.5} aria-hidden="true"/></span><span className="icon-expanding-label"><span>{label}</span></span></button>;
}
