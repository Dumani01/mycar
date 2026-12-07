import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import sharp from 'sharp';
import {validateListing,normalizeListingPhoto} from '../backend/marketplace.mjs';
const input=()=>({vehicleId:randomUUID(),clientKey:randomUUID(),title:'Vehículo de prueba QA',description:'Anuncio sintético de QA, no está a la venta.',price:'1250000.50',currency:'CRC',location:'San José',contactKind:'email',contactValue:'qa@example.test',includeMileage:false});
test('anuncios validan precio decimal, moneda, contacto explícito y texto literal',()=>{
  const body=input();body.description='<script>window.marketAttack=true</script> Texto de prueba.';assert.equal(validateListing(body).description,body.description);
  for(const patch of [{price:'0'},{price:'1e8'},{price:'12.345'},{price:100},{currency:'EUR'},{contactValue:'javascript:alert(1)'},{includeMileage:'true'}])assert.throws(()=>validateListing({...input(),...patch}));
});
test('fotos se decodifican, limitan y reescriben sin EXIF ni contenido activo',async()=>{
  const source=await sharp({create:{width:2000,height:1500,channels:3,background:'#e3af35'}}).jpeg().withExif({IFD0:{Artist:'QA privado'}}).toBuffer();
  const photo=await normalizeListingPhoto(source),metadata=await sharp(photo.data).metadata();assert.equal(metadata.format,'webp');assert.equal(metadata.width,1600);assert.equal(metadata.height,1200);assert.equal(metadata.exif,undefined);assert.equal(photo.checksum.length,64);
  for(const value of [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),Buffer.from('not a photo at all'),Buffer.alloc(6*1024*1024)])await assert.rejects(()=>normalizeListingPhoto(value));
});
