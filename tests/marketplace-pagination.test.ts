import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {installMarketplaceRoutes} from '../backend/marketplace.mjs';

test('own listings paginate past 100 with stable ties, one photo batch and account isolation',async()=>{
  const rows=Array.from({length:105},(_,i)=>({id:String(i).padStart(3,'0'),seller:'owner',updatedAt:'2026-12-09'})).reverse();
  let photoQueries=0;
  const db={execute:async(sql,args)=>{
    if(sql.includes('FROM marketplace_photos WHERE listing_id IN')){photoQueries++;return [args.flatMap(id=>id==='104'?[{listingId:id,id:'second',position:2},{listingId:id,id:'last',position:6}]:[])];}
    assert.equal(args.length,1);
    const owned=args[0]==='owner'?rows:[];
    if(sql.includes('COUNT(*)'))return [[{total:owned.length}]];
    assert.match(sql,/ORDER BY updated_at DESC,l.id DESC/);
    const [,limit,offset]=sql.match(/LIMIT (\d+) OFFSET (\d+)/);
    return [owned.slice(Number(offset),Number(offset)+Number(limit)).map(({seller,...row})=>row)];
  }};
  const app=express();installMarketplaceRoutes(app,{db,enabled:true,authenticate:(req,res,next)=>{if(!req.get('account'))return res.sendStatus(401);req.user={id:req.get('account'),roles:['propietario']};next();}});
  const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const url=`http://127.0.0.1:${server.address().port}/api/marketplace/mine`;
  const get=(query='',account='owner')=>fetch(url+query,{headers:{account}});
  try{
    const ids=[];let offset=0,pages=0;
    do{const before=photoQueries,response=await get(`?offset=${offset}&limit=24`);assert.equal(response.status,200);const body=await response.json();assert.equal(photoQueries-before,1);assert.equal(body.total,105);assert.ok(body.listings.every(l=>Array.isArray(l.photos)));if(!offset)assert.deepEqual(body.listings[0].photos.map(p=>p.position),[2,6]);ids.push(...body.listings.map(l=>l.id));offset=body.nextOffset;assert.equal(body.hasMore,offset!==null);pages++;}while(offset!==null);
    assert.equal(pages,5);assert.equal(new Set(ids).size,105);assert.deepEqual(ids,rows.map(l=>l.id));
    const before=photoQueries,empty=await (await get('?offset=105')).json();assert.deepEqual(empty.listings,[]);assert.equal(empty.nextOffset,null);assert.equal(photoQueries,before);
    assert.deepEqual((await (await get('','other')).json()).listings,[]);
    for(const query of ['?offset=-1','?offset=1.5','?offset=2147483648','?limit=0','?limit=101','?limit=abc','?offset=0&offset=1','?limit=1&limit=2'])assert.equal((await get(query)).status,400,query);
    assert.equal((await fetch(url)).status,401);
  }finally{await new Promise(r=>server.close(r));}
});
