import assert from 'node:assert/strict';
import {test} from 'node:test';
import {proposeSupplement,decideSupplement,completeSupplement,assertSupplementsResolved,SUPPLEMENT_VALIDITY_MS} from '../backend/supplement-policy.mjs';

const admin={id:'admin',roles:['administrador']},owner={id:'owner',roles:['propietario']},mechanic={id:'mechanic',roles:['mecanico']};
const order={id:'order',ownerId:'owner',mechanicId:'mechanic',currency:'CRC',status:'in_progress'};
const now=Date.parse('2026-12-06T18:00:00Z');
const lines=[{serviceId:'part',description:'Filtro adicional',category:'repuesto',quantity:2,unitPrice:'100.00'},{serviceId:'labor',description:'Mano de obra',category:'mano_obra',quantity:1,unitPrice:'50.00'}];
const proposal=()=>proposeSupplement({actor:admin,order,currency:'CRC',reason:'Defecto encontrado durante inspección',catalogLines:lines,now});
const denied=(action,status)=>assert.throws(action,error=>error.status===status);

test('el adicional conserva moneda e instantánea, calcula IVA y no modifica el acuerdo original',()=>{
  const before=structuredClone({order,lines});const result=proposal();
  assert.equal(result.total,'282.50');assert.equal(result.subtotal,'250.00');assert.equal(result.vat,'32.50');
  assert.equal(Date.parse(result.validUntil)-now,SUPPLEMENT_VALIDITY_MS);
  result.lines[0].description='Otra descripción';
  assert.deepEqual({order,lines},before);
  denied(()=>proposeSupplement({actor:admin,order,currency:'USD',reason:'Cambio moneda',catalogLines:lines,now}),400);
});
test('no permite ejecutar adicionales sin aprobación ni decidir por otro propietario',()=>{
  const sent=proposal();
  denied(()=>decideSupplement({actor:{id:'other',roles:['propietario']},order,supplement:sent,decision:'approved',now}),403);
  denied(()=>decideSupplement({actor:admin,order,supplement:sent,decision:'approved',now}),403);
  denied(()=>completeSupplement({actor:mechanic,order,supplement:sent,notes:'Trabajo documentado',now}),409);
  const approved=decideSupplement({actor:owner,order,supplement:sent,decision:'approved',now});
  denied(()=>completeSupplement({actor:{id:'other',roles:['mecanico']},order,supplement:approved,notes:'Trabajo documentado',now}),403);
  denied(()=>completeSupplement({actor:mechanic,order:{...order,status:'assigned'},supplement:approved,notes:'Trabajo documentado',now}),409);
  const done=completeSupplement({actor:mechanic,order,supplement:approved,notes:'Pieza instalada y verificada',now});
  assert.equal(done.status,'completed');assert.equal(sent.status,'sent');assert.equal(approved.status,'approved');
  assert.equal(completeSupplement({actor:mechanic,order,supplement:done,notes:'',now}).alreadyCompleted,true);
});
test('vencimiento, rechazo trazable, decisión idempotente y bloqueo de cierre',()=>{
  const sent=proposal(),expired=now+SUPPLEMENT_VALIDITY_MS;
  denied(()=>decideSupplement({actor:owner,order,supplement:sent,decision:'approved',now:expired}),409);
  const rejected=decideSupplement({actor:owner,order,supplement:sent,decision:'rejected',note:'Propongo otro repuesto',now:expired});
  assert.equal(rejected.ownerNote,'Propongo otro repuesto');
  assert.equal(decideSupplement({actor:owner,order,supplement:rejected,decision:'rejected',now:expired}).alreadyDecided,true);
  denied(()=>decideSupplement({actor:owner,order,supplement:rejected,decision:'approved',now}),409);
  for(const status of ['sent','approved','unknown'])denied(()=>assertSupplementsResolved([{status}]),409);
  assertSupplementsResolved([rejected,{status:'completed'}]);assertSupplementsResolved([]);
});
test('rechaza partidas no válidas y propuestas en órdenes terminadas',()=>{
  for(const patch of [{quantity:0},{quantity:1.5},{quantity:100},{unitPrice:'-1.00'},{unitPrice:'1.001'},{unitPrice:'1e3'},{category:'script'}])denied(()=>proposeSupplement({actor:admin,order,currency:'CRC',reason:'Defecto encontrado',catalogLines:[{...lines[0],...patch}],now}),400);
  denied(()=>proposeSupplement({actor:mechanic,order,currency:'CRC',reason:'Defecto encontrado',catalogLines:lines,now}),403);
  denied(()=>proposeSupplement({actor:admin,order:{...order,status:'closed'},currency:'CRC',reason:'Defecto encontrado',catalogLines:lines,now}),409);
  denied(()=>proposeSupplement({actor:admin,order,currency:'CRC',reason:'Defecto encontrado',catalogLines:[lines[0],lines[0]],now}),400);
});
