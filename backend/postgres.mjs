import pg from 'pg';
import {readFileSync} from 'node:fs';

// Preserve the existing repository execute()/transaction contract while PostgreSQL
// handles actual storage. This compiler accepts application SQL, never user SQL.
const utc="(statement_timestamp() AT TIME ZONE 'UTC')";
export function postgresSql(input){
  let sql=input
    .replace(/DATE_(ADD|SUB)\(UTC_TIMESTAMP\(3\),\s*INTERVAL (\d+) (SECOND|MINUTE|HOUR|DAY)\)/gi,(_m,op,n,unit)=>`(${utc} ${op.toUpperCase()==='ADD'?'+':'-'} INTERVAL '${n} ${unit.toLowerCase()}')`)
    .replace(/TIMESTAMPADD\(MINUTE,\s*estimated_minutes,\s*scheduled_at\)/gi,"(scheduled_at + estimated_minutes * INTERVAL '1 minute')")
    .replace(/UTC_TIMESTAMP\(3\)/gi,utc)
    .replace(/GROUP_CONCAT\(r\.role_code\)/g,"string_agg(r.role_code, ',')")
    .replace(/ON DUPLICATE KEY UPDATE user_id=VALUES\(user_id\)/g,'ON CONFLICT (user_id) DO NOTHING')
    .replace(/MATCH\(content\) AGAINST \(\? IN NATURAL LANGUAGE MODE\)/g,"ts_rank_cd(to_tsvector('simple', fold_text(content)), plainto_tsquery('simple', fold_text(?)))")
    .replace(/\bWHERE\b[\s\S]*/i,predicate=>predicate.replace(/\b((?:[a-z]+\.)?(?:make|model|market|trim_name|email|plate|code))=\?/g,(_m,column)=>`fold_text(${column})=fold_text(?)`))
    .replace(/\b([a-z]+\.[a-zA-Z_]+) LIKE \?/g,(_m,column)=>`fold_text(${column}) LIKE fold_text(?)`);
  // Tokenize quoted SQL strings before replacing parameters or case-sensitive aliases.
  const tokens=sql.match(/'(?:''|[^'])*'|"(?:""|[^"])*"|--[^\n]*|\/\*[\s\S]*?\*\/|[^'"\-\/]+|[-\/]/g)||[];
  let parameter=0;
  sql=tokens.map(token=>{
    if(token.startsWith("'")||token.startsWith('"')||token.startsWith('--')||token.startsWith('/*'))return token;
    return token.replace(/\bLIKE\b/gi,'ILIKE').replace(/\b[a-z][a-z0-9_]*[A-Z][A-Za-z0-9_]*\b/g,name=>'"'+name+'"').replace(/\?/g,()=>'$'+(++parameter));
  }).join('');
  // PostgreSQL cannot infer an untyped NULL in a standalone IS NULL predicate.
  sql=sql.replace(/(\$\d+) IS NULL/g,'$1::text IS NULL');
  return {text:sql,parameters:parameter};
}

const nativeTypes={
  getTypeParser(oid,format){
    if(format==='text'&&oid===20)return value=>{const number=Number(value);if(!Number.isSafeInteger(number))throw new Error('Integer outside API safe range');return number;};
    if(format==='text'&&oid===1114)return value=>new Date(value.replace(' ','T')+'Z');
    if(format==='text'&&oid===1082)return value=>value;
    return pg.types.getTypeParser(oid,format);
  },
};
const errorCodes={'23505':'ER_DUP_ENTRY','42P01':'ER_NO_SUCH_TABLE','42703':'ER_BAD_FIELD_ERROR'};
function mappedError(error){if(errorCodes[error.code]){error.postgresCode=error.code;error.code=errorCodes[error.code];}return error;}

export function createPostgresDatabase(env=process.env){
  if(!env.SUPABASE_DB_HOST||!env.SUPABASE_DB_USER||!env.SUPABASE_DB_PASSWORD)return null;
  const schema=env.SUPABASE_DB_SCHEMA||'mycar';
  if(!/^[a-z][a-z0-9_]{0,62}$/.test(schema))throw new Error('Invalid PostgreSQL schema');
  if(!env.SUPABASE_DB_CA_FILE)throw new Error('SUPABASE_DB_CA_FILE is required; TLS verification stays enabled');
  const pool=new pg.Pool({host:env.SUPABASE_DB_HOST,port:Number(env.SUPABASE_DB_PORT||5432),user:env.SUPABASE_DB_USER,password:env.SUPABASE_DB_PASSWORD,database:env.SUPABASE_DB_NAME||'postgres',ssl:{rejectUnauthorized:true,ca:readFileSync(env.SUPABASE_DB_CA_FILE,'utf8')},max:5,connectionTimeoutMillis:15000,idleTimeoutMillis:30000,application_name:'mycar_api',types:nativeTypes});
  pool.on('error',error=>console.error('MyCar PostgreSQL pool:',error.code||'CONNECTION_ERROR'));
  const initialized=new WeakSet();
  async function connection(){
    const client=await pool.connect();let released=false;const locks=new Set();
    try{if(!initialized.has(client)){await client.query(`SET search_path TO "${schema}", pg_catalog; SET TIME ZONE 'UTC'`);initialized.add(client);}}
    catch(error){client.release(true);throw mappedError(error);}
    const execute=async(sql,args=[])=>{
      try{
        if(/^SELECT GET_LOCK\(\?,5\) AS acquired$/.test(sql)){
          const deadline=Date.now()+5000;
          do{const {rows}=await client.query('SELECT pg_try_advisory_lock(hashtextextended($1,0)) AS acquired',args);if(rows[0].acquired){locks.add(args[0]);return [[{acquired:1}],[]];}await new Promise(resolve=>setTimeout(resolve,50));}while(Date.now()<deadline);
          return [[{acquired:0}],[]];
        }
        if(/^SELECT RELEASE_LOCK\(\?\) AS released$/.test(sql)){
          const {rows}=await client.query('SELECT pg_advisory_unlock(hashtextextended($1,0)) AS released',args);locks.delete(args[0]);return [[{released:rows[0].released?1:0}],[]];
        }
        const compiled=postgresSql(sql);if(compiled.parameters!==args.length)throw new Error('SQL parameter count mismatch');
        const result=await client.query(compiled.text,args);
        return [result.command==='SELECT'||result.command==='SHOW'?result.rows:{affectedRows:result.rowCount},result.fields];
      }catch(error){throw mappedError(error);}
    };
    return {execute,query:execute,beginTransaction:()=>client.query('BEGIN'),commit:()=>client.query('COMMIT'),rollback:()=>client.query('ROLLBACK'),release:()=>{if(!released){released=true;client.release(locks.size>0);}}};
  }
  const execute=async(sql,args)=>{const c=await connection();try{return await c.execute(sql,args);}finally{c.release();}};
  return {dialect:'postgres',getConnection:connection,execute,query:execute,end:()=>pool.end()};
}
