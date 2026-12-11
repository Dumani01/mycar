import {randomUUID} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import bcrypt from 'bcrypt';
import {createDatabase} from './auth.mjs';
import {withDatabaseContext} from './postgres.mjs';

export async function bootstrapAdmin({db,email,password,fullName}){
  if(!db)throw new Error('Configura la conexión a MySQL antes de crear el administrador.');
  const normalized=typeof email==='string'?email.trim().toLowerCase():'';
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)||normalized.length>254||typeof password!=='string'||password.length<12||Buffer.byteLength(password,'utf8')>72||typeof fullName!=='string'||!fullName.trim()||fullName.trim().length>160)throw new Error('Indica correo, nombre y contraseña de 12 a 72 bytes mediante variables de entorno.');
  const connection=await db.getConnection();let begun=false;
  try{
    await withDatabaseContext({scope:'bootstrap_admin',lookupEmail:normalized},()=>connection.beginTransaction());begun=true;
    const [existing]=await connection.execute('SELECT id FROM users WHERE email=? FOR UPDATE',[normalized]);
    if(existing.length)throw new Error('Ya existe una cuenta con ese correo. No se modificó su rol.');
    const id=randomUUID(),hash=await bcrypt.hash(password,12);
    if(db.dialect==='postgres'){
      await connection.commit();begun=false;
      await withDatabaseContext({userId:id,roles:['administrador'],scope:'bootstrap_admin'},()=>connection.beginTransaction());begun=true;
    }
    await connection.execute('INSERT INTO users (id,email,password_hash,full_name) VALUES (?,?,?,?)',[id,normalized,hash,fullName.trim()]);
    await connection.execute('INSERT INTO user_roles (user_id,role_code) VALUES (?,?)',[id,'administrador']);
    await connection.commit();begun=false;
    return {id,email:normalized};
  }catch(error){if(begun)await connection.rollback();throw error;}
  finally{connection.release();}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const db=createDatabase();
  try{
    const result=await bootstrapAdmin({db,email:process.env.MYCAR_ADMIN_EMAIL,password:process.env.MYCAR_ADMIN_PASSWORD,fullName:process.env.MYCAR_ADMIN_NAME});
    console.log(`Administrador creado: ${result.email}`);
  }catch(error){console.error(`No se creó el administrador: ${error.message}`);process.exitCode=1;}
  finally{await db?.end();}
}
