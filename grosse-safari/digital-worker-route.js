/* Server-side digital minigame state machine. No client-provided scores. */
function createRound(round, bank, count, seconds, now=Date.now()){
 if(!Number.isInteger(count)||count<4||count>8||!Array.isArray(bank)||!bank.length||!Number.isFinite(seconds)||seconds<=0)throw Error('Invalid round');
 return {round,bank,phase:'waiting',remaining:seconds*1000,deadline:null,teams:Array.from({length:count},()=>({index:0,score:0,errors:0,ready:false,lockedUntil:0})),updated:now};
}
function remaining(s,now){return s.phase==='running'?Math.max(0,s.deadline-now):s.remaining}
function control(s,action,now=Date.now()){
 if(action==='start'&&(s.phase==='waiting'||s.phase==='paused')&&s.remaining>0){s.deadline=now+s.remaining;s.phase='running'}
 else if(action==='pause'&&s.phase==='running'){s.remaining=remaining(s,now);s.deadline=null;s.phase=s.remaining?'paused':'finished'}
 else if(action==='finish'){s.remaining=0;s.deadline=null;s.phase='finished'}
 else throw Error('Invalid transition');
 s.updated=now;return s;
}
const norm=v=>String(v).trim().toLocaleLowerCase('de-CH').replace(/ß/g,'ss').replace(/\s+/g,' ');
function submit(s,team,index,answer,now=Date.now()){
 const t=s.teams[team];if(!t||!Number.isInteger(index)||index!==t.index||s.phase!=='running'||remaining(s,now)<=0||now<t.lockedUntil||index>=s.bank.length||typeof answer!=='string'||answer.length>200)throw Error('Answer rejected');
 const q=s.bank[index],a=norm(answer),expected=norm(q.a),correct=a===expected||(s.round===6&&expected==='so'&&a==='sol');
 t.index++;if(correct)t.score++;else{t.errors++;t.lockedUntil=now+2000}return {correct,view:project(s,team,now)};
}
function project(s,team,now=Date.now()){
 const t=s.teams[team];if(!t)throw Error('Unknown team');const left=remaining(s,now),phase=s.phase==='running'&&!left?'finished':s.phase,q=s.bank[t.index];
 return {round:s.round,phase,remaining:left,deadline:s.deadline,index:t.index,score:t.score,ready:t.ready,lockedUntil:t.lockedUntil,question:q&&phase==='running'?Object.fromEntries(['q','visual','opts','clockChoices','line'].filter(k=>q[k]!==undefined).map(k=>[k,k==='line'?{a:q.line.a}:q[k]])):null};
}


