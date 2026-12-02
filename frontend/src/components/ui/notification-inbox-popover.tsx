import {useEffect,useRef,useState} from 'react';
import {Bell,CheckCheck,X} from 'lucide-react';
import './notification-inbox-popover.css';

type Notice={id:string;text:string;read:boolean};
export function NotificationInboxPopover({notices,onRead,onReadAll}:{notices:Notice[];onRead:(id:string)=>void;onReadAll:()=>void}){
  const [open,setOpen]=useState(false);
  const root=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const unread=notices.filter(notice=>!notice.read).length;
  useEffect(()=>{if(!open)return;const outside=(event:PointerEvent)=>{if(event.target instanceof Node&&!root.current?.contains(event.target))setOpen(false);};const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){setOpen(false);trigger.current?.focus();}};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};},[open]);
  return <div className="notification-anchor" ref={root}>
    <button ref={trigger} className="notification-trigger" type="button" aria-label={`Notificaciones, ${unread} sin leer`} aria-expanded={open} aria-controls="mycar-notification-inbox" onClick={()=>setOpen(value=>!value)}><Bell size={19}/>{unread>0&&<span className="notification-count">{unread>99?'99+':unread}</span>}</button>
    {open&&<section className="notification-popover notification-inbox" id="mycar-notification-inbox" aria-label="Bandeja de notificaciones"><div className="notification-inbox-head"><strong>Notificaciones</strong><button type="button" aria-label="Cerrar notificaciones" onClick={()=>{setOpen(false);trigger.current?.focus();}}><X size={17}/></button></div><div className="notification-inbox-list">{notices.length===0?<p className="notification-empty">No hay notificaciones.</p>:<ul>{notices.map(notice=><li key={notice.id}><button type="button" className={`notification-inbox-item${notice.read?'':' unread'}`} onClick={()=>onRead(notice.id)}><span className="notification-item-icon"><Bell size={16}/></span><span className="notification-item-copy"><strong>{notice.read?'Aviso':'Nuevo aviso'}</strong><small>{notice.text}</small></span>{!notice.read&&<span className="notification-unread-dot" aria-label="Sin leer"/>}</button></li>)}</ul>}</div>{unread>0&&<button className="notification-read-all" type="button" onClick={onReadAll}><CheckCheck size={16}/> Marcar todas como leídas</button>}</section>}
  </div>;
}
