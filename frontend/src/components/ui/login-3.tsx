import {useState,type FormEvent} from 'react';
import {Eye,EyeOff,LockKeyhole,Mail,X} from 'lucide-react';
import {MyCarMark} from './mycar-mark';
import './login-3.css';

interface Login3Props {
  onEnter:(email:string,password:string)=>Promise<void>;
  onRegister:()=>void;
  onRecover:()=>void;
  onClose:()=>void;
}

export function Login3({onEnter,onRegister,onRecover,onClose}:Login3Props){
  const [showPassword,setShowPassword]=useState(false);
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    setError('');setPending(true);
    try{await onEnter(String(data.get('email')),String(data.get('password')));}
    catch(cause){setError(cause instanceof Error?cause.message:'No se pudo iniciar sesión.');}
    finally{setPending(false);}
  };
  return <main className="login3-screen">
    <button className="login3-back" onClick={onClose}><X size={17}/> Volver a MyCar</button>
    <section className="login3-card" aria-labelledby="login3-title">
      <div className="login3-mark"><MyCarMark width={50} height={50}/></div>
      <div className="login3-heading"><h1 id="login3-title">Bienvenido a MyCar</h1><p>¿Primera vez aquí? <button type="button" onClick={onRegister}>Crear cuenta</button></p></div>
      <p className="login3-intro">Accede para consultar la información vinculada a tu cuenta.</p>
      <form onSubmit={submit} className="login3-form">
        <label htmlFor="login3-email">Correo electrónico</label>
        <div className="login3-field"><Mail size={17}/><input id="login3-email" name="email" type="email" autoComplete="email" placeholder="tu@correo.com" required/></div>
        <label htmlFor="login3-password">Contraseña</label>
        <div className="login3-field"><LockKeyhole size={17}/><input id="login3-password" name="password" type={showPassword?'text':'password'} autoComplete="current-password" minLength={8} placeholder="Tu contraseña" required/><button type="button" aria-label={showPassword?'Ocultar contraseña':'Mostrar contraseña'} onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></div>
        <button type="button" className="login3-recover" onClick={onRecover}>¿Olvidaste tu contraseña?</button>
        {error&&<p className="login3-error" role="alert">{error}</p>}
        <button className="login3-submit" type="submit" disabled={pending}>{pending?'Verificando…':'Iniciar sesión'}</button>
      </form>
      <p className="login3-privacy">Al acceder, se aplican los permisos de tu cuenta.</p>
    </section>
  </main>;
}
