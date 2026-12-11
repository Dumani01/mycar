import {useEffect,useId,useRef,useState} from 'react';
import {CarFront,Mic,Sparkles,X,LoaderCircle,RotateCcw} from 'lucide-react';
import {topicOf,TOPIC_REFUSAL} from '../../shared/automotive';
import type {ChatTurn} from '../../shared/automotive';
import {HandoffBeam} from './components/ui/handoff-beam';
import SendButton from './components/ui/send-button';

type Dictation = {lang:string;interimResults:boolean;continuous:boolean;start:()=>void;stop:()=>void;onresult:((event:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;onend:(()=>void)|null;onerror:((event:{error:string})=>void)|null};
type SpeechWindow = Window & {SpeechRecognition?:new()=>Dictation;webkitSpeechRecognition?:new()=>Dictation};

type Citation={url:string;title:string};
type ChatVehicle={id:string;make:string;model:string;modelYear:number;market:string|null;trimName:string|null;mileage:number|null;mileageSource:string|null};
type Message=ChatTurn&{id:string;mode?:string;agentName?:string;citations?:Citation[]};
const welcome:Message={id:'welcome',role:'assistant',text:'Hola, soy MyCar AI. Hablemos de carros: modelos, mantenimiento, funcionamiento, piezas y dudas sobre tu vehículo. ¿En qué te ayudo?'};
export function CarChat({open,onClose,triggerId,preferredAgentId=null}:{open:boolean;onClose:()=>void;triggerId:string;preferredAgentId?:string|null}){
  const [messages,setMessages]=useState<Message[]>([welcome]);
  const [draft,setDraft]=useState('');
  const [status,setStatus]=useState<'loading'|'demo'|'gemini'|'openai'>('loading');
  const [vehicles,setVehicles]=useState<ChatVehicle[]>([]);
  const [selectedVehicleId,setSelectedVehicleId]=useState('');
  const [personalized,setPersonalized]=useState(false);
  const [busy,setBusy]=useState(false);
  const [replyVisible,setReplyVisible]=useState(false);
  const [beamPalette,setBeamPalette]=useState(['#e3af35','#7a4e05','#e3af35','#c2820a','#e3af35']);
  const [error,setError]=useState('');
  const [dictating,setDictating]=useState(false);
  const recognition=useRef<Dictation|null>(null);
  const speechSupported=typeof window!=='undefined'&&Boolean((window as SpeechWindow).SpeechRecognition||(window as SpeechWindow).webkitSpeechRecognition);
  const titleId=useId();
  const input=useRef<HTMLTextAreaElement>(null);
  const thread=useRef<HTMLDivElement>(null);
  const pending=useRef<AbortController|null>(null);
  const dialog=useRef<HTMLElement>(null);
  const previousFocus=useRef<HTMLElement|null>(null);
  const [statusCheck,setStatusCheck]=useState(0);
  useEffect(()=>{const css=getComputedStyle(document.documentElement);setBeamPalette(['--ring','--chart-3','--ring','--chart-2','--ring'].map(name=>css.getPropertyValue(name).trim()||'#e3af35'));},[]);
  useEffect(()=>{if(!replyVisible)return;const timer=setTimeout(()=>setReplyVisible(false),1500);return()=>clearTimeout(timer);},[replyVisible]);
  const close=()=>{recognition.current?.stop();onClose();requestAnimationFrame(()=>{const previous=previousFocus.current;const navigation=document.querySelector<HTMLElement>(window.matchMedia('(max-width: 760px)').matches?'.navbar2-mobile-toggle':'[data-mega-trigger="asistencia"]');const fallback=document.getElementById(triggerId)||navigation;const target=previous?.isConnected&&previous!==document.body?previous:fallback;target?.focus({preventScroll:true});});};
  function dictate(){
    if(dictating){recognition.current?.stop();return;}
    const Recognition=(window as SpeechWindow).SpeechRecognition||(window as SpeechWindow).webkitSpeechRecognition;
    if(!Recognition)return;
    const session=new Recognition();recognition.current=session;
    session.lang='es-CR';session.interimResults=false;session.continuous=false;
    session.onresult=event=>{const text=Array.from(event.results).map(result=>result[0]?.transcript||'').join(' ');setDraft(previous=>`${previous.trim()} ${text}`.trim().slice(0,2000));};
    session.onend=()=>{setDictating(false);recognition.current=null;input.current?.focus();};
    session.onerror=event=>{setDictating(false);setError(event.error==='not-allowed'?'Activa el permiso del micrófono para dictar, o escribe tu consulta.':'No pude escuchar la consulta. Puedes intentarlo otra vez o escribirla.');};
    try{setError('');session.start();setDictating(true);}catch{setError('El dictado no está disponible. Puedes escribir tu consulta.');}
  }
  useEffect(()=>{
    if(!open)return;
    previousFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
    const shell=document.querySelector<HTMLElement>('.main-shell');
    const dock=document.querySelector<HTMLElement>('.ai-dock');
    if(shell)shell.inert=true;
    if(dock)dock.inert=true;
    input.current?.focus();
    return()=>{if(shell)shell.inert=false;if(dock)dock.inert=false;};
  },[open]);
  useEffect(()=>{
    if(!open)return;
    const recheck=()=>setStatusCheck(value=>value+1);
    window.addEventListener('online',recheck);
    window.addEventListener('focus',recheck);
    return()=>{window.removeEventListener('online',recheck);window.removeEventListener('focus',recheck);};
  },[open]);
  useEffect(()=>{if(open&&thread.current)thread.current.scrollTop=thread.current.scrollHeight;},[messages,busy,open]);
  useEffect(()=>()=>{pending.current?.abort();recognition.current?.stop();},[]);
  useEffect(()=>{
    if(!open)return;
    const controller=new AbortController();
    let active=true;
    const timeout=setTimeout(()=>controller.abort(),4000);
    setStatus('loading');
    fetch('/api/chat/status',{signal:controller.signal}).then(async response=>{if(!response.ok)throw new Error('unavailable');const data=await response.json();if(active)setStatus(data.provider==='openai'?'openai':data.provider==='gemini'?'gemini':'demo');}).catch(()=>{if(active)setStatus('demo');}).finally(()=>clearTimeout(timeout));
    return()=>{active=false;controller.abort();clearTimeout(timeout);};
  },[open,statusCheck]);
  useEffect(()=>{
    if(!open)return;
    const controller=new AbortController();
    fetch('/api/chat/context',{credentials:'same-origin',signal:controller.signal}).then(async response=>{if(!response.ok)throw new Error('context unavailable');return response.json();}).then(data=>{
      if(controller.signal.aborted)return;
      const list=Array.isArray(data.vehicles)?data.vehicles as ChatVehicle[]:[];
      setVehicles(list);setPersonalized(data.personalized===true);
      setSelectedVehicleId(current=>list.some(vehicle=>vehicle.id===current)?current:(data.defaultVehicleId||list[0]?.id||''));
    }).catch(()=>{if(!controller.signal.aborted){setVehicles([]);setPersonalized(false);setSelectedVehicleId('');}});
    return()=>controller.abort();
  },[open]);
  async function send(text=draft){
    const value=text.trim();if(!value||busy||value.length>2000)return;
    recognition.current?.stop();
    const history=messages.filter(message=>message.id!=='welcome').slice(-12).map(({role,text})=>({role,text:text.slice(0,2000)}));
    setDraft('');setError('');setMessages(previous=>[...previous,{id:crypto.randomUUID(),role:'user',text:value}]);setBusy(true);
    const controller=new AbortController();pending.current=controller;
    try{
      let reply:string;let mode:string;let agentName:string|undefined;let citations:Citation[]=[];
      if(topicOf(value,history)==='offtopic'){reply=TOPIC_REFUSAL;mode='restricted';}
      else{
        const timeout=setTimeout(()=>controller.abort(),50000);
        try{
          const response=await fetch('/api/chat',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','x-mycar-request':'same-origin'},body:JSON.stringify({message:value,history,agentId:preferredAgentId,vehicleId:selectedVehicleId||null}),signal:controller.signal});
          const data=await response.json();if(!response.ok)throw new Error(data.error||'No pude responder. Inténtalo de nuevo.');
          if(typeof data.reply!=='string'||!data.reply.trim())throw new Error('La respuesta no tiene contenido. Vuelve a intentar.');
          reply=data.reply;mode=data.mode;agentName=typeof data.agentName==='string'?data.agentName:undefined;citations=Array.isArray(data.citations)?data.citations.filter((item:unknown):item is Citation=>Boolean(item&&typeof item==='object'&&typeof (item as Citation).url==='string'&&typeof (item as Citation).title==='string')):[];
        }finally{clearTimeout(timeout);}
      }
      if(controller.signal.aborted)return;
      setMessages(previous=>[...previous,{id:crypto.randomUUID(),role:'assistant',text:reply,mode,agentName,citations}]);
      setReplyVisible(true);
    }catch(cause){setError(controller.signal.aborted?'La consulta tardó demasiado. Puedes volver a enviarla.':(cause as Error).message);setDraft(value);}
    finally{setBusy(false);pending.current=null;}
  }
  if(!open)return null;
  return <><div className="car-chat-backdrop" aria-hidden="true" onClick={close}/><section ref={dialog} className="car-chat" id="mycar-chat" role="dialog" aria-modal="true" aria-labelledby={titleId} onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();close();}else if(event.key==='Tab'){const focusable=Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])')??[]);if(!focusable.length)return;const first=focusable[0];const last=focusable[focusable.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}}}>
    <header className="car-chat-header"><span className="chat-brand-icon"><Sparkles size={21}/></span><div><h2 id={titleId}>MyCar AI</h2></div><button className="icon-button" aria-label="Cerrar chat" onClick={close}><X size={20}/></button></header>
    <div className="chat-scope"><CarFront size={15}/><span>Solo consultas automotrices</span><span className="chat-mode">{status==='loading'?'Conectando…':status==='openai'?'OpenAI API':status==='gemini'?'Gemini':'Modo limitado'}</span></div>
    {status==='demo'&&<p className="chat-demo-note">Conecta OPENAI_API_KEY en el servidor para habilitar los agentes generativos y la investigación con fuentes.</p>}
    {vehicles.length>0&&<div className="chat-context-row"><CarFront size={15}/><label htmlFor={`${titleId}-vehicle`}>Vehículo de esta consulta</label><select id={`${titleId}-vehicle`} value={selectedVehicleId} onChange={event=>setSelectedVehicleId(event.target.value)}>{vehicles.map(vehicle=><option key={vehicle.id} value={vehicle.id}>{vehicle.make} {vehicle.model} {vehicle.modelYear}{vehicle.mileage!==null?` · ${vehicle.mileage.toLocaleString('es-CR')} km`:''}</option>)}</select></div>}
    <div className="chat-thread" ref={thread} role="log" aria-label="Conversación con MyCar AI" aria-live="polite" aria-relevant="additions text">{messages.map(message=><div className={`chat-message ${message.role}`} key={message.id}><span className="chat-message-author">{message.role==='user'?'Tú':message.agentName?`MyCar AI · ${message.agentName}`:'MyCar AI'}</span><p>{message.text}</p>{message.citations?.length? <div className="chat-citations"><strong>Fuentes consultadas</strong><ul>{message.citations.map(citation=><li key={citation.url}><a href={citation.url} target="_blank" rel="noopener noreferrer">{citation.title}</a></li>)}</ul></div>:null}</div>)}{busy&&<div className="chat-thinking" role="status"><LoaderCircle size={16} className="loading-icon"/>Preparando respuesta…</div>}</div>
    {messages.length===1&&<div className="chat-prompts">{['¿Cómo cuido las llantas de mi carro?','¿Qué significa un código OBD-II?'].map(text=><button key={text} onClick={()=>send(text)} disabled={busy||status==='loading'}>{text}</button>)}</div>}
    {error&&<p className="chat-error" role="alert">{error}</p>}
    <footer className="chat-gradient-footer">
    <HandoffBeam className="chat-handoff" phase={busy?'thinking':replyVisible?'speaking':dictating||draft.trim()?'listening':'idle'} level={busy ? 0 : replyVisible ? .45 : draft.trim() ? .22 : 0} radius={32} reach={22} intensity={.8} palette={beamPalette} tone="dark" phaseLabels={{idle:'Listo para tu consulta',listening:'Escribiendo consulta',thinking:'Preparando respuesta',speaking:'Respuesta disponible'}}><form className="chat-composer" onSubmit={event=>{event.preventDefault();void send();}}><label className="sr-only" htmlFor={`${titleId}-message`}>Consulta sobre tu carro</label><textarea ref={input} id={`${titleId}-message`} value={draft} onChange={event=>setDraft(event.target.value)} maxLength={2000} placeholder="Pregunta sobre tu carro…" rows={1} onKeyDown={event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.nativeEvent.isComposing){event.preventDefault();void send();}}}/><button className="chat-mic" type="button" onClick={dictate} disabled={!speechSupported||busy} aria-label={dictating?'Detener dictado':'Dictar consulta'} aria-pressed={dictating} title={speechSupported?'Dictar consulta':'Dictado no disponible en este navegador'}><Mic size={18}/></button><SendButton busy={busy} disabled={!draft.trim()||busy||status==='loading'}/></form></HandoffBeam>
    <div className="chat-bottom"><span>{personalized?status==='openai'?'Al enviar se comparte contexto técnico con OpenAI; MyCar no envía tu placa ni VIN.':status==='gemini'?'Al enviar se comparte contexto técnico con Gemini; MyCar no envía tu placa ni VIN.':'El contexto permanece en el servidor hasta conectar IA; no se envía tu placa ni VIN.':'Orientación general · sin diagnóstico a distancia'}</span><button className="text-button" disabled={busy||messages.length===1} onClick={()=>{setMessages([welcome]);setDraft('');setError('');input.current?.focus();}}><RotateCcw size={12}/>Nueva consulta</button></div>
    </footer>
  </section></>;
}