async function gsDigitalRoute(req,env,origin){
 const reply=(x,status=200)=>respond(x,status,origin),db=env.DB;
 const admin=await currentAdmin(req,env),user=admin?null:await currentUser(req,env);
 if(!admin&&(!user||user.role!=='child'))return reply({error:'Bitte anmelden.'},403);
 const g=await db.prepare("SELECT * FROM safari_party_games WHERE status='running' LIMIT 1").first();
 if(!g)return reply({game:null});
 const c=JSON.parse(g.config_json),s=JSON.parse(g.state_json),own=admin?null:(c.members[String(user.id)]??null);
 if(!admin&&own===null)return reply({error:'Keine Gruppenzuteilung.'},403);
 if(s.phase!=='minigame'||!gsIsDigital(g,s.round))return reply({game:null});
 if(s.miniPaid&&req.method==='GET')return reply({game:null});
 await db.prepare("CREATE TABLE IF NOT EXISTS safari_digital_rounds (game_id TEXT NOT NULL, round INTEGER NOT NULL, state_json TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(game_id,round))").run();
 const load=()=>db.prepare("SELECT * FROM safari_digital_rounds WHERE game_id=? AND round=?").bind(g.id,s.round).first();
 let row=await load();
 const view=(d)=>({game:g.id,round:s.round,digital:d?(admin?{phase:d.phase==='running'&&remaining(d,Date.now())===0?'finished':d.phase,remaining:remaining(d,Date.now()),deadline:d.deadline,teams:d.teams}:project(d,own)):null});
 if(req.method==='GET')return reply(view(row?JSON.parse(row.state_json):null));
 if(req.method!=='POST')return reply({error:'Methode nicht erlaubt.'},405);
 let b;try{const raw=await req.text();if(raw.length>400000)throw Error();b=JSON.parse(raw)}catch{return reply({error:'Ungültige Anfrage.'},400)}
 if(!b||typeof b!=='object'||b.id!==g.id||b.round!==s.round)return reply({error:'Runde nicht mehr aktiv.'},409);
 if(b.action==='payout'){
  if(!admin)return reply({error:'Nur Flamingo.'},403);
  const settled=s.digitalPayouts?.[String(s.round)]||s.miniResult;
  if(s.miniPaid&&settled)return reply({paid:true,revision:g.revision,state:s,result:settled});
  if(s.digitalPayouts?.[String(s.round)])return reply({error:'Dieses Minispiel wurde bereits abgerechnet.'},409);
  if(s.miniPaid||!row)return reply({error:'Minispiel nicht verfügbar.'},409);
  const d=JSON.parse(row.state_json);
  if(d.phase!=='finished'&&!(d.phase==='running'&&remaining(d,Date.now())===0))return reply({error:'Minispiel läuft noch.'},409);
  const result=gsDigitalResults(d);
  const next={...s,miniPaid:true,miniResult:result,digitalPayouts:{...(s.digitalPayouts||{}),[String(s.round)]:result},teams:s.teams.map((t,i)=>({...t,coins:t.coins+result.gains[i]}))};
  delete next.checkpoint;delete next.decision;next.checkpoint={...next};
  const r=await db.prepare("UPDATE safari_party_games SET state_json=?,revision=revision+1 WHERE id=? AND revision=? AND status='running' AND EXISTS(SELECT 1 FROM safari_digital_rounds WHERE game_id=? AND round=? AND rev=?)").bind(JSON.stringify(next),g.id,g.revision,g.id,s.round,row.rev).run();
  if(!r.meta.changes)return reply({error:'Spielstand geändert. Bitte erneut bestätigen.'},409);
  return reply({paid:true,revision:g.revision+1,state:next,result});
 }
 if(s.miniPaid)return reply({error:'Minispiel bereits abgerechnet.'},409);
 if(b.action==='init'){
 if(!admin)return reply({error:'Nur Flamingo.'},403);
 if(!row){try{if(!Array.isArray(b.bank)||b.bank.length>120||b.bank.some(q=>!q||typeof q.q!=='string'||q.a==null)||!Number.isInteger(b.seconds)||b.seconds<1||b.seconds>600)throw Error('Ungültige Aufgaben');const d=createRound(s.round,b.bank,c.animals.length,b.seconds);await db.prepare("INSERT OR IGNORE INTO safari_digital_rounds(game_id,round,state_json) VALUES(?,?,?)").bind(g.id,s.round,JSON.stringify(d)).run();row=await load()}catch(e){return reply({error:e.message},400)}}
 return reply(view(JSON.parse(row.state_json)));
 }
 if(!row)return reply({error:'Noch nicht vorbereitet.'},409);
 for(let i=0;i<5;i++){const d=JSON.parse(row.state_json);let result;
 try{if(admin){if(!['start','pause','finish'].includes(b.action))throw Error('Ungültige Aktion');control(d,b.action)}else if(b.action==='ready'){d.teams[own].ready=true}else if(b.action==='answer'){result=submit(d,own,b.index,b.answer)}else throw Error('Ungültige Aktion')}catch(e){return reply({error:e.message},409)}
 const r=await db.prepare("UPDATE safari_digital_rounds SET state_json=?,rev=rev+1 WHERE game_id=? AND round=? AND rev=? AND EXISTS(SELECT 1 FROM safari_party_games WHERE id=? AND status='running' AND json_extract(state_json,'$.round')=? AND json_extract(state_json,'$.phase')='minigame' AND COALESCE(json_extract(state_json,'$.miniPaid'),0)=0)").bind(JSON.stringify(d),g.id,s.round,row.rev,g.id,s.round).run();
 if(r.meta.changes)return reply({...view(d),correct:result?.correct});row=await load();if(!row)break;
 }
 return reply({error:'Bitte erneut versuchen.'},409);
}
