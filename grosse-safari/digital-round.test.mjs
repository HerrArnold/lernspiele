import {createRound,control,submit,project} from './digital-round.mjs';
import assert from 'node:assert/strict';
for(const n of [4,6,8]){
 const s=createRound(6,[{q:'Note?',a:'so'},{q:'2+2',a:'4'}],n,90,0);
 assert.equal(project(s,0,0).question,null);control(s,'start',1000);
 assert.equal(project(s,0,1000).question.a,undefined);
 assert.equal(submit(s,0,0,'sol',2000).correct,true);
 assert.throws(()=>submit(s,0,0,'sol',2001));
 assert.equal(submit(s,1,0,'wrong',2000).correct,false);
 assert.throws(()=>submit(s,1,1,'4',3000));
 control(s,'pause',5000);assert.equal(project(s,0,9000).remaining,86000);
 control(s,'start',10000);assert.equal(project(s,0,11000).score,1);
 assert.throws(()=>submit(s,0,1,'4',96000));
 assert.equal(project(JSON.parse(JSON.stringify(s)),0,96000).phase,'finished');
}
console.log('Digital round tests passed');
