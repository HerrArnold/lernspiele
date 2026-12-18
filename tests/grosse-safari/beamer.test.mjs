import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const bridge=readFileSync(new URL('../../grosse-safari/world-sync.js',import.meta.url),'utf8');
const loader=readFileSync(new URL('../../grosse-safari/world.html',import.meta.url),'utf8');
const lobby=readFileSync(new URL('../../grosse-safari-lobby.js',import.meta.url),'utf8');
const projection=bridge.slice(bridge.indexOf('function publicSnapshot('),bridge.indexOf('let revision='));
const project=vm.runInNewContext(projection+';publicSnapshot');
const sample={round:2,phase:'ready',decision:{options:['private']},checkpoint:{private:true},request:{private:true},teams:[{id:0,animal:'Python',node:'2',coins:12,stars:1,items:[{k:1,ready:99,private:'secret'}],username:'private'}],scene:{kind:'mini',title:'Quiz',description:'Question',answer:'private'},camera:{x:1,y:2,scale:1,private:true}};
test('public projection excludes private fields recursively',()=>{const p=JSON.parse(JSON.stringify(project(sample)));assert.deepEqual(p.teams,[{id:0,animal:'Python',node:'2',coins:12,stars:1,items:[{k:1,ready:0}]}]);assert.deepEqual(p.scene,{kind:'mini',title:'Quiz',description:'Question'});assert.equal(p.decision,undefined);assert.equal(p.checkpoint,undefined);assert.equal(p.request,undefined);assert.equal(p.camera.private,undefined);});
test('public projection retains round, stars and camera',()=>{const p=project(sample);assert.equal(p.round,2);assert.equal(p.teams[0].stars,1);assert.equal(p.camera.scale,1);});
test('test environment is propagated by lobby',()=>assert.match(lobby,/testBackend\?'&env=test'/));
test('loader removes inherited admin session in test beamer',()=>{assert.match(loader,/sessionStorage\.removeItem\('lernsafari-admin-token-v2'\)/);assert.match(loader,/safari-party-beamer-session/);});
test('bridge prevents beamer writes',()=>assert.match(bridge,/if\(!host&&payload\)throw Error/));
test('bridge retries after a beamer polling error',()=>{assert.match(bridge,/function fail\(e\)\{if\(!host\)\{[^}]+return;\}/);assert.match(bridge,/setInterval\(tick,host\?1200:2000\)/);});
test('fullscreen control uses browser fullscreen API',()=>{assert.match(bridge,/document\.exitFullscreen\(\)/);assert.match(bridge,/document\.documentElement\.requestFullscreen\(\)/);});
const base='https://lernsafari-api-test-v34.ergohd02.workers.dev';
async function request(path,method='GET',body){const r=await fetch(base+path,{method,headers:{Origin:'https://lernsafari-klasse3b-test.pages.dev',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)});return {status:r.status,body:await r.json()};}
test('server denies unauthenticated beamer grant',async()=>{const r=await request('/safari-party-beamer-session','POST',{id:'regression-invalid'});assert.equal(r.status,403);assert.match(r.body.error,/Flamingo/);});
test('server denies public state without a grant',async()=>{const r=await request('/safari-party-beamer?id=regression-invalid');assert.equal(r.status,403);assert.match(r.body.error,/Beamer-Berechtigung/);});
test('server rejects writes to beamer endpoint',async()=>{const r=await request('/safari-party-beamer','POST',{id:'regression-invalid'});assert.equal(r.status,405);assert.match(r.body.error,/schreibgeschützt/);});

test('public items retain artwork ID but hide activation state and private metadata',()=>{const item=project(sample).teams[0].items[0];assert.equal(item.k,1);assert.equal(item.ready,0);assert.equal(item.private,undefined);});
