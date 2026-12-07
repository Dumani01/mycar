import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createDatabase} from '../../backend/auth.mjs';

// Solo SELECT: no aplica migraciones ni modifica datos o permisos.
const files=['001_initial.sql','002_appointment_holds.sql','003_estimate_details.sql','004_vehicle_variant.sql','005_crm.sql','006_bug_reports.sql','007_appointment_changes.sql','008_auth_sessions.sql'];
const expanded=process.env.MYCAR_SUPPLEMENTS_ENABLED==='true';
if(expanded)files.push('009_supplements.sql');
const privacy=process.env.MYCAR_PRIVACY_ENABLED==='true';
if(privacy){assert.ok(expanded,'010 requiere 009.');files.push('010_privacy_requests.sql');}
const rag=process.env.MYCAR_RAG_ENABLED==='true';
if(rag){assert.ok(privacy,'011 requiere 010.');files.push('011_rag_sources.sql');}
const marketplace=process.env.MYCAR_MARKETPLACE_ENABLED==='true';
if(marketplace){assert.ok(rag,'012 requiere 011.');files.push('012_marketplace.sql');}
const migrations=await Promise.all(files.map(async file=>({file,sql:await readFile(new URL(`../migrations/${file}`,import.meta.url),'utf8')})));
const initial=migrations.map(migration=>migration.sql).join('\n');
const expectedTables=[...initial.matchAll(/CREATE TABLE (\w+)\s*\(/g)].map(match=>match[1]).sort();
const expectedChecks=migrations.flatMap(({sql})=>[...sql.matchAll(/CONSTRAINT (\w+) CHECK/g)].map(match=>match[1])).sort();
const expectedRelations=[];
for(const table of initial.matchAll(/CREATE TABLE (\w+)\s*\(([\s\S]*?)\) ENGINE=InnoDB;/g)){
  for(const relation of table[2].matchAll(/FOREIGN KEY \((\w+)\) REFERENCES (\w+)\((\w+)\)/g))expectedRelations.push(`${table[1]}.${relation[1]}->${relation[2]}.${relation[3]}`);
}
assert.equal(expectedTables.length,marketplace?36:rag?34:expanded?31:29,'Revisar expectativas: cambió el contrato de migraciones.');
assert.equal(expectedRelations.length,marketplace?62:rag?58:expanded?53:46,'Revisar relaciones esperadas.');
const db=createDatabase();
if(!db)throw new Error('Configura la conexión local antes de verificar el esquema.');
try{
  const [[{schema}]]=await db.query('SELECT DATABASE() AS `schema`');
  const [tables]=await db.execute("SELECT TABLE_NAME AS name,ENGINE AS engine FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE'",[schema]);
  assert.deepEqual(tables.map(table=>table.name).sort(),expectedTables,'Tablas diferentes de las migraciones 001–008.');
  assert.ok(tables.every(table=>table.engine==='InnoDB'),'Las tablas deben usar InnoDB.');
  const [relations]=await db.execute('SELECT TABLE_NAME AS t,COLUMN_NAME AS c,REFERENCED_TABLE_NAME AS rt,REFERENCED_COLUMN_NAME AS rc,REFERENCED_TABLE_SCHEMA AS rs FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL',[schema]);
  assert.ok(relations.every(relation=>relation.rs===schema),'Relación hacia otra base.');
  assert.deepEqual(relations.map(r=>`${r.t}.${r.c}->${r.rt}.${r.rc}`).sort(),expectedRelations.sort(),'Relaciones distintas del contrato SQL.');
  const [checks]=await db.execute("SELECT CONSTRAINT_NAME AS name,ENFORCED AS enforced FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=? AND CONSTRAINT_TYPE='CHECK'",[schema]);
  assert.deepEqual(checks.map(check=>check.name).sort(),expectedChecks,'Restricciones CHECK distintas.');
  assert.ok(checks.every(check=>check.enforced==='YES'),'Hay restricciones CHECK desactivadas.');
  const [columns]=await db.execute('SELECT TABLE_NAME AS t,COLUMN_NAME AS c,COLUMN_TYPE AS type,IS_NULLABLE AS nullable FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=?',[schema]);
  assert.equal(columns.length,marketplace?310:rag?280:privacy?243:expanded?240:215,'Revisar campos del contrato de migraciones.');
  if(rag){
    const [fulltext]=await db.execute("SELECT INDEX_TYPE AS type,COLUMN_NAME AS name FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=? AND TABLE_NAME='rag_chunks' AND INDEX_NAME='ft_rag_content'",[schema]);
    assert.deepEqual(fulltext,[{type:'FULLTEXT',name:'content'}],'Falta índice FULLTEXT de fragmentos.');
  }
  for(const [name,type,nullable] of [
    ['appointments.expires_at','datetime(3)','YES'],
    ['service_catalog.category','varchar(20)','NO'],
    ['estimate_lines.category','varchar(20)','NO'],
    ['estimates.owner_note','text','YES'],
    ['vehicles.market','varchar(80)','YES'],
    ['vehicles.trim_name','varchar(120)','YES'],
  ]){
    const column=columns.find(column=>`${column.t}.${column.c}`===name);
    assert.ok(column,`Falta ${name}.`);
    assert.equal(column.type,type,`Tipo incorrecto de ${name}.`);
    assert.equal(column.nullable,nullable,`Nulabilidad incorrecta de ${name}.`);
  }
  const [indexes]=await db.execute("SELECT COLUMN_NAME AS c FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=? AND TABLE_NAME='appointments' AND INDEX_NAME='idx_appointments_active_window' ORDER BY SEQ_IN_INDEX",[schema]);
  assert.deepEqual(indexes.map(index=>index.c),['status','scheduled_at','expires_at'],'Falta índice de reservas activas.');
  const [pendingIndex]=await db.execute("SELECT NON_UNIQUE AS nonUnique,COLUMN_NAME AS name FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=? AND TABLE_NAME='appointment_changes' AND INDEX_NAME='uq_appointment_change_pending'",[schema]);
  assert.deepEqual(pendingIndex,[{nonUnique:0,name:'pending_request_id'}],'Falta unicidad de petición pendiente.');
  const [sessionIndex]=await db.execute("SELECT COLUMN_NAME AS name FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=? AND TABLE_NAME='auth_sessions' AND INDEX_NAME='idx_auth_session_user' ORDER BY SEQ_IN_INDEX",[schema]);
  assert.deepEqual(sessionIndex.map(index=>index.name),['user_id','revoked_at','expires_at'],'Falta índice de sesiones revocables.');
  const [roles]=await db.query('SELECT code FROM roles ORDER BY code');
  assert.deepEqual(roles.map(role=>role.code),['administrador','mecanico','propietario']);
  const [currencies]=await db.query('SELECT code FROM currencies ORDER BY code');
  assert.deepEqual(currencies.map(currency=>currency.code),['CRC','USD']);
  console.log(JSON.stringify({result:'PASS',verifiedAt:new Date().toISOString(),tables:tables.length,columns:columns.length,foreignKeys:relations.length,enforcedChecks:checks.length,incrementalColumns:6,activeWindowIndex:true,pendingChangeUnique:true,sessionIndex:true,readOnly:true,migrations:migrations.map(({file,sql})=>({file,sha256:createHash('sha256').update(sql).digest('hex')}))},null,2));
}finally{await db.end();}
