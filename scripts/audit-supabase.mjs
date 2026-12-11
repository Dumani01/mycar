import pg from 'pg';
import {mkdir,readFile,writeFile,open} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';

assert.equal(process.env.SUPABASE_PROJECT_REF,'qfftntgoawrglvxdwcts');
const label=process.argv[2]||'before';assert.match(label,/^[a-z0-9-]+$/);
const directory=resolve('.migration-private/audit-2026-12-09',label);await mkdir(directory,{recursive:true,mode:0o700});
const q=s=>'"'+s.replaceAll('"','""')+'"',sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const c=new pg.Client({host:process.env.SUPABASE_DB_HOST,port:5432,user:process.env.SUPABASE_DB_USER,password:process.env.SUPABASE_DB_PASSWORD,database:'postgres',ssl:{rejectUnauthorized:true,ca:await readFile('.migration-private/supabase-ca.crt','utf8')},types:{getTypeParser(oid,format){if(oid===1114||oid===1082)return value=>value;return pg.types.getTypeParser(oid,format);}},connectionTimeoutMillis:15000});
const report={project:'MyCar',projectRef:process.env.SUPABASE_PROJECT_REF,date:new Date().toISOString(),readOnly:true,checks:[],findings:[],tables:[]};
const finding=(id,severity,title,details)=>report.findings.push({id,severity,title,details});
try{
  await c.connect();await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY; SET LOCAL statement_timeout='20s'");
  const rows=async(sql,args=[])=>(await c.query(sql,args)).rows;
  report.database=(await rows("SELECT current_setting('server_version') AS version,current_setting('TimeZone') AS timezone,pg_database_size(current_database())::bigint AS bytes"))[0];
  const tables=await rows("SELECT c.relname AS name,c.relrowsecurity AS rls,c.relforcerowsecurity AS force_rls FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='mycar' AND c.relkind='r' ORDER BY c.relname");
  const columns=await rows("SELECT table_name,column_name,data_type,is_nullable,column_default FROM information_schema.columns WHERE table_schema='mycar' ORDER BY table_name,ordinal_position");
  const constraints=await rows("SELECT c.conname,c.contype,c.convalidated,c.conrelid::regclass::text AS table_name,pg_get_constraintdef(c.oid) AS definition FROM pg_constraint c JOIN pg_namespace n ON n.oid=c.connamespace WHERE n.nspname='mycar' ORDER BY c.conrelid,c.conname");
  const policies=await rows("SELECT schemaname,tablename,policyname,roles,cmd,qual,with_check FROM pg_policies WHERE schemaname='mycar' ORDER BY tablename,policyname");
  const indexes=await rows("SELECT ci.relname AS name,t.relname AS table_name,i.indisvalid,i.indisready,pg_get_indexdef(i.indexrelid) AS definition FROM pg_index i JOIN pg_class ci ON ci.oid=i.indexrelid JOIN pg_class t ON t.oid=i.indrelid JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='mycar' ORDER BY t.relname,ci.relname");
  const functions=await rows("SELECT n.nspname,p.proname,p.prosecdef,p.proconfig,has_function_privilege('anon',p.oid,'EXECUTE') AS anon_execute,has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated_execute FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN ('mycar','mycar_security','public') AND p.prosecdef ORDER BY n.nspname,p.proname");
  report.catalog={columns:columns.length,constraints:constraints.length,foreignKeys:constraints.filter(r=>r.contype==='f').length,checks:constraints.filter(r=>r.contype==='c').length,indexes:indexes.length,functions,policies};
  report.role=(await rows("SELECT rolname,rolsuper,rolcreaterole,rolcreatedb,rolreplication,rolbypassrls FROM pg_roles WHERE rolname='mycar_backend'"))[0];
  report.access=(await rows("SELECT has_schema_privilege('anon','mycar','USAGE') AS anon_schema,has_schema_privilege('authenticated','mycar','USAGE') AS authenticated_schema,has_schema_privilege('mycar_backend','mycar','CREATE') AS backend_create,has_table_privilege('mycar_backend','mycar.audit_events','UPDATE') AS audit_update,has_table_privilege('mycar_backend','mycar.audit_events','DELETE') AS audit_delete"))[0];
  report.extensions=await rows('SELECT extname,extversion FROM pg_extension ORDER BY extname');
  report.schemaGrants=await rows("SELECT grantee,privilege_type,count(*)::int AS count FROM information_schema.table_privileges WHERE table_schema='mycar' GROUP BY grantee,privilege_type ORDER BY grantee,privilege_type");
  if(tables.length!==36||columns.length!==310)finding('DB-01','high','Unexpected schema size',{tables:tables.length,columns:columns.length});
  if(tables.some(t=>!t.rls))finding('DB-02','critical','RLS disabled',tables.filter(t=>!t.rls).map(t=>t.name));
  if(Object.entries(report.role).some(([k,v])=>k!=='rolname'&&v))finding('DB-03','critical','Backend role has privileged attributes',report.role);
  if(report.access.anon_schema||report.access.authenticated_schema)finding('DB-04','critical','Private schema is accessible to Data API roles',report.access);
  const broad=policies.filter(p=>p.qual==='true'&&p.with_check==='true'&&p.cmd==='ALL');
  if(broad.length)finding('DB-05','high','Policies do not enforce user ownership',{tables:broad.map(p=>p.tablename),note:'Express filters exist, but unfiltered SQL as backend reads every tenant.'});
  if(report.access.audit_update||report.access.audit_delete)finding('DB-06','medium','Runtime can modify or delete audit history',{update:report.access.audit_update,delete:report.access.audit_delete});
  if(constraints.some(c=>!c.convalidated))finding('DB-07','high','Unvalidated constraints',constraints.filter(c=>!c.convalidated));
  if(indexes.some(i=>!i.indisvalid||!i.indisready))finding('DB-08','high','Invalid index',indexes.filter(i=>!i.indisvalid||!i.indisready));
  if(functions.some(f=>f.anon_execute||f.authenticated_execute))finding('DB-09','high','Data API roles can execute a SECURITY DEFINER helper',functions.filter(f=>f.anon_execute||f.authenticated_execute));
  if(functions.some(f=>f.prosecdef&&!f.proconfig?.some(s=>s.startsWith('search_path='))))finding('DB-10','high','Privileged helper lacks fixed search path',functions.filter(f=>f.prosecdef));
  const fks=await rows("SELECT c.conname,t.relname AS child,r.relname AS parent,array_agg(a.attname::text ORDER BY k.ord) AS child_cols,array_agg(b.attname::text ORDER BY k.ord) AS parent_cols FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_class r ON r.oid=c.confrelid JOIN pg_namespace n ON n.oid=t.relnamespace CROSS JOIN LATERAL unnest(c.conkey,c.confkey) WITH ORDINALITY k(ca,pa,ord) JOIN pg_attribute a ON a.attrelid=t.oid AND a.attnum=k.ca JOIN pg_attribute b ON b.attrelid=r.oid AND b.attnum=k.pa WHERE n.nspname='mycar' AND c.contype='f' GROUP BY c.conname,t.relname,r.relname ORDER BY t.relname,c.conname");
  report.foreignKeyOrphans=[];
  for(const fk of fks){const joinSql=fk.child_cols.map((name,i)=>`a.${q(name)}=b.${q(fk.parent_cols[i])}`).join(' AND '),notNull=fk.child_cols.map(name=>`a.${q(name)} IS NOT NULL`).join(' AND ');const [{count}]=await rows(`SELECT count(*)::int AS count FROM mycar.${q(fk.child)} a WHERE ${notNull} AND NOT EXISTS(SELECT 1 FROM mycar.${q(fk.parent)} b WHERE ${joinSql})`);if(count)report.foreignKeyOrphans.push({constraint:fk.conname,count});}
  if(report.foreignKeyOrphans.length)finding('DB-11','high','Orphaned rows',report.foreignKeyOrphans);
  const integrity={
    marketplaceOwner:"SELECT count(*)::int AS n FROM mycar.marketplace_listings l JOIN mycar.vehicles v ON v.id=l.vehicle_id WHERE l.seller_id<>v.owner_id",
    requestOwner:"SELECT count(*)::int AS n FROM mycar.service_requests r JOIN mycar.vehicles v ON v.id=r.vehicle_id WHERE r.requester_id<>v.owner_id",
    workApproval:"SELECT count(*)::int AS n FROM mycar.work_orders w JOIN mycar.estimates e ON e.id=w.approved_estimate_id WHERE e.status<>'approved'",
    duplicateHistory:"SELECT count(*)::int AS n FROM (SELECT work_order_id FROM mycar.maintenance_records GROUP BY work_order_id HAVING count(*)>1) d",
    closedMissingHistory:"SELECT count(*)::int AS n FROM mycar.work_orders w WHERE w.status='closed' AND NOT EXISTS(SELECT 1 FROM mycar.maintenance_records m WHERE m.work_order_id=w.id)",
    invalidSessionDates:"SELECT count(*)::int AS n FROM mycar.auth_sessions WHERE expires_at<=created_at OR revoked_at<created_at",
    missingRoles:"SELECT count(*)::int AS n FROM mycar.users u WHERE is_active=1 AND NOT EXISTS(SELECT 1 FROM mycar.user_roles r WHERE r.user_id=u.id)",
    nonBcryptRealAccounts:"SELECT count(*)::int AS n FROM mycar.users WHERE email NOT LIKE '%@example.test' AND password_hash !~ '^\\$2[aby]\\$[0-9]{2}\\$'",
    duplicateCanonicalPlates:"SELECT count(*)::int AS n FROM (SELECT owner_id,regexp_replace(upper(plate),'[^A-Z0-9]','','g') FROM mycar.vehicles GROUP BY owner_id,regexp_replace(upper(plate),'[^A-Z0-9]','','g') HAVING count(*)>1) d"
  };
  report.integrity={};for(const [name,sql]of Object.entries(integrity)){report.integrity[name]=(await rows(sql))[0].n;if(report.integrity[name])finding('DATA-'+name,'medium','Data consistency requires review',{check:name,count:report.integrity[name]});}
  report.photoChecks={count:0,mismatch:0,expectedQaMismatch:0,unexpectedMismatch:0};for(const photo of await rows('SELECT p.image_data,p.content_sha256,l.title FROM mycar.marketplace_photos p JOIN mycar.marketplace_listings l ON l.id=p.listing_id')){report.photoChecks.count++;if(sha(photo.image_data)!==photo.content_sha256){report.photoChecks.mismatch++;if(/^QA audit \d+$/.test(photo.title))report.photoChecks.expectedQaMismatch++;else report.photoChecks.unexpectedMismatch++;}}
  if(report.photoChecks.unexpectedMismatch)finding('DB-12','high','Photo checksum mismatch outside known QA fixtures',report.photoChecks);
  report.ragChecks={count:0,mismatch:0};for(const chunk of await rows('SELECT content,content_sha256 FROM mycar.rag_chunks')){report.ragChecks.count++;if(sha(chunk.content)!==chunk.content_sha256)report.ragChecks.mismatch++;}
  if(report.ragChecks.mismatch)finding('DB-13','high','RAG checksum mismatch',report.ragChecks);
  report.foreignKeyIndexCoverage=await rows("SELECT c.conname,t.relname AS table_name FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace WHERE c.contype='f' AND n.nspname='mycar' AND NOT EXISTS(SELECT 1 FROM pg_index i WHERE i.indrelid=t.oid AND i.indisvalid AND i.indisready AND i.indpred IS NULL AND NOT EXISTS (SELECT 1 FROM generate_subscripts(c.conkey,1) k WHERE i.indkey[k-1] IS DISTINCT FROM c.conkey[k]))");
  // Preserve a typed, consistent private snapshot before any audit repairs.
  for(const table of tables){
    const data=await rows(`SELECT * FROM mycar.${q(table.name)}`),digest=createHash('sha256'),file=table.name+'.jsonl',handle=await open(join(directory,file),'wx',0o600);
    try{for(const row of data){const line=JSON.stringify(row,(_k,v)=>v?.type==='Buffer'?{$binary:Buffer.from(v.data).toString('base64')}:v)+'\n';digest.update(line);await handle.write(line);}}
    finally{await handle.close();}
    report.tables.push({...table,rows:data.length,sha256:digest.digest('hex'),file});
  }
  await c.query('COMMIT');
  report.checks.push({name:'foreignKeys',checked:fks.length,orphans:report.foreignKeyOrphans.length},{name:'photoBytes',...report.photoChecks},{name:'ragText',...report.ragChecks});
  await writeFile(join(directory,'audit.json'),JSON.stringify(report,null,2)+'\n',{mode:0o600});
  console.log(JSON.stringify({result:'AUDITED',tables:tables.length,columns:columns.length,foreignKeys:fks.length,rows:report.tables.reduce((n,t)=>n+t.rows,0),findings:report.findings,report:join(directory,'audit.json')}));
}catch(error){await c.query('ROLLBACK').catch(()=>{});console.error(JSON.stringify({result:'FAIL',code:error.code||'AUDIT_ERROR',location:error.stack?.split('\n').find(l=>l.includes('audit-supabase.mjs:'))}));process.exitCode=1;}
finally{await c.end();}
