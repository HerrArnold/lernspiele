import test from 'node:test';
import assert from 'node:assert/strict';
const base='https://lernsafari-api-test-v34.ergohd02.workers.dev';
async function call(path,body){const r=await fetch(base+path,{method:body?'POST':'GET',headers:{Origin:'https://lernsafari-klasse3b-test.pages.dev',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)});return {status:r.status,body:await r.json()};}
test('isolated worker health',async()=>{const r=await call('/health');assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(r.body.ok,true);});
for(const path of ['/safari-party','/safari-party-sync'])test('unauthenticated GET '+path,async()=>assert.match((await call(path)).body.error,/anmelden/i));
for(const [path,action] of [['/safari-party','create'],['/safari-party','start'],['/safari-party','join'],['/safari-party-sync','publish'],['/safari-party-sync','request']])test('unauthenticated '+action,async()=>{const r=await call(path,{action,id:'regression-invalid',title:'Unauthenticated regression'});assert.equal(r.status,403);assert.match(r.body.error,/anmelden/i)});

for(const action of [null,'init','start','pause','finish','ready','answer','payout'])test('digital endpoint rejects unauthenticated '+(action||'GET'),async()=>{const r=await call('/safari-party-digital',action?{action,id:'regression-invalid',round:2}:undefined);assert.equal(r.status,403);assert.match(r.body.error,/anmelden/i)});
