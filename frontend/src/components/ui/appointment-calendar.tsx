import {useEffect,useMemo,useRef,useState} from 'react';
import {CalendarDays,ChevronDown,ChevronLeft,ChevronRight,Clock3} from 'lucide-react';
import './appointment-calendar.css';

interface AppointmentCalendarProps {
  value:string;
  onChange:(value:string)=>void;
  disabled?:boolean;
}

const TIME_ZONE='America/Costa_Rica';

function datePartsInCostaRica(date=new Date()){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:TIME_ZONE,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
  const part=(type:Intl.DateTimeFormatPartTypes)=>parts.find(item=>item.type===type)?.value||'';
  return {year:Number(part('year')),month:Number(part('month'))-1,day:Number(part('day'))};
}

function keyFromParts(year:number,month:number,day:number){return `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;}
function parseDateKey(value:string){const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value);return match?{year:Number(match[1]),month:Number(match[2])-1,day:Number(match[3])}:null;}
function dateAtNoon(value:string){const parts=parseDateKey(value);return parts?new Date(Date.UTC(parts.year,parts.month,parts.day,12)):null;}
function dateTimeToUtc(date:string,time:string){if(!parseDateKey(date)||!/^\d{2}:\d{2}$/.test(time))return null;const result=new Date(`${date}T${time}:00-06:00`);return Number.isFinite(result.getTime())?result:null;}

export function appointmentLocalToUtc(value:string){
  const match=/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(value);
  const date=match&&dateTimeToUtc(match[1],match[2]);
  return date?date.toISOString():null;
}

export function AppointmentCalendar({value,onChange,disabled=false}:AppointmentCalendarProps){
  const rootRef=useRef<HTMLDivElement>(null);
  const todayParts=datePartsInCostaRica();
  const todayKey=keyFromParts(todayParts.year,todayParts.month,todayParts.day);
  const [open,setOpen]=useState(false);
  const [draftDate,setDraftDate]=useState(value.slice(0,10));
  const [draftTime,setDraftTime]=useState(value.slice(11,16));
  const [view,setView]=useState(()=>{
    const selected=parseDateKey(value.slice(0,10));
    return selected?{year:selected.year,month:selected.month}:{year:todayParts.year,month:todayParts.month};
  });
  const monthStart=useMemo(()=>new Date(Date.UTC(view.year,view.month,1,12)),[view.year,view.month]);
  const monthLabel=new Intl.DateTimeFormat('es-CR',{month:'long',year:'numeric',timeZone:'UTC'}).format(monthStart);
  const firstWeekday=(monthStart.getUTCDay()+6)%7;
  const daysInMonth=new Date(Date.UTC(view.year,view.month+1,0)).getUTCDate();
  const cells=[...Array(firstWeekday).fill(null),...Array.from({length:daysInMonth},(_,index)=>index+1)];
  const previousMonth=view.month===0?{year:view.year-1,month:11}:{year:view.year,month:view.month-1};
  const previousDisabled=previousMonth.year<todayParts.year||previousMonth.year===todayParts.year&&previousMonth.month<todayParts.month;

  useEffect(()=>{
    if(!open)return;
    setDraftDate(value.slice(0,10));setDraftTime(value.slice(11,16));
    const selected=parseDateKey(value.slice(0,10));
    setView(selected?{year:selected.year,month:selected.month}:{year:todayParts.year,month:todayParts.month});
  },[open,value,todayParts.year,todayParts.month]);

  useEffect(()=>{
    if(!open)return;
    const outside=(event:PointerEvent)=>{if(rootRef.current&&!rootRef.current.contains(event.target as Node))setOpen(false);};
    const escape=(event:KeyboardEvent)=>{if(event.key==='Escape')setOpen(false);};
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
    return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
  },[open]);

  const draftInstant=dateTimeToUtc(draftDate,draftTime);
  const canConfirm=Boolean(draftInstant&&draftInstant.getTime()>Date.now());
  const selectedLabel=(()=>{
    const parts=parseDateKey(value.slice(0,10));
    const time=value.slice(11,16);
    if(!parts||!/^\d{2}:\d{2}$/.test(time))return 'Selecciona fecha y hora';
    const date=dateAtNoon(value.slice(0,10));
    return `${new Intl.DateTimeFormat('es-CR',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).format(date!)} · ${time}`;
  })();

  return <div className="appointment-calendar" ref={rootRef}>
    <span className="appointment-calendar-label">Fecha y hora preferida</span>
    <button type="button" className="appointment-calendar-trigger" aria-haspopup="dialog" aria-expanded={open} disabled={disabled} onClick={()=>setOpen(previous=>!previous)}>
      <CalendarDays size={17} aria-hidden="true"/><span className={value?'':'is-placeholder'}>{selectedLabel}</span><ChevronDown size={16} aria-hidden="true"/>
    </button>
    {open&&<section className="appointment-calendar-popover" role="dialog" aria-label="Seleccionar fecha y hora">
      <div className="appointment-calendar-main">
        <div className="appointment-calendar-monthbar"><button type="button" aria-label="Mes anterior" disabled={previousDisabled} onClick={()=>setView(previousMonth)}><ChevronLeft size={17}/></button><strong>{monthLabel}</strong><button type="button" aria-label="Mes siguiente" onClick={()=>setView(view.month===11?{year:view.year+1,month:0}:{year:view.year,month:view.month+1})}><ChevronRight size={17}/></button></div>
        <div className="appointment-calendar-weekdays" aria-hidden="true">{['L','M','M','J','V','S','D'].map((day,index)=><span key={`${day}-${index}`}>{day}</span>)}</div>
        <div className="appointment-calendar-days" role="grid" aria-label={monthLabel}>
          {cells.map((day,index)=>{
            if(day===null)return <span className="appointment-calendar-empty" key={`empty-${index}`}/>;
            const key=keyFromParts(view.year,view.month,day),isPast=key<todayKey,isSelected=key===draftDate,isToday=key===todayKey;
            return <button type="button" role="gridcell" aria-selected={isSelected} aria-current={isToday?'date':undefined} disabled={isPast} className={isSelected?'selected':''} key={key} onClick={()=>setDraftDate(key)}>{day}</button>;
          })}
        </div>
      </div>
      <aside className="appointment-calendar-time">
        <strong><Clock3 size={16}/> Hora</strong>
        <label>Hora preferida<input type="time" value={draftTime} disabled={!draftDate} onChange={event=>setDraftTime(event.target.value)}/></label>
        <p>El taller tiene un solo puesto. La disponibilidad se verifica para la duración del servicio y puede cambiar antes de confirmar la solicitud.</p>
      </aside>
      <div className="appointment-calendar-actions"><button type="button" className="appointment-calendar-cancel" onClick={()=>setOpen(false)}>Cancelar</button><button type="button" className="appointment-calendar-confirm" disabled={!canConfirm} onClick={()=>{onChange(`${draftDate}T${draftTime}`);setOpen(false);}}>Usar fecha y hora</button></div>
    </section>}
    <input type="hidden" value={value} readOnly aria-hidden="true"/>
  </div>;
}
