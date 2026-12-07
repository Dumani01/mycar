const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SCOPE='https://outlook.office.com/SMTP.Send offline_access';

// Se usa después de que el titular autorice la aplicación. No inicia sesión ni solicita permisos.
export function createMicrosoftTokenProvider(env,{fetchImpl=fetch,clock=Date.now}={}){
  const tenant=env.MICROSOFT_TENANT_ID||'organizations';
  if(!['common','organizations','consumers'].includes(tenant)&&!UUID.test(tenant))return null;
  if(!UUID.test(env.MICROSOFT_CLIENT_ID||'')||!env.MICROSOFT_CLIENT_SECRET||!env.MICROSOFT_REFRESH_TOKEN||!env.SMTP_USER)return null;
  const endpoint=`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`;
  let refreshToken=env.MICROSOFT_REFRESH_TOKEN,cached=null,pending=null;
  const obtain=async renew=>{
    if(renew)cached=null;
    if(cached&&cached.expires>clock()+60000)return cached;
    if(pending)return pending;
    pending=(async()=>{
      const body=new URLSearchParams({client_id:env.MICROSOFT_CLIENT_ID,client_secret:env.MICROSOFT_CLIENT_SECRET,grant_type:'refresh_token',refresh_token:refreshToken,scope:SCOPE});
      const response=await fetchImpl(endpoint,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded',accept:'application/json'},body:body.toString(),signal:AbortSignal.timeout(10000)});
      if(!response.ok)throw new Error('Microsoft no autorizó el envío de correo.');
      const data=await response.json();
      if(typeof data.access_token!=='string'||!data.access_token||data.access_token.length>32768||!Number.isFinite(Number(data.expires_in))||Number(data.expires_in)<=60||Number(data.expires_in)>86400)throw new Error('Respuesta de autorización de correo inválida.');
      if(typeof data.refresh_token==='string'&&data.refresh_token&&data.refresh_token.length<=32768)refreshToken=data.refresh_token;
      cached={token:data.access_token,expires:clock()+Number(data.expires_in)*1000};return cached;
    })();
    try{return await pending;}finally{pending=null;}
  };
  return (user,renew,callback)=>{
    if(String(user).trim().toLowerCase()!==env.SMTP_USER.trim().toLowerCase())return callback(new Error('Cuenta de correo no permitida.'));
    void obtain(renew).then(value=>callback(null,value.token,value.expires)).catch(()=>callback(new Error('No se pudo autorizar el correo Microsoft. Revisa la conexión del remitente.')));
  };
}
