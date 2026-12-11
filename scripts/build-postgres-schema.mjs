import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

// Generate a reviewable candidate from the read-only source inventory, never live DDL.
const [source,destination]=process.argv.slice(2);
if(!source||!destination)throw new Error('Usage: node scripts/build-postgres-schema.mjs <snapshot/schema.json> <migration.sql>');
const schema=JSON.parse(await readFile(resolve(source),'utf8'));
const q=s=>'"'+String(s).replaceAll('"','""')+'"';
const literal=s=>"'"+String(s).replaceAll("'","''")+"'";
function expression(s){return s.replace(/_utf8mb4\\'/g,"'").replaceAll("\\'","'").replace(/`([^`]+)`/g,(_m,n)=>q(n)).replace(/json_type\(/ig,'jsonb_typeof(').replace(/'ARRAY'/g,"'array'");}
function type(c){
  if(['char','varchar'].includes(c.DATA_TYPE))return `varchar(${c.CHARACTER_MAXIMUM_LENGTH})`;
  if(c.DATA_TYPE==='datetime')return 'timestamp(3) without time zone';
  if(c.DATA_TYPE==='decimal')return `numeric(${c.NUMERIC_PRECISION},${c.NUMERIC_SCALE})`;
  if(c.DATA_TYPE==='smallint')return 'integer';
  if(c.DATA_TYPE==='int')return 'bigint';
  if(c.DATA_TYPE==='tinyint')return 'smallint';
  if(c.DATA_TYPE==='mediumblob')return 'bytea';
  if(c.DATA_TYPE==='json')return 'jsonb';
  if(['text','date'].includes(c.DATA_TYPE))return c.DATA_TYPE;
  throw new Error(`Unsupported source type ${c.DATA_TYPE}`);
}
function defaultSQL(c){
  if(c.COLUMN_DEFAULT===null)return '';
  if(c.DATA_TYPE==='datetime')return " DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')";
  if(['tinyint','smallint','int','decimal'].includes(c.DATA_TYPE)){
    if(!/^-?\d+(\.\d+)?$/.test(c.COLUMN_DEFAULT))throw new Error('Unsupported numeric default');
    return ' DEFAULT '+c.COLUMN_DEFAULT;
  }
  return ' DEFAULT '+literal(c.COLUMN_DEFAULT);
}
const sql=[`-- MyCar: PostgreSQL baseline generated from MySQL 001–012.
-- Private schema: Express remains responsible for authorization. No Data API grants.
-- Historical DATETIME values retain their literal representation; no six-hour shift.
-- Case/accent-insensitive MySQL comparisons require separate application validation.
CREATE SCHEMA mycar;
REVOKE ALL ON SCHEMA mycar FROM PUBLIC;
SET search_path TO mycar, pg_catalog;
CREATE FUNCTION mycar.touch_updated_at() RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog AS $$ BEGIN NEW.updated_at = CURRENT_TIMESTAMP AT TIME ZONE 'UTC'; RETURN NEW; END $$;
REVOKE ALL ON FUNCTION mycar.touch_updated_at() FROM PUBLIC;`];
for(const {name} of schema.tables){
  const columns=schema.columns.filter(c=>c.TABLE_NAME===name);
  const defs=columns.map(c=>q(c.COLUMN_NAME)+' '+type(c)+(c.GENERATION_EXPRESSION?' GENERATED ALWAYS AS ('+expression(c.GENERATION_EXPRESSION)+') STORED':defaultSQL(c))+(c.IS_NULLABLE==='NO'?' NOT NULL':''));
  const primary=schema.keys.filter(k=>k.TABLE_NAME===name&&k.CONSTRAINT_NAME==='PRIMARY');
  defs.push('PRIMARY KEY ('+primary.map(k=>q(k.COLUMN_NAME)).join(',')+')');
  for(const c of schema.checks.filter(c=>c.TABLE_NAME===name))defs.push('CONSTRAINT '+q(c.CONSTRAINT_NAME)+' CHECK ('+expression(c.CHECK_CLAUSE)+')');
  for(const c of columns.filter(c=>/unsigned/.test(c.COLUMN_TYPE))){
    const max={tinyint:'255',smallint:'65535',int:'4294967295'}[c.DATA_TYPE];
    defs.push(`CHECK (${q(c.COLUMN_NAME)} BETWEEN 0 AND ${max})`);
  }
  for(const c of columns.filter(c=>c.COLUMN_TYPE==='tinyint(1)'))defs.push(`CHECK (${q(c.COLUMN_NAME)} IN (0,1))`);
  sql.push(`CREATE TABLE mycar.${q(name)} (\n  ${defs.join(',\n  ')}\n);`);
  if(columns.some(c=>/on update/i.test(c.EXTRA)))sql.push(`CREATE TRIGGER touch_updated_at BEFORE UPDATE ON mycar.${q(name)} FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION mycar.touch_updated_at();`);
  sql.push(`ALTER TABLE mycar.${q(name)} ENABLE ROW LEVEL SECURITY;`);
}
for(const {name} of schema.tables){
  const keys=schema.keys.filter(k=>k.TABLE_NAME===name&&k.REFERENCED_TABLE_NAME);
  for(const constraint of new Set(keys.map(k=>k.CONSTRAINT_NAME))){
    const entries=keys.filter(k=>k.CONSTRAINT_NAME===constraint);
    sql.push(`ALTER TABLE mycar.${q(name)} ADD CONSTRAINT ${q(constraint)} FOREIGN KEY (${entries.map(k=>q(k.COLUMN_NAME)).join(',')}) REFERENCES mycar.${q(entries[0].REFERENCED_TABLE_NAME)} (${entries.map(k=>q(k.REFERENCED_COLUMN_NAME)).join(',')}) DEFERRABLE INITIALLY IMMEDIATE;`);
  }
  const indexes=schema.indexes.filter(i=>i.TABLE_NAME===name&&i.INDEX_NAME!=='PRIMARY');
  for(const index of new Set(indexes.map(i=>i.INDEX_NAME))){
    const entries=indexes.filter(i=>i.INDEX_NAME===index);
    if(entries.some(i=>i.SUB_PART||i.EXPRESSION))throw new Error('Unsupported partial/expression source index');
    const identifier=q((name+'_'+index).slice(0,63));
    if(entries[0].INDEX_TYPE==='FULLTEXT')sql.push(`CREATE INDEX ${identifier} ON mycar.${q(name)} USING GIN (to_tsvector('simple', ${entries.map(i=>q(i.COLUMN_NAME)).join(" || ' ' || ")}));`);
    else sql.push(`CREATE ${Number(entries[0].NON_UNIQUE)===0?'UNIQUE ':''}INDEX ${identifier} ON mycar.${q(name)} (${entries.map(i=>q(i.COLUMN_NAME)).join(',')});`);
  }
}
sql.push('REVOKE ALL ON ALL TABLES IN SCHEMA mycar FROM PUBLIC;','RESET search_path;');
await writeFile(resolve(destination),sql.join('\n\n')+'\n');
console.log(JSON.stringify({result:'PASS',tables:schema.tables.length,columns:schema.columns.length,foreignKeys:new Set(schema.keys.filter(k=>k.REFERENCED_TABLE_NAME).map(k=>k.TABLE_NAME+'.'+k.CONSTRAINT_NAME)).size,checks:schema.checks.length,destination}));
