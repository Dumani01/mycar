import assert from 'node:assert/strict';
import {test} from 'node:test';
import {validatePrivacyRequest} from '../backend/privacy.mjs';
test('solicitudes de privacidad son texto limitado, con tipo y clave de reintento válidos',()=>{
  const input={kind:'rectification',clientKey:'12345678-1234-4123-8123-123456789abc',note:'Corrige mi nombre <script>alert(1)</script>'};
  assert.equal(validatePrivacyRequest(input)?.note,input.note);
  for(const next of [null,[],{...input,kind:'sql'},{...input,note:{script:true}},{...input,note:'corto'},{...input,note:'a'.repeat(2001)},{...input,note:'texto con control\u0000'},{...input,clientKey:'incorrect'}])assert.equal(validatePrivacyRequest(next),null);
});
