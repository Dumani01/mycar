import {useEffect,useRef,useState} from 'react';
import {Bell,CheckCheck,X} from 'lucide-react';
import './notification-inbox-popover.css';

type Notice={id:string;text:string;read:boolean};
export function NotificationInboxPopover({notices,onRead,onReadAll}:{notices:Notice[];onRead:(id:string)=>void;onReadAll:()=>void}){
  const [open,setOpen]=useState(false);
  const [tab,setTab]=useState<'all'|'unread'>('all');
  const root=useRef<HTMLDivElement>(null);
  const unread=notices.filter(notice=>!notice.read).length;
  const visible=tab==='unread'?notices.filter(notice=>!notice.read):notices;
  useEffect(()=>{if(!open)return;const outside=(event:PointerEvent)=>{if(event.target instanceof Node&&!root.current?.contains(event.target))setOpen(false);};const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){setOpen(false);root.current?.querySelector<HTMLButtonElement>('.notification-button')?.focus();}};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};},[open]);
  return <div className="notification-anchor" ref={root}><button className="icon-button notification-button" aria-label={`Notificaciones, ${unread} sin leer`} aria-expanded={open} aria-controls="mycar-notification-inbox" onClick={()=>setOpen(!open)}><Bell size={21}/>{unread>0&&<span className="notification-count">{unread>99?'99+':unread}</span>}</button>{open&&<section className="notification-popover notification-inbox" id="mycar-notification-inbox" aria-label="Bandeja de notificaciones"><div className="notification-inbox-head"><strong>Notificaciones</strong><button className="icon-button" aria-label="Cerrar notificaciones" onClick={()=>setOpen(false)}><X size={17}/></button></div><div className="notification-inbox-tabs" role="tablist" aria-label="Filtrar notificaciones"><button role="tab" aria-selected={tab==='all'} onClick={()=>setTab('all')}>Todas</button><button role="tab" aria-selected={tab==='unread'} onClick={()=>setTab('unread')}>Sin leer {unread>0&&<span>{unread}</span>}</button></div><div className="notification-inbox-list">{visible.length===0?<p className="muted">No hay notificaciones {tab==='unread'?'sin leer':''}.</p>:visible.map(notice=><button key={notice.id} className={`notification-inbox-item${notice.read?'':' unread'}`} onClick={()=>onRead(notice.id)}><Bell size={17}/><span>{notice.text}</span>{!notice.read&&<i aria-label="Sin leer"/>}</button>)}</div>{unread>0&&<button className="notification-read-all" onClick={onReadAll}><CheckCheck size={16}/> Marcar todas como leídas</button>}</section>}</div>;
}
