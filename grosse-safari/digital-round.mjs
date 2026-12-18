/* Server-side digital minigame state machine. No client-provided scores. */
export function createRound(round, bank, count, seconds, now=Date.now()){
 if(!Number.isInteger(count)||count<4||count>8||!Array.isArray(bank)||!bank.length||!Number.isFinite(seconds)||seconds<=0)throw Error('Invalid round');
 return {round,bank,phase:'waiting',remaining:seconds*1000,deadline:null,teams:Array.from({length:count},()=>({index:0,score:0,errors:0,ready:false,lockedUntil:0})),updated:now};
}
export function remaining(s,now){return s.phase==='running'?Math.max(0,s.deadline-now):s.remaining}
export function control(s,action,now=Date.now()){
 if(action==='start'&&(s.phase==='waiting'||s.phase==='paused')&&s.remaining>0){s.deadline=now+s.remaining;s.phase='running'}
 else if(action==='pause'&&s.phase==='running'){s.remaining=remaining(s,now);s.deadline=null;s.phase=s.remaining?'paused':'finished'}
 else if(action==='finish'){s.remaining=0;s.deadline=null;s.phase='finished'}
 else throw Error('Invalid transition');
 s.updated=now;return s;
}
const norm=v=>String(v).trim().toLocaleLowerCase('de-CH').replace(/ß/g,'ss').replace(/\s+/g,' ');
export function submit(s,team,index,answer,now=Date.now()){
 const t=s.teams[team];if(!t||!Number.isInteger(index)||index!==t.index||s.phase!=='running'||remaining(s,now)<=0||now<t.lockedUntil||index>=s.bank.length||typeof answer!=='string'||answer.length>200)throw Error('Answer rejected');
 const q=s.bank[index],a=norm(answer),expected=norm(q.a),correct=a===expected||(s.round===6&&expected==='so'&&a==='sol');
 t.index++;if(correct)t.score++;else{t.errors++;t.lockedUntil=now+2000}return {correct,view:project(s,team,now)};
}
export function project(s,team,now=Date.now()){
 const t=s.teams[team];if(!t)throw Error('Unknown team');const left=remaining(s,now),phase=s.phase==='running'&&!left?'finished':s.phase,q=s.bank[t.index];
 return {round:s.round,phase,remaining:left,deadline:s.deadline,index:t.index,score:t.score,ready:t.ready,lockedUntil:t.lockedUntil,question:q&&phase==='running'?Object.fromEntries(['q','visual','opts','clockChoices','line'].filter(k=>q[k]!==undefined).map(k=>[k,k==='line'?{a:q.line.a}:q[k]])):null};
}
