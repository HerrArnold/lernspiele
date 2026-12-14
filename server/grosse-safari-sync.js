/* Grosse Safari network sync. Existing Worker session checks are used; only the Flamingo may publish a game state. */
const GS_NODES=new Set(['Start','1','2','3','4','5','6','7','8','9','10','11','B1','B2','B3','B4']);
const GS_STARS=new Set(['2','4','6','8','10','11']);
function gsInt(v,min,max){return Number.isSafeInteger(v)&&v>=min&&v<=max}
function gsSnapshot(v,c){
 if(!v||typeof v!=='object'||!gsInt(v.round,1,12)||!gsInt(v.activeTeam,0,c.animals.length-1)||!gsInt(v.turn,0,c.animals.length)||!['ready','moving','minigame','finale','ended'].includes(v.phase)||!GS_STARS.has(v.starNode)||!Array.isArray(v.teams)||v.teams.length!==c.animals.length||!gsInt(v.serial,1,200))throw Error('Ungültiger Spielstand.');
 const teams=v.teams.map((t,i)=>{
  if(!t||t.id!==i||t.animal!==c.animals[i]||!GS_NODES.has(t.node)||!gsInt(t.coins,0,5000)||!gsInt(t.stars,0,40)||!Array.isArray(t.items)||t.items.length>3||t.items.some(x=>!x||!gsInt(x.k,0,9)||!gsInt(x.ready,0,201)))throw Error('Ungültige Gruppendaten.');
  let o={id:i,animal:t.animal,node:t.node,coins:t.coins,stars:t.stars,items:t.items.map(x=>({k:x.k,ready:x.ready}))};for(const k of ['openings','laps','red','steps','shieldRound']){if(!gsInt(t[k],0,2000))throw Error('Ungültige Statistik.');o[k]=t[k]}return o;
 });
 const hit=Array.isArray(v.hit)?v.hit:[];if(hit.length>8||new Set(hit).size!==hit.length||hit.some(i=>!gsInt(i,0,teams.length-1)))throw Error('Ungültige Angriffsstatistik.');
 const s={round:v.round,activeTeam:v.activeTeam,turn:v.turn,phase:v.phase,starNode:v.starNode,serial:v.serial,teams,hit,last:v.last===true,gateOpen:v.gateOpen===true,bridgeOpen:v.bridgeOpen===true,bought:v.bought===true,shop:v.shop===true,used:v.used===true,double:v.double===true,remaining:gsInt(v.remaining,0,20)?v.remaining:0,discount:v.discount===5?5:0,mod:v.mod===2?2:0,duels:gsInt(v.duels,0,2)?v.duels:0,duelRound:gsInt(v.duelRound,0,12)?v.duelRound:0,miniPaid:v.miniPaid===true};
 if(v.banner&&typeof v.banner==='string')s.banner=v.banner.slice(0,180);
 if(v.scene&&['event','duel','shop','mini'].includes(v.scene.kind))s.scene={kind:v.scene.kind,title:String(v.scene.title||'').slice(0,160),description:String(v.scene.description||'').slice(0,600)};
 if(v.motion&&[v.motion.x,v.motion.y].every(Number.isFinite))s.motion={x:Math.max(0,Math.min(1920,v.motion.x)),y:Math.max(0,Math.min(1080,v.motion.y))};
 if(v.camera&&[v.camera.x,v.camera.y,v.camera.scale].every(Number.isFinite))s.camera={x:Math.max(0,Math.min(1920,v.camera.x)),y:Math.max(0,Math.min(1080,v.camera.y)),scale:Math.max(.1,Math.min(3,v.camera.scale))};
 if(v.decision){let d=v.decision;if(typeof d.id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(d.id)||!gsInt(d.team,0,teams.length-1)||!Array.isArray(d.options)||!d.options.length||d.options.length>20||d.options.some(x=>typeof x!=='string'||x.length>150))throw Error('Ungültige Entscheidung.');s.decision={id:d.id,team:d.team,title:String(d.title||'').slice(0,150),options:d.options.slice()}}
 return s;
}
async function grosseSafariSyncRoute(req,env,path,origin){
 if(path!='/safari-party-sync')return null;
 const reply=(x,status=200)=>respond(x,status,origin),db=env.DB;
 const admin=await currentAdmin(req,env),user=admin?null:await currentUser(req,env);
 if(!admin&&(!user||user.role!=='child'))return reply({error:'Bitte anmelden.'},403);
 const wanted=new URL(req.url).searchParams.get('id');
 const g=wanted&&req.method==='GET'?await db.prepare("SELECT * FROM safari_party_games WHERE id=? AND status IN ('running','finished')").bind(wanted).first():await db.prepare("SELECT * FROM safari_party_games WHERE status='running' LIMIT 1").first();
 if(!g)return reply({game:null});
 const c=JSON.parse(g.config_json),s=JSON.parse(g.state_json),own=admin?null:(c.members[String(user.id)]??null);
 if(!admin&&own===null)return reply({game:null,excluded:true});
 const publicState=()=>{const {checkpoint,...rest}=s;return rest};
 async function view(){
  const out={id:g.id,title:g.title,status:g.status,revision:g.revision,animals:c.animals,own,state:admin?s:publicState()};
  if(!admin){const pub=out.state;out.state={round:pub.round,phase:pub.phase,activeTeam:pub.activeTeam,starNode:pub.starNode,gateOpen:pub.gateOpen,bridgeOpen:pub.bridgeOpen,last:pub.last,remaining:pub.remaining,banner:pub.banner,scene:pub.scene,team:pub.teams?.[own]||null,decision:pub.decision?.team===own?pub.decision:null};}
  if(admin){out.counts=c.animals.map((_,i)=>Object.values(c.members).filter(x=>x===i).length);if(s.decision){out.request=await db.prepare("SELECT option_index FROM safari_party_requests WHERE game_id=? AND decision_id=? AND team_id=?").bind(g.id,s.decision.id,s.decision.team).first();}}
  else if(s.decision?.team===own)out.request=await db.prepare("SELECT option_index FROM safari_party_requests WHERE game_id=? AND decision_id=? AND team_id=?").bind(g.id,s.decision.id,own).first();
  return {game:out};
 }
 if(req.method==='GET')return reply(await view());
 if(req.method!=='POST')return reply({error:'Methode nicht erlaubt.'},405);
 let b;try{b=await readBody(req)}catch{return reply({error:'Ungültige Anfrage.'},400)}
 if(!b||b.id!==g.id)return reply({error:'Partie nicht mehr aktiv.'},409);
 if(b.action==='request'){
  if(admin)return reply({error:'Nur Gruppenkonten.'},403);
  let d=s.decision;
  if(!d||d.team!==own||d.id!==b.decision||!gsInt(b.option,0,d.options.length-1))return reply({error:'Diese Entscheidung ist nicht mehr verfügbar.'},409);
  await db.prepare("INSERT INTO safari_party_requests(game_id,decision_id,team_id,option_index) VALUES(?,?,?,?) ON CONFLICT(game_id,decision_id,team_id) DO NOTHING").bind(g.id,d.id,own,b.option).run();
  return reply(await view());
 }
 if(!admin||b.action!=='publish')return reply({error:'Nur der Flamingo darf Spielstände verändern.'},403);
 if(b.revision!==g.revision)return reply({error:'Andere Spielleitung oder veralteter Spielstand. Bitte erneut öffnen.'},409);
 let next;try{next=gsSnapshot(b.state,c)}catch(e){return reply({error:e.message},400)}
 const stable=b.stable===true&&['ready','minigame','ended'].includes(next.phase)&&!next.decision;
 if(b.stable&&!stable)return reply({error:'Dieser Zwischenstand ist kein sicherer Speicherpunkt.'},400);
 const old=s.checkpoint||null;
 next.checkpoint=stable?{...next}:old;
 if(next.phase==='ended'&&!stable)return reply({error:'Finale muss bestätigt gespeichert werden.'},400);
 const result=next.phase==='ended';
 if(result){let sorted=[...next.teams].sort((a,b)=>b.stars-a.stars||b.coins-a.coins);next.results=sorted.map((t,i)=>({rank:i&&t.stars===sorted[i-1].stars&&t.coins===sorted[i-1].coins?sorted.findIndex(x=>x.stars===t.stars&&x.coins===t.coins)+1:i+1,animal:t.animal,stars:t.stars,coins:t.coins}));}
 const r=await db.prepare("UPDATE safari_party_games SET state_json=?, revision=revision+1,status=?,finished_at=? WHERE id=? AND revision=? AND status='running'").bind(JSON.stringify(next),result?'finished':'running',result?new Date().toISOString():null,g.id,g.revision).run();
 if(!r.meta.changes)return reply({error:'Spielstand geändert. Bitte erneut öffnen.'},409);
 return reply({revision:g.revision+1,finished:result});
}
