import assert from 'node:assert/strict';
import {test} from 'node:test';
import {validateBugReport} from '../backend/bug-reports.mjs';
const base={title:'Fallo al abrir la cita',description:'Al consultar mi cita aparece un error inesperado.',category:'funcional',clientKey:'00000000-0000-4000-8000-000000000001'};
test('reportes admiten texto literal y rechazan estructuras y límites inválidos',()=>{
  const text='<script>alert(1)</script> SQL: DELETE FROM users;';
  assert.equal(validateBugReport({...base,description:text})?.description,text);
  for(const value of [null,[],{...base,description:{}},{...base,description:'x'.repeat(4001)},{...base,title:'x'},{...base,clientKey:'invalid'},{...base,category:'script'},{...base,description:'Texto con control\0 que no se acepta'}])assert.equal(validateBugReport(value),null);
});
