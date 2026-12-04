import {useState,type FormEvent} from 'react';
import {changePassword} from './auth-client';

export function ChangePassword({onChanged}:{onChanged:()=>void}){
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setError('');
    const form=event.currentTarget,data=new FormData(form);
    const current=String(data.get('currentPassword')),next=String(data.get('newPassword'));
    if(next!==data.get('confirmation')){setError('Las contraseñas nuevas no coinciden.');return;}
    if(new TextEncoder().encode(next).length>72){setError('La nueva contraseña no puede superar 72 bytes. Usa menos caracteres.');return;}
    setPending(true);
    try{await changePassword(current,next);form.reset();onChanged();}
    catch(cause){setError(cause instanceof Error?cause.message:'No se pudo actualizar la contraseña. Intenta nuevamente.');}
    finally{setPending(false);}
  };
  return <section className="panel"><form className="stack-form" onSubmit={submit} aria-labelledby="change-password-title">
    <h3 id="change-password-title">Cambiar contraseña</h3>
    <p>Al guardar se cerrarán todas tus sesiones. Después podrás acceder con la nueva contraseña.</p>
    <label>Contraseña actual<input type="password" name="currentPassword" autoComplete="current-password" required disabled={pending}/></label>
    <label>Nueva contraseña<input type="password" name="newPassword" autoComplete="new-password" minLength={12} required disabled={pending} aria-describedby="password-requirement"/></label>
    <small id="password-requirement">Al menos 12 caracteres y un máximo de 72 bytes. Debe ser distinta de la actual.</small>
    <label>Confirmar nueva contraseña<input type="password" name="confirmation" autoComplete="new-password" minLength={12} required disabled={pending}/></label>
    {error&&<p className="info-banner error" role="alert">{error}</p>}
    <button className="primary" type="submit" disabled={pending}>{pending?'Actualizando…':'Guardar nueva contraseña'}</button>
  </form></section>;
}
