import {createHash,randomBytes,randomUUID} from 'node:crypto';
import bcrypt from 'bcrypt';
import nodemailer from 'nodemailer';
import {createMicrosoftTokenProvider} from './microsoft-mail-token.mjs';
import {withDatabaseContext} from './postgres.mjs';

const EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOKEN=/^[A-Za-z0-9_-]{43}$/;
const GENERIC='Si la cuenta existe y está activa, recibirás un enlace para crear una nueva contraseña. Revisa también el correo no deseado.';
const INVALID='El enlace no es válido o venció. Solicita uno nuevo.';
const digest=value=>createHash('sha256').update(value).digest('hex');

export function recoveryOrigin(value,production=false){
  try{
    const url=new URL(value);
    const loopback=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
    if(url.username||url.password||url.search||url.hash||url.pathname!=='/'||!(url.protocol==='https:'||(!production&&loopback&&url.protocol==='http:')))return null;
    return url.origin;
  }catch{return null;}
}

export function createRecoveryMailer(env=process.env,transportFactory=nodemailer.createTransport){
  const origin=recoveryOrigin(env.MYCAR_PUBLIC_ORIGIN,env.NODE_ENV==='production');
  const port=Number(env.SMTP_PORT||587);
  if(!origin||!env.SMTP_HOST||/[\r\n]/.test(env.SMTP_HOST)||!EMAIL.test(env.SMTP_FROM||'')||/[<>,;:]/.test(env.SMTP_FROM)||![465,587].includes(port)||!env.SMTP_USER)return null;
  let auth;
  if(env.SMTP_AUTH_MODE==='microsoft-oauth2'){
    const provisionCallback=createMicrosoftTokenProvider(env);
    if(!provisionCallback||port!==587||!['smtp.office365.com','smtp-mail.outlook.com'].includes(env.SMTP_HOST.toLowerCase())||env.SMTP_FROM.toLowerCase()!==env.SMTP_USER.toLowerCase())return null;
    auth={type:'OAuth2',user:env.SMTP_USER,provisionCallback};
  }else{
    if(env.SMTP_AUTH_MODE&&env.SMTP_AUTH_MODE!=='password'||!env.SMTP_PASSWORD)return null;
    auth={user:env.SMTP_USER,pass:env.SMTP_PASSWORD};
  }
  const transport=transportFactory({host:env.SMTP_HOST,port,secure:port===465,requireTLS:true,tls:{minVersion:'TLSv1.2'},auth,connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000,disableFileAccess:true,disableUrlAccess:true,logger:false,debug:false});
  return {
    origin,
    verify:()=>transport.verify(),
    async sendReset(to,link){
      if(!EMAIL.test(to)||/[<>,;:]/.test(to))throw new Error('Destino de correo inválido.');
      await transport.sendMail({from:env.SMTP_FROM,to,subject:'Recupera tu acceso a MyCar',text:`Recibimos una solicitud para recuperar tu acceso a MyCar.\n\nAbre este enlace para crear una nueva contraseña:\n${link}\n\nVence en 20 minutos y solo se puede usar una vez. Solo funciona el enlace más reciente.\nSi no lo solicitaste, ignora este correo. Tu contraseña no ha cambiado.`});
    },
    async sendConfirmation(to){
      if(!EMAIL.test(to)||/[<>,;:]/.test(to))throw new Error('Destino de correo inválido.');
      await transport.sendMail({from:env.SMTP_FROM,to,subject:'Tu contraseña de MyCar cambió',text:'Tu contraseña de MyCar se ha restablecido y se cerraron todas las sesiones anteriores.\nSi no realizaste este cambio, solicita otro enlace de recuperación y contacta al taller.'});
    },
  };
}

