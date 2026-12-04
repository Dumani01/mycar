import {randomUUID,createHmac} from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import mysql from 'mysql2/promise';

export function createDatabase(env=process.env){
  if(!env.DB_HOST||!env.DB_USER||!env.DB_NAME)return null;
  return mysql.createPool({host:env.DB_HOST,port:Number(env.DB_PORT||3306),user:env.DB_USER,password:env.DB_PASSWORD||'',database:env.DB_NAME,serverPublicKey:env.DB_SERVER_PUBLIC_KEY?.replace(/\\n/g,'\n'),timezone:'Z',waitForConnections:true,connectionLimit:5,decimalNumbers:false});
}

const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function publicUser(row){return {id:row.id,email:row.email,fullName:row.full_name,roles:row.roles};}

export function installAuthRoutes(app,{db,secret,tokenExpiry='8h'}={}){
  const available=Boolean(db&&secret&&secret.length>=32);
  const unavailable=(res)=>res.status(503).json({error:'La autenticación aún no está configurada en el servidor.'});
  const cookieName='mycar_session';
  const cookieOptions='Path=/api; HttpOnly; SameSite=Strict';
  const secureCookie=process.env.NODE_ENV==='production'?'; Secure':'';
  const stamp=hash=>createHmac('sha256',secret).update(hash).digest('hex');
  const changes=new Map();
  app.get('/api/auth/status',(_req,res)=>res.json({configured:available}));

  app.post('/api/auth/register',async(req,res)=>{
    if(!available)return unavailable(res);
    const {email,password,fullName}=req.body||{};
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

  app.post('/api/auth/login',async(req,res)=>{
    if(!available)return unavailable(res);
    const {email,password}=req.body||{};
    if(typeof email!=='string'||typeof password!=='string'||email.length>254||Buffer.byteLength(password,'utf8')>72)return res.status(400).json({error:'Credenciales inválidas.'});
    const [rows]=await db.execute(`SELECT u.id,u.email,u.password_hash,u.full_name,u.is_active,GROUP_CONCAT(r.role_code) AS role_codes FROM users u LEFT JOIN user_roles r ON r.user_id=u.id WHERE u.email=? GROUP BY u.id`,[email.trim().toLowerCase()]);
    const row=rows[0];
    if(!row||!row.is_active||!await bcrypt.compare(password,row.password_hash))return res.status(401).json({error:'Credenciales inválidas.'});
    const roles=(row.role_codes||'').split(',').filter(Boolean);
    const user=publicUser({...row,roles});
    const token=jwt.sign({sub:row.id,credential:stamp(row.password_hash)},secret,{expiresIn:tokenExpiry,issuer:'mycar',audience:'mycar-web'});
    res.set('Set-Cookie',`${cookieName}=${token}; Max-Age=28800; ${cookieOptions}${secureCookie}`);
    return res.json({token,user});
  });

  app.post('/api/auth/logout',(_req,res)=>{
    res.set('Set-Cookie',`${cookieName}=; Max-Age=0; ${cookieOptions}${secureCookie}`);
    res.status(204).end();
  });

  async function authenticate(req,res,next){
    if(!available)return unavailable(res);
    const bearer=/^Bearer (\S+)$/.exec(req.get('authorization')||'');
    const cookie=(req.get('cookie')||'').split(';').map(part=>part.trim()).find(part=>part.startsWith(`${cookieName}=`));
    const token=bearer?.[1]||cookie?.slice(cookieName.length+1);
    if(!token)return res.status(401).json({error:'Inicia sesión para continuar.'});
    if(!bearer&&cookie&&!['GET','HEAD','OPTIONS'].includes(req.method)){
      if(req.get('x-mycar-request')!=='same-origin')return res.status(403).json({error:'Solicitud no permitida.'});
    }
    let payload;
    try{payload=jwt.verify(token,secret,{issuer:'mycar',audience:'mycar-web',algorithms:['HS256']});}
    catch{return res.status(401).json({error:'Sesión inválida o vencida.'});}
    try{
      const [rows]=await db.execute('SELECT id,email,full_name,is_active,password_hash FROM users WHERE id=?',[payload.sub]);
      const row=rows[0];
      if(!row||!row.is_active||!row.password_hash||payload.credential!==stamp(row.password_hash))return res.status(401).json({error:'Sesión inválida o vencida. Inicia sesión nuevamente.'});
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
    const now=Date.now();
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
      await connection.commit();begun=false;
      res.set('Set-Cookie',`${cookieName}=; Max-Age=0; ${cookieOptions}${secureCookie}`);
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
