import type {Role} from './domain';

export interface AccountUser {
  id: string;
  email: string;
  fullName: string;
  roles: Role[];
}

async function request<T>(path:string,options:RequestInit={}):Promise<T>{
  let response:Response;
  try {
    response=await fetch(path,{credentials:'same-origin',...options,headers:{...options.headers,'x-mycar-request':'same-origin'}});
  } catch {
    throw new Error('No se pudo conectar con el servidor. Revisa que la API esté iniciada.');
  }
  if(!response.ok){
    const body=await response.json().catch(()=>null) as {error?:string}|null;
    throw new Error(body?.error||`La solicitud falló (${response.status}).`);
  }
  return response.status===204?undefined as T:response.json() as Promise<T>;
}

export async function getAccount():Promise<AccountUser|null>{
  try {return (await request<{user:AccountUser}>('/api/auth/me')).user;}
  catch {return null;}
}

export async function signIn(email:string,password:string):Promise<AccountUser>{
  return (await request<{user:AccountUser}>('/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password})})).user;
}

export async function signOut():Promise<void>{
  await request('/api/auth/logout',{method:'POST'});
}

export async function changePassword(currentPassword:string,newPassword:string):Promise<void>{
  await request('/api/auth/password',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({currentPassword,newPassword})});
}

export async function registerOwner(fullName:string,email:string,password:string,consent:{termsVersion:string;privacyVersion:string}):Promise<AccountUser>{
  return (await request<{user:AccountUser}>('/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({fullName,email,password,acceptTerms:true,acceptPrivacy:true,...consent})})).user;
}

export async function requestPasswordRecovery(email:string):Promise<string>{
  return (await request<{message:string}>('/api/auth/recovery/request',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email})})).message;
}

export async function resetPassword(token:string,newPassword:string):Promise<void>{
  await request('/api/auth/recovery/reset',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token,newPassword})});
}
