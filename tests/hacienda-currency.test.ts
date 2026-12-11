import assert from 'node:assert/strict';
import {test} from 'node:test';
import {convertUsdToCrc} from '../shared/currency.ts';

test('convierte USD a CRC con la tasa de compra y redondea a dos decimales',()=>{
  assert.equal(convertUsdToCrc(100,440.96),44096);
  assert.equal(convertUsdToCrc(2.5,500.125),1250.31);
});

test('rechaza montos y tasas no positivos o no finitos',()=>{
  assert.equal(convertUsdToCrc(0,440.96),null);
  assert.equal(convertUsdToCrc(-1,440.96),null);
  assert.equal(convertUsdToCrc(Number.NaN,440.96),null);
  assert.equal(convertUsdToCrc(10,0),null);
  assert.equal(convertUsdToCrc(10,Number.POSITIVE_INFINITY),null);
});
