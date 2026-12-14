import test from 'node:test';
import assert from 'node:assert/strict';
import {partyConfig,gsSnapshot,PARTY_ANIMALS} from './worker-validation.snapshot.mjs';
const animals=PARTY_ANIMALS.slice(0,5);
const roster=animals.map((_,i)=>({id:i+1}));
const members=Object.fromEntries(roster.map((u,i)=>[u.id,i]));
const config={animals,members};
const state=()=>({round:1,activeTeam:0,turn:0,phase:'ready',starNode:'10',serial:1,teams:animals.map((animal,id)=>({id,animal,node:'Start',coins:10,stars:0,items:[],openings:0,laps:0,red:0,steps:0,shieldRound:0}))});
test('five groups can start',()=>assert.deepEqual(partyConfig(config,roster,true),config));
for(const [name,b] of [['duplicate animals',{...config,animals:[...animals.slice(0,4),animals[0]]}],['unknown user',{...config,members:{...members,999:0}}],['empty group',{...config,members:{1:0,2:1,3:2,4:3}}],['out of bounds group',{...config,members:{...members,5:5}}]])test(name,()=>assert.throws(()=>partyConfig(b,roster,true)));
test('valid initial state',()=>assert.equal(gsSnapshot(state(),config).teams.length,5));
for(const [name,change] of [
['negative coins',s=>s.teams[0].coins=-1],['fractional coins',s=>s.teams[0].coins=1.5],['invalid star position',s=>s.starNode='Start'],['unknown node',s=>s.teams[0].node='X'],['invalid team',s=>s.activeTeam=5],['negative stars',s=>s.teams[0].stars=-1],['too many items',s=>s.teams[0].items=Array(4).fill({k:0,ready:1})],['unknown item',s=>s.teams[0].items=[{k:10,ready:1}]],['duplicate hit',s=>s.hit=[0,0]],['invalid decision team',s=>s.decision={id:'d1',team:5,options:['A']}],['empty decision',s=>s.decision={id:'d1',team:0,options:[]}],['invalid phase',s=>s.phase='unknown']])test(name,()=>{const s=state();change(s);assert.throws(()=>gsSnapshot(s,config));});
test('public decision and item retained',()=>{const s=state();s.decision={id:'d1',team:0,title:'Weg',options:['A','B']};s.teams[0].items=[{k:9,ready:1}];const n=gsSnapshot(s,config);assert.deepEqual(n.decision,s.decision);assert.deepEqual(n.teams[0].items,s.teams[0].items);});
test('secret fields stripped',()=>{const s=state();s.secret='private';s.teams[0].secret='private';const n=gsSnapshot(s,config);assert.equal(n.secret,undefined);assert.equal(n.teams[0].secret,undefined);});
test('camera clamped',()=>{const s=state();s.camera={x:-10,y:9999,scale:9};assert.deepEqual(gsSnapshot(s,config).camera,{x:0,y:1080,scale:3});});
