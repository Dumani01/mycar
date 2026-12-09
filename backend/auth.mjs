import {randomUUID,createHmac} from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import mysql from 'mysql2/promise';
import {createPostgresDatabase} from './postgres.mjs';

export function createDatabase(env=process.env){
  if(env.DB_DRIVER==='postgres')return createPostgresDatabase(env);
  if(!env.DB_HOST||!env.DB_USER||!env.DB_NAME)return null;
  return mysql.createPool({host:env.DB_HOST,port:Number(env.DB_PORT||3306),user:env.DB_USER,password:env.DB_PASSWORD||'',database:env.DB_NAME,serverPublicKey:env.DB_SERVER_PUBLIC_KEY?.replace(/\\n/g,'\n'),timezone:'Z',waitForConnections:true,connectionLimit:5,decimalNumbers:false});
}

const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const sessionIdPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DUMMY_HASH='$2b$12$mw9arRJuTEgB3w5VKW.0v.FeibuAcen353kdawafS3HT7dDWIK7W2';
function publicUser(row){return {id:row.id,email:row.email,fullName:row.full_name,roles:row.roles};}

export function installAuthRoutes(app,{db,secret,tokenExpiry='8h',rateClock=Date.now}={}){
  const available=Boolean(db&&secret&&secret.length>=32);
  const unavailable=(res)=>res.status(503).json({error:'La autenticación aún no está configurada en el servidor.'});
  const cookieName='mycar_session';
  const cookieOptions='Path=/api; HttpOnly; SameSite=Strict';
  const secureCookie=process.env.NODE_ENV==='production'?'; Secure':'';
  const stamp=hash=>createHmac('sha256',secret).update(hash).digest('hex');
  const changes=new Map();
  // Límites por proceso, con memoria acotada. No sustituyen un limitador
  // compartido al desplegar varias instancias. El reloj se inyecta en pruebas.
  const attempts=new Map();let lastSweep=0;
  const admit=(rules)=>{
    const now=rateClock();
    if(now-lastSweep>=60000||attempts.size>=10000){for(const [key,value] of attempts)if(value.until<=now)attempts.delete(key);lastSweep=now;}
    let remaining=0;
    for(const {key,max} of rules){
      const current=attempts.get(key);
      if(current&&current.until>now&&current.count>=max)remaining=Math.max(remaining,current.until-now);
    }
    if(attempts.size+rules.filter(({key})=>!attempts.has(key)).length>10000)remaining=Math.max(remaining,60000);
    if(remaining)return Math.max(1,Math.ceil(remaining/1000));
    for(const {key,window} of rules){const previous=attempts.get(key);const bucket=previous&&previous.until>now?previous:{count:0,until:now+window};bucket.count++;attempts.set(key,bucket);}
    return 0;
  };
  const rateLimit=(req,res,kind,email='')=>{
    const ip=String(req.ip||req.socket?.remoteAddress||'unknown').slice(0,100);
    const rules=kind==='register'?[{key:`register:${ip}`,max:10,window:3600000}]:[
      {key:`login:${ip}`,max:60,window:60000},
      {key:`account:${createHmac('sha256',secret).update(`${ip}\0${String(email).trim().toLowerCase().slice(0,254)}`).digest('hex')}`,max:10,window:900000},
    ];
    const retry=admit(rules);
    if(retry){res.set('Retry-After',String(retry));res.status(429).json({error:'Demasiados intentos de acceso. Espera antes de volver a intentar.'});return false;}
    return true;
  };
  const credentials=req=>{
    const bearer=/^Bearer (\S+)$/.exec(req.get('authorization')||'');
    const cookie=(req.get('cookie')||'').split(';').map(part=>part.trim()).find(part=>part.startsWith(`${cookieName}=`));
    return {bearer,cookie,token:bearer?.[1]||cookie?.slice(cookieName.length+1)};
  };
  const allowedWrite=(req,res,source)=>{
    if(!source.bearer&&source.cookie&&!['GET','HEAD','OPTIONS'].includes(req.method)&&req.get('x-mycar-request')!=='same-origin'){
      res.status(403).json({error:'Solicitud no permitida.'});return false;
    }return true;
  };
  const clearCookie=res=>res.set('Set-Cookie',`${cookieName}=; Max-Age=0; ${cookieOptions}${secureCookie}`);
  app.get('/api/auth/status',(_req,res)=>res.json({configured:available}));

  app.post('/api/auth/register',async(req,res)=>{
    if(!available)return unavailable(res);
    const {email,password,fullName}=req.body||{};
    if(!rateLimit(req,res,'register'))return;
    if(typeof email!=='string'||!emailPattern.test(email)||email.length>254||typeof password!=='string'||password.length<12||Buffer.byteLength(password,'utf8')>72||typeof fullName!=='string'||!fullName.trim()||fullName.trim().length>160)return res.status(400).json({error:'Indica nombre, correo válido y contraseña de 12 a 72 bytes.'});
    const normalized=email.trim().toLowerCase();
    const hash=await bcrypt.hash(password,12);
    const connection=await db.getConnection();
    try{
      await connection.beginTransaction();
      const id=randomUUID();
      await connection.execute('INSERT INTO users (id,email,password_hash,full_name) VALUES (?,?,?,?)',[id,normalized,hash,fullName.trim()]);
      await connection.execute('INSERT INTO user_roles (user_id,role_code) VALUES (?,?)',[id,'propietario']);
      await connection.commit();
      return res.status(201).json({user:{id,email:normalized,fullName:fullName.trim(),roles:['propietario']}});
    }catch(error){
      await connection.rollback();
      if(error.code==='ER_DUP_ENTRY')return res.status(409).json({error:'No se pudo registrar esa cuenta.'});
      throw error;
    }finally{connection.release();}
  });

  app.post('/api/auth/login',async(req,res,next)=>{
    if(!available)return unavailable(res);
    const {email,password}=req.body||{};
    if(!rateLimit(req,res,'login',typeof email==='string'?email:''))return;
    if(typeof email!=='string'||typeof password!=='string'||email.length>254||Buffer.byteLength(password,'utf8')>72)return res.status(400).json({error:'Credenciales inválidas.'});
    const [rows]=await db.execute(`SELECT u.id,u.email,u.password_hash,u.full_name,u.is_active,GROUP_CONCAT(r.role_code) AS role_codes FROM users u LEFT JOIN user_roles r ON r.user_id=u.id WHERE u.email=? GROUP BY u.id`,[email.trim().toLowerCase()]);
    const row=rows[0];
    const valid=await bcrypt.compare(password,row?.password_hash||DUMMY_HASH);
    if(!row||!row.is_active||!valid)return res.status(401).json({error:'Credenciales inválidas.'});
    const roles=(row.role_codes||'').split(',').filter(Boolean);
    const user=publicUser({...row,roles});
    const sessionId=randomUUID();
    const token=jwt.sign({sub:row.id,credential:stamp(row.password_hash)},secret,{jwtid:sessionId,expiresIn:tokenExpiry,issuer:'mycar',audience:'mycar-web'});
    const expiresAt=new Date(jwt.decode(token).exp*1000);
    let connection,begun=false;
    try{
      connection=await db.getConnection();await connection.beginTransaction();begun=true;
      const [current]=await connection.execute('SELECT password_hash,is_active FROM users WHERE id=? FOR UPDATE',[row.id]);
      if(!current[0]?.is_active||current[0].password_hash!==row.password_hash){await connection.rollback();begun=false;return res.status(401).json({error:'Credenciales inválidas.'});}
      await connection.execute('INSERT INTO auth_sessions (id,user_id,expires_at,created_at) VALUES (?,?,?,UTC_TIMESTAMP(3))',[sessionId,row.id,expiresAt.toISOString().slice(0,23).replace('T',' ')]);
      await connection.commit();begun=false;
      const maxAge=Math.max(0,Math.floor((expiresAt.getTime()-Date.now())/1000));
      res.set('Set-Cookie',`${cookieName}=${token}; Max-Age=${maxAge}; ${cookieOptions}${secureCookie}`);
      return res.json({token,user});
    }catch(error){if(begun)await connection.rollback();next(error);}finally{connection?.release();}
  });

  app.post('/api/auth/logout',async(req,res,next)=>{
    if(!available)return unavailable(res);
    const source=credentials(req);if(!allowedWrite(req,res,source))return;
    let payload;
    if(source.token){try{payload=jwt.verify(source.token,secret,{issuer:'mycar',audience:'mycar-web',algorithms:['HS256']});}catch{}}
    try{
      if(payload&&typeof payload==='object'&&typeof payload.sub==='string'&&sessionIdPattern.test(payload.jti||''))await db.execute('UPDATE auth_sessions SET revoked_at=COALESCE(revoked_at,UTC_TIMESTAMP(3)) WHERE id=? AND user_id=?',[payload.jti,payload.sub]);
      clearCookie(res);res.status(204).end();
    }catch(error){next(error);}
  });

  async function authenticate(req,res,next){
    if(!available)return unavailable(res);
    const source=credentials(req);
    if(!source.token)return res.status(401).json({error:'Inicia sesión para continuar.'});
    if(!allowedWrite(req,res,source))return;
    let payload;
    try{payload=jwt.verify(source.token,secret,{issuer:'mycar',audience:'mycar-web',algorithms:['HS256']});}
    catch{return res.status(401).json({error:'Sesión inválida o vencida.'});}
    if(!payload||typeof payload!=='object'||typeof payload.sub!=='string'||!sessionIdPattern.test(payload.jti||''))return res.status(401).json({error:'Sesión inválida o vencida. Inicia sesión nuevamente.'});
    try{
      const [rows]=await db.execute('SELECT id,email,full_name,is_active,password_hash FROM users WHERE id=?',[payload.sub]);
      const row=rows[0];
      if(!row||!row.is_active||!row.password_hash||payload.credential!==stamp(row.password_hash))return res.status(401).json({error:'Sesión inválida o vencida. Inicia sesión nuevamente.'});
      const [sessions]=await db.execute('SELECT id FROM auth_sessions WHERE id=? AND user_id=? AND revoked_at IS NULL AND expires_at>UTC_TIMESTAMP(3)',[payload.jti,row.id]);
      if(!sessions.length)return res.status(401).json({error:'Sesión inválida o vencida. Inicia sesión nuevamente.'});
      const [roleRows]=await db.execute('SELECT role_code FROM user_roles WHERE user_id=?',[row.id]);
      req.user=publicUser({...row,roles:roleRows.map(role=>role.role_code)});
      next();
    }catch(nextError){next(nextError);}
  }
  const requireRole=(...roles)=>(req,res,next)=>roles.some(role=>req.user?.roles.includes(role))?next():res.status(403).json({error:'No tienes permiso para esta acción.'});
  app.get('/api/auth/me',authenticate,(req,res)=>res.json({user:req.user}));
  app.post('/api/auth/password',authenticate,async(req,res,next)=>{
    const {currentPassword,newPassword}=req.body||{};
    if(typeof currentPassword!=='string'||Buffer.byteLength(currentPassword,'utf8')>72||typeof newPassword!=='string'||newPassword.length<12||Buffer.byteLength(newPassword,'utf8')>72)return res.status(400).json({error:'La nueva contraseña debe tener al menos 12 caracteres y no superar 72 bytes.'});
    const now=rateClock();
    for(const [key,value] of changes)if(now-value.start>=900000)changes.delete(key);
    const bucket=changes.get(req.user.id)||{start:now,count:0};
    if(bucket.count>=5||(!changes.has(req.user.id)&&changes.size>=1000))return res.status(429).json({error:'Espera 15 minutos antes de volver a intentar cambiar la contraseña.'});
    bucket.count++;changes.set(req.user.id,bucket);
    let connection,begun=false;
    try{
      connection=await db.getConnection();await connection.beginTransaction();begun=true;
      const [rows]=await connection.execute('SELECT password_hash,is_active FROM users WHERE id=? FOR UPDATE',[req.user.id]);
      if(!rows[0]?.is_active||!await bcrypt.compare(currentPassword,rows[0].password_hash)){await connection.rollback();begun=false;return res.status(401).json({error:'La contraseña actual no es correcta.'});}
      if(await bcrypt.compare(newPassword,rows[0].password_hash)){await connection.rollback();begun=false;return res.status(400).json({error:'Elige una contraseña distinta de la actual.'});}
      const hash=await bcrypt.hash(newPassword,12);
      await connection.execute('UPDATE users SET password_hash=? WHERE id=?',[hash,req.user.id]);
      await connection.execute('UPDATE password_reset_tokens SET used_at=UTC_TIMESTAMP(3) WHERE user_id=? AND used_at IS NULL',[req.user.id]);
      await connection.execute('UPDATE auth_sessions SET revoked_at=COALESCE(revoked_at,UTC_TIMESTAMP(3)) WHERE user_id=? AND revoked_at IS NULL',[req.user.id]);
      await connection.commit();begun=false;
      clearCookie(res);
      res.status(204).end();
    }catch(error){if(begun)await connection.rollback();next(error);}
    finally{connection?.release();}
  });
  app.post('/api/staff/mechanics',authenticate,requireRole('administrador'),async(req,res,next)=>{
    const {email,password,fullName}=req.body||{};
    if(typeof email!=='string'||!emailPattern.test(email)||email.length>254||typeof password!=='string'||password.length<12||Buffer.byteLength(password,'utf8')>72||typeof fullName!=='string'||!fullName.trim()||fullName.trim().length>160)return res.status(400).json({error:'Indica nombre, correo válido y contraseña de 12 a 72 bytes.'});
    const normalized=email.trim().toLowerCase();
    const hash=await bcrypt.hash(password,12);
    const connection=await db.getConnection();let begun=false;
    try{
      await connection.beginTransaction();begun=true;
      const id=randomUUID();
      await connection.execute('INSERT INTO users (id,email,password_hash,full_name) VALUES (?,?,?,?)',[id,normalized,hash,fullName.trim()]);
      await connection.execute('INSERT INTO user_roles (user_id,role_code) VALUES (?,?)',[id,'mecanico']);
      await connection.commit();begun=false;
      res.status(201).json({mechanic:{id,email:normalized,fullName:fullName.trim(),roles:['mecanico']}});
    }catch(error){if(begun)await connection.rollback();if(error.code==='ER_DUP_ENTRY')return res.status(409).json({error:'No se pudo crear esa cuenta.'});next(error);}
    finally{connection.release();}
  });
  return {authenticate,requireRole};
}
