import {randomUUID} from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import mysql from 'mysql2/promise';

export function createDatabase(env=process.env){
  if(!env.DB_HOST||!env.DB_USER||!env.DB_NAME)return null;
  return mysql.createPool({host:env.DB_HOST,port:Number(env.DB_PORT||3306),user:env.DB_USER,password:env.DB_PASSWORD||'',database:env.DB_NAME,waitForConnections:true,connectionLimit:5,decimalNumbers:false});
}

const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function publicUser(row){return {id:row.id,email:row.email,fullName:row.full_name,roles:row.roles};}

export function installAuthRoutes(app,{db,secret,tokenExpiry='8h'}={}){
  const available=Boolean(db&&secret&&secret.length>=32);
  const unavailable=(res)=>res.status(503).json({error:'La autenticación aún no está configurada en el servidor.'});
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
    const token=jwt.sign({sub:row.id},secret,{expiresIn:tokenExpiry,issuer:'mycar',audience:'mycar-web'});
    return res.json({token,user});
  });

  async function authenticate(req,res,next){
    if(!available)return unavailable(res);
    const match=/^Bearer (\S+)$/.exec(req.get('authorization')||'');
    if(!match)return res.status(401).json({error:'Inicia sesión para continuar.'});
    let payload;
    try{payload=jwt.verify(match[1],secret,{issuer:'mycar',audience:'mycar-web',algorithms:['HS256']});}
    catch{return res.status(401).json({error:'Sesión inválida o vencida.'});}
    try{
      const [rows]=await db.execute('SELECT id,email,full_name,is_active FROM users WHERE id=?',[payload.sub]);
      const row=rows[0];
      if(!row||!row.is_active)return res.status(401).json({error:'Sesión inválida o vencida.'});
      const [roleRows]=await db.execute('SELECT role_code FROM user_roles WHERE user_id=?',[row.id]);
      req.user=publicUser({...row,roles:roleRows.map(role=>role.role_code)});
      next();
    }catch(nextError){next(nextError);}
  }
  const requireRole=(...roles)=>(req,res,next)=>roles.some(role=>req.user?.roles.includes(role))?next():res.status(403).json({error:'No tienes permiso para esta acción.'});
  app.get('/api/auth/me',authenticate,(req,res)=>res.json({user:req.user}));
  return {authenticate,requireRole};
}
