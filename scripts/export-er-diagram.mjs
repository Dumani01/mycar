import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import pg from 'pg';

assert.equal(process.env.SUPABASE_PROJECT_REF,'qfftntgoawrglvxdwcts','Set the MyCar Supabase project before exporting.');
const output=resolve('docs/diagrams/MyCar-ER.drawio');
const client=new pg.Client({host:process.env.SUPABASE_DB_HOST,port:Number(process.env.SUPABASE_DB_PORT||5432),user:process.env.SUPABASE_DB_USER,password:process.env.SUPABASE_DB_PASSWORD,database:process.env.SUPABASE_DB_NAME||'postgres',ssl:{rejectUnauthorized:true,ca:await readFile(process.env.SUPABASE_DB_CA_FILE||'.migration-private/supabase-ca.crt','utf8')},connectionTimeoutMillis:15000});
const escapeXml=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const domains={
  'Cuentas':['users','roles','user_roles','auth_sessions','password_reset_tokens','policy_versions','consents','privacy_requests','notifications'],
  'Vehículos y agenda':['vehicles','mileage_readings','service_requests','appointments','appointment_changes'],
  'Taller y presupuestos':['currencies','service_catalog','service_prices','estimates','estimate_lines','work_orders','work_order_checks','work_order_supplements','supplement_lines','maintenance_records'],
  'Marketplace':['marketplace_listings','marketplace_photos'],
  'CRM, IA y RAG':['crm_contacts','crm_activities','ai_executions','rag_documents','rag_chunks','rag_retrievals'],
  'Sistema':['audit_events','bug_reports','integration_logs','workflow_executions'],
};
const colors=['#E3AF35','#C2820A','#E3AF35','#C2820A','#E3AF35','#C2820A'];
const esc=escapeXml;
try{
  await client.connect();
  const {rows:tables}=await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema='mycar' AND table_type='BASE TABLE' ORDER BY table_name");
  const {rows:columns}=await client.query("SELECT c.table_name,c.column_name,format_type(a.atttypid,a.atttypmod) AS type,c.is_nullable FROM information_schema.columns c JOIN pg_namespace n ON n.nspname=c.table_schema JOIN pg_class r ON r.relnamespace=n.oid AND r.relname=c.table_name JOIN pg_attribute a ON a.attrelid=r.oid AND a.attname=c.column_name WHERE c.table_schema='mycar' AND a.attnum>0 AND NOT a.attisdropped ORDER BY c.table_name,c.ordinal_position");
  const {rows:keys}=await client.query("SELECT t.relname AS table_name,con.conname AS name,con.contype AS kind,att.attname AS column_name,rt.relname AS ref_table,ra.attname AS ref_column,k.ord FROM pg_constraint con JOIN pg_class t ON t.oid=con.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace JOIN LATERAL unnest(con.conkey) WITH ORDINALITY k(attnum,ord) ON true JOIN pg_attribute att ON att.attrelid=t.oid AND att.attnum=k.attnum LEFT JOIN pg_class rt ON rt.oid=con.confrelid LEFT JOIN LATERAL unnest(con.confkey) WITH ORDINALITY rk(attnum,ord) ON rk.ord=k.ord LEFT JOIN pg_attribute ra ON ra.attrelid=rt.oid AND ra.attnum=rk.attnum WHERE n.nspname='mycar' AND con.contype IN ('p','f') ORDER BY t.relname,con.conname,k.ord");
  assert.equal(tables.length,36,'Unexpected MyCar table count.');
  const domainByTable=new Map();for(const [domain,names]of Object.entries(domains))for(const name of names)domainByTable.set(name,domain);
  assert.equal(domainByTable.size,tables.length,'Update the ER domains after a schema change.');
  const columnsByTable=new Map(tables.map(({table_name})=>[table_name,[]]));
  const primary=new Map(),foreign=new Map();
  for(const key of keys){if(key.kind==='p'){if(!primary.has(key.table_name))primary.set(key.table_name,new Set());primary.get(key.table_name).add(key.column_name);}else{if(!foreign.has(key.table_name))foreign.set(key.table_name,new Set());foreign.get(key.table_name).add(key.column_name);}}
  for(const col of columns)columnsByTable.get(col.table_name).push(col);
  const fkGroups=new Map();for(const key of keys.filter(k=>k.kind==='f')){const id=`${key.table_name}.${key.name}`;if(!fkGroups.has(id))fkGroups.set(id,{name:key.name,child:key.table_name,parent:key.ref_table,cols:[]});fkGroups.get(id).cols.push({child:key.column_name,parent:key.ref_column});}
  const ordered=Object.entries(domains).map(([domain,names],index)=>({domain,names,tables:names.filter(n=>columnsByTable.has(n)),color:colors[index]}));
  const locations=new Map();let detailPageHeight=900;
  for(const group of ordered){let y=120;for(const name of group.tables){const height=42+columnsByTable.get(name).length*23+10;locations.set(name,{x:60+ordered.indexOf(group)*430,y,height});y+=height+42;}detailPageHeight=Math.max(detailPageHeight,y+60);}
  const graphStart='<mxCell id="0"/><mxCell id="1" parent="0"/>';
  const addBox=(id,name,html,x,y,w,h,fill='#111114',stroke='#38383F',font='#FAFAFA')=>`<mxCell id="${esc(id)}" value="${esc(html)}" style="rounded=1;whiteSpace=wrap;html=1;align=left;verticalAlign=top;spacing=0;fillColor=${fill};strokeColor=${stroke};fontColor=${font};fontFamily=Helvetica;fontSize=12;shadow=0;" vertex="1" parent="1"><mxGeometry x="${x}" y="${y}" width="${w}" height="${h}" as="geometry"/></mxCell>`;
  const addEdge=(i,fk)=>{const col=fk.cols.map(c=>c.child).join(', ');return `<mxCell id="edge-${i}" value="${esc(col)}" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=#C2820A;strokeWidth=1.2;fontColor=#C9C9D0;fontSize=10;startArrow=ERone;startFill=0;endArrow=ERmany;endFill=0;" edge="1" parent="1" source="detail-${esc(fk.parent)}" target="detail-${esc(fk.child)}"><mxGeometry relative="1" as="geometry"/></mxCell>`;};
  let overview='',overviewPanels='',detail='',overviewEdges='',detailEdges='';
  const overviewLoc=new Map();
  ordered.forEach((group,d)=>{
    const x=60+d*430,y=80,w=360,h=70+group.tables.length*58;
    overviewPanels+=`<mxCell id="domain-${d}" value="${esc(group.domain)}" style="swimlane;html=1;startSize=38;rounded=1;fillColor=#101013;swimlaneFillColor=#101013;strokeColor=#3A3A40;fontColor=${group.color};fontStyle=1;fontSize=17;" vertex="1" parent="1"><mxGeometry x="${x}" y="${y}" width="${w}" height="${h}" as="geometry"/></mxCell>`;
    group.tables.forEach((name,i)=>{const yy=y+50+i*58;overviewLoc.set(name,{x:x+18,y:yy});overview+=addBox(`overview-${name}`,name,`<div style="padding:9px 12px;font-weight:600;color:${group.color}">${esc(name)}</div>`,x+18,yy,w-36,42,'#17171B','#45454D');});
  });
  let edgeIndex=0;for(const fk of fkGroups.values())if(overviewLoc.has(fk.parent)&&overviewLoc.has(fk.child)){
    overviewEdges+=`<mxCell id="ov-edge-${edgeIndex++}" value="" style="edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=#8D6718;strokeWidth=1.1;endArrow=ERmany;endFill=0;startArrow=ERone;startFill=0;" edge="1" parent="1" source="overview-${esc(fk.parent)}" target="overview-${esc(fk.child)}"><mxGeometry relative="1" as="geometry"/></mxCell>`;
  }
  for(const group of ordered)for(const name of group.tables){
    const pos=locations.get(name),cols=columnsByTable.get(name),height=pos.height;
    const rows=cols.map(c=>{const tags=[];if(primary.get(name)?.has(c.column_name))tags.push('PK');if(foreign.get(name)?.has(c.column_name))tags.push('FK');const tag=tags.length?`<span style="color:${group.color};font-weight:700;width:34px;display:inline-block">${tags.join('/')}</span>`:'<span style="width:34px;display:inline-block">&nbsp;</span>';const nullLabel=c.is_nullable==='YES'?'NULL':'NOT NULL';return `<div style="height:22px;line-height:22px;border-bottom:1px solid #26262C;padding:0 10px;color:#E4E4E7;font-size:11px">${tag}<span style="display:inline-block;width:155px">${esc(c.column_name)}</span><span style="color:#A1A1AA">${esc(c.type)} · ${nullLabel}</span></div>`;}).join('');
    detail+=addBox(`detail-${name}`,name,`<div style="background:#101013;border-bottom:1px solid ${group.color};padding:10px 10px 9px;color:${group.color};font-weight:700;font-size:14px">${esc(name)}<span style="color:#888890;font-weight:400;font-size:10px"> · ${esc(group.domain)}</span></div>${rows}`,pos.x,pos.y,390,height,'#111114','#44444B');
  }
  edgeIndex=0;for(const fk of fkGroups.values())detailEdges+=addEdge(edgeIndex++,fk);
  const page=(id,name,width,height,cells)=>`<diagram id="${id}" name="${esc(name)}"><mxGraphModel dx="${width}" dy="${height}" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${width}" pageHeight="${height}" math="0" shadow="0"><root>${cells}</root></mxGraphModel></diagram>`;
  const xml=`<mxfile host="app.diagrams.net" modified="${new Date().toISOString()}" agent="MyCar schema exporter" version="24.7.17" type="device">${page('mycar-overview','Vista general',2800,1100,graphStart+overviewPanels+overviewEdges+overview)}${page('mycar-detail','Entidades y relaciones',2800,detailPageHeight,graphStart+detailEdges+detail)}</mxfile>`;
  await mkdir(dirname(output),{recursive:true});await writeFile(output,xml,{encoding:'utf8'});
  console.log(JSON.stringify({result:'PASS',file:output,tables:tables.length,columns:columns.length,foreignKeys:fkGroups.size,pages:2}));
}finally{await client.end();}