export function installRecoveryRoutes(app,{db,mailer=createRecoveryMailer(),clock=Date.now,onDeliveryError=()=>console.error('No se pudo entregar un correo de recuperación de MyCar.')}={}){
  const configured=Boolean(db&&mailer&&recoveryOrigin(mailer.origin));
  const buckets=new Map(),pending=new Set();
  const limit=(req,res,kind,email='')=>{
    const now=clock(),ip=String(req.ip||req.socket?.remoteAddress||'unknown').slice(0,100);
    for(const [key,bucket]of buckets)if(bucket.until<=now)buckets.delete(key);
    const rules=[{key:`${kind}:${ip}`,max:20,ms:900000}];
    if(kind==='request')rules.push({key:`email:${digest(email)}`,max:3,ms:3600000});
    let retry=0;
    for(const rule of rules){const bucket=buckets.get(rule.key);if(bucket?.count>=rule.max)retry=Math.max(retry,bucket.until-now);}
    if(buckets.size+rules.filter(rule=>!buckets.has(rule.key)).length>10000||pending.size>=20)retry=Math.max(retry,60000);
    if(retry){res.set('Retry-After',String(Math.max(1,Math.ceil(retry/1000))));res.status(429).json({error:'Has realizado muchas solicitudes. Espera antes de volver a intentar.'});return false;}
    for(const rule of rules){const bucket=buckets.get(rule.key)||{until:now+rule.ms,count:0};bucket.count++;buckets.set(rule.key,bucket);}
    return true;
  };
  const background=work=>{
    const promise=Promise.resolve().then(work).catch(()=>onDeliveryError());
    pending.add(promise);void promise.finally(()=>pending.delete(promise));
  };
  app.use('/api/auth/recovery',(_req,res,next)=>{res.set('Cache-Control','no-store');res.set('Referrer-Policy','no-referrer');next();});
  app.get('/api/auth/recovery/status',(_req,res)=>res.json({configured}));
  app.post('/api/auth/recovery/request',(req,res)=>{
    if(!configured)return res.status(503).json({error:'La recuperación por correo aún no está configurada. Contacta al taller para recuperar tu acceso.'});
    const email=typeof req.body?.email==='string'?req.body.email.trim().toLowerCase():'';
    if(!limit(req,res,'request',email))return;
    if(!EMAIL.test(email)||email.length>254)return res.status(400).json({error:'Escribe un correo electrónico válido.'});
    // La respuesta no espera búsquedas ni SMTP: no revela cuentas por tiempo o contenido.
    res.status(202).json({message:GENERIC});
    background(async()=>{
      let connection,begun=false,id,userId;
      const token=randomBytes(32).toString('base64url');
      try{
        const [candidates]=await withDatabaseContext({scope:'recovery_email',lookupEmail:email},()=>db.execute('SELECT id FROM users WHERE email=?',[email]));
        const candidate=candidates[0];if(!candidate)return;
        connection=await db.getConnection();await withDatabaseContext({userId:candidate.id,scope:'user'},()=>connection.beginTransaction());begun=true;
        const [users]=await connection.execute('SELECT id,email,is_active FROM users WHERE id=? FOR UPDATE',[candidate.id]);
        const user=users[0];
        if(!user?.is_active||user.email!==email){await connection.rollback();begun=false;return;}
        userId=user.id;
        id=randomUUID();
        await connection.execute('UPDATE password_reset_tokens SET used_at=UTC_TIMESTAMP(3) WHERE user_id=? AND used_at IS NULL',[user.id]);
        await connection.execute('INSERT INTO password_reset_tokens (id,user_id,token_hash,expires_at,created_at) VALUES (?,?,?,DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 20 MINUTE),UTC_TIMESTAMP(3))',[id,user.id,digest(token)]);
        await connection.commit();begun=false;
      }catch(error){if(begun)await connection.rollback();throw error;}
      finally{connection?.release();}
      const link=new URL('/',mailer.origin);link.hash=`recover=${token}`;
      try{await mailer.sendReset(email,link.href);}
      catch(error){await withDatabaseContext({userId,scope:'user'},()=>db.execute('UPDATE password_reset_tokens SET used_at=COALESCE(used_at,UTC_TIMESTAMP(3)) WHERE id=?',[id]));throw error;}
    });
  });
  app.post('/api/auth/recovery/reset',async(req,res,next)=>{
    if(!db)return res.status(503).json({error:'La autenticación aún no está configurada en el servidor.'});
    if(!limit(req,res,'reset'))return;
    const {token,newPassword}=req.body||{};
    if(typeof token!=='string'||!TOKEN.test(token))return res.status(400).json({error:INVALID});
    if(typeof newPassword!=='string'||newPassword.length<12||Buffer.byteLength(newPassword,'utf8')>72)return res.status(400).json({error:'La nueva contraseña debe tener al menos 12 caracteres y no superar 72 bytes.'});
    let connection,begun=false,email;
    try{
      connection=await db.getConnection();
      const [candidates]=await withDatabaseContext({scope:'recovery_token',lookupHash:digest(token)},()=>connection.execute('SELECT user_id FROM password_reset_tokens WHERE token_hash=?',[digest(token)]));
      if(!candidates.length)return res.status(400).json({error:INVALID});
      const userId=candidates[0].user_id;
      await withDatabaseContext({userId,scope:'user'},()=>connection.beginTransaction());begun=true;
      // Mismo orden de bloqueos que cambio de contraseña y login: usuario, luego token.
      const [users]=await connection.execute('SELECT email,password_hash,is_active FROM users WHERE id=? FOR UPDATE',[userId]);
      const [tokens]=await connection.execute('SELECT id FROM password_reset_tokens WHERE user_id=? AND token_hash=? AND used_at IS NULL AND expires_at>UTC_TIMESTAMP(3) FOR UPDATE',[userId,digest(token)]);
      if(!users[0]?.is_active||!tokens.length){await connection.rollback();begun=false;return res.status(400).json({error:INVALID});}
      if(await bcrypt.compare(newPassword,users[0].password_hash)){await connection.rollback();begun=false;return res.status(400).json({error:'Elige una contraseña distinta de la actual.'});}
      const hash=await bcrypt.hash(newPassword,12);email=users[0].email;
      await connection.execute('UPDATE users SET password_hash=? WHERE id=?',[hash,userId]);
      await connection.execute('UPDATE password_reset_tokens SET used_at=UTC_TIMESTAMP(3) WHERE user_id=? AND used_at IS NULL',[userId]);
      await connection.execute('UPDATE auth_sessions SET revoked_at=COALESCE(revoked_at,UTC_TIMESTAMP(3)) WHERE user_id=? AND revoked_at IS NULL',[userId]);
      await connection.commit();begun=false;
      res.set('Set-Cookie',`mycar_session=; Max-Age=0; Path=/api; HttpOnly; SameSite=Strict${process.env.NODE_ENV==='production'?'; Secure':''}`);
      res.status(204).end();
      if(mailer?.sendConfirmation)background(()=>mailer.sendConfirmation(email));
    }catch(error){if(begun)await connection.rollback();next(error);}
    finally{connection?.release();}
  });
  return {drain:()=>Promise.all([...pending])};
}
