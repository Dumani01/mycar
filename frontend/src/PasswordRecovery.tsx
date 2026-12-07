import {useEffect,useRef,useState,type FormEvent} from 'react';
import {ArrowLeft,Eye,EyeOff,LockKeyhole,Mail} from 'lucide-react';
import {requestPasswordRecovery,resetPassword} from './auth-client';
import './components/ui/login-3.css';
import './password-recovery.css';

export function PasswordRecovery({token,onLogin,onRequestNew}:{token:string;onLogin:()=>void;onRequestNew:()=>void}){
  const [configured,setConfigured]=useState<boolean|null>(null);
  const [statusError,setStatusError]=useState('');
  const [refresh,setRefresh]=useState(0);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const [complete,setComplete]=useState(false);
  const [show,setShow]=useState(false);
  const heading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{heading.current?.focus();},[]);
  useEffect(()=>{
    if(token)return;
    const controller=new AbortController();setConfigured(null);setStatusError('');
    fetch('/api/auth/recovery/status',{signal:controller.signal,cache:'no-store'}).then(async response=>{
      if(!response.ok)throw new Error();
      const data=await response.json() as {configured:boolean};if(!controller.signal.aborted)setConfigured(data.configured===true);
    }).catch(()=>{if(!controller.signal.aborted)setStatusError('No se pudo comprobar el servicio de correo. Reintenta la consulta.');});
    return()=>controller.abort();
  },[token,refresh]);
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy)return;
    const form=event.currentTarget,data=new FormData(form);setError('');setMessage('');
    const password=String(data.get('password')||'');
    if(token){
      if(password!==String(data.get('confirm'))){setError('Las contraseñas no coinciden. Revisa la confirmación.');return;}
      if(new TextEncoder().encode(password).length>72){setError('La contraseña supera 72 bytes. Usa menos caracteres.');return;}
    }
    setBusy(true);
    try{
      if(token){await resetPassword(token,password);form.reset();setComplete(true);}
      else setMessage(await requestPasswordRecovery(String(data.get('email'))));
    }catch(failure){setError(failure instanceof Error?failure.message:'No se pudo completar la solicitud. Intenta de nuevo.');}
    finally{setBusy(false);}
  }
  return <div className="login3-screen recovery-screen">
    <button type="button" className="login3-back" onClick={onLogin} disabled={busy}><ArrowLeft size={17} aria-hidden="true"/>Volver al acceso</button>
    <main className="login3-card recovery-card">
      <div className="login3-mark">{token?<LockKeyhole size={25} aria-hidden="true"/>:<Mail size={25} aria-hidden="true"/>}</div>
      <div className="login3-heading"><h1 ref={heading} tabIndex={-1}>{complete?'Contraseña actualizada':token?'Crea una nueva contraseña':'Recupera tu acceso'}</h1><p>{complete?'Cerramos las sesiones anteriores. Inicia sesión con tu nueva contraseña.':token?'El enlace vence en 20 minutos y solo puede usarse una vez.':'Escribe el correo que usaste para registrarte en MyCar.'}</p></div>
      {complete?<button type="button" className="login3-submit recovery-action" onClick={onLogin}>Ir a iniciar sesión</button>:<>
        {!token&&configured===null&&!statusError&&<p role="status" className="recovery-notice">Comprobando el servicio de correo…</p>}
        {!token&&configured===false&&<p role="status" className="recovery-notice">La recuperación por correo aún no está configurada. Contacta al taller para recuperar tu acceso.</p>}
        {statusError&&<div className="recovery-notice"><p role="alert">{statusError}</p><button type="button" className="secondary" onClick={()=>setRefresh(value=>value+1)}>Reintentar consulta</button></div>}
        {(token||configured===true)&&<form className="login3-form recovery-form" onSubmit={submit} aria-busy={busy}>
          {token?<>
            <label htmlFor="recovery-password">Nueva contraseña</label><div className="login3-field"><LockKeyhole size={17} aria-hidden="true"/><input id="recovery-password" name="password" type={show?'text':'password'} minLength={12} maxLength={72} required autoComplete="new-password" aria-describedby="recovery-hint" disabled={busy}/><button type="button" aria-label={show?'Ocultar contraseña':'Mostrar contraseña'} onClick={()=>setShow(value=>!value)}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></div>
            <small id="recovery-hint">Al menos 12 caracteres y un máximo de 72 bytes.</small>
            <label htmlFor="recovery-confirm">Confirmar nueva contraseña</label><div className="login3-field"><LockKeyhole size={17} aria-hidden="true"/><input id="recovery-confirm" name="confirm" type={show?'text':'password'} minLength={12} maxLength={72} required autoComplete="new-password" disabled={busy}/></div>
          </>:<><label htmlFor="recovery-email">Correo electrónico</label><div className="login3-field"><Mail size={17} aria-hidden="true"/><input id="recovery-email" name="email" type="email" maxLength={254} required autoComplete="email" placeholder="tu@correo.com" disabled={busy}/></div></>}
          {error&&<p className="recovery-error" role="alert">{error}</p>}
          {message&&<p className="recovery-notice" role="status">{message}</p>}
          <button className="login3-submit" type="submit" disabled={busy}>{busy?'Procesando…':token?'Guardar nueva contraseña':'Enviar enlace de recuperación'}</button>
        </form>}
        {token&&<button type="button" className="secondary recovery-action" disabled={busy} onClick={onRequestNew}>Solicitar otro enlace</button>}
      </>}
    </main>
  </div>;
}
