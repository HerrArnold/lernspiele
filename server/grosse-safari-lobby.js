/* Grosse Safari lobby v1; uses existing authenticated Worker helpers. */
const PARTY_ANIMALS=['Stachelschwein','Schuppentier','Python','Afrikanischer Wildhund','Galago','Erdferkel','Büffel','Krokodil','Strauss','Sekretärvogel'];
function partyConfig(b, roster, start=false){
 const a=b.animals, m=b.members;
 if(!Array.isArray(a)||a.length<4||a.length>8||new Set(a).size!==a.length||a.some(x=>!PARTY_ANIMALS.includes(x))) throw Error('Vier bis acht unterschiedliche Gruppentiere wählen.');
 if(!m||typeof m!=='object'||Array.isArray(m))throw Error('Ungültige Gruppenzuteilung.');
 const ids=new Set(roster.map(x=>String(x.id))), members={};
 for(const [id,v] of Object.entries(m)){if(!ids.has(id)||!Number.isInteger(v)||v<0||v>=a.length)throw Error('Ungültiges Tierkonto oder Gruppe.');members[id]=v;}
 if(start&&a.some((_,i)=>!Object.values(members).includes(i)))throw Error('Jede Gruppe braucht mindestens ein Tierkonto.');
 return {animals:a,members};
}
async function grosseSafariRoute(req,env,path,origin){
 if(path!='/safari-party')return null;
 const reply=(data,status=200)=>respond(data,status,origin), db=env.DB;
 const admin=await currentAdmin(req,env);
 const user=admin?null:await currentUser(req,env);
 if(!admin&&(!user||user.role!=='child'))return reply({error:'Bitte mit einem Tierkonto oder als Flamingo anmelden.'},403);
 const active=()=>db.prepare("SELECT * FROM safari_party_games WHERE status IN ('lobby','running') LIMIT 1").first();
 const roster=async()=>(await db.prepare("SELECT id,username FROM users WHERE role='child' ORDER BY username COLLATE NOCASE").all()).results||[];
 async function view(){
  const g=await active();
  const history=(await db.prepare("SELECT id,title,finished_at,state_json FROM safari_party_games WHERE status='finished' ORDER BY finished_at DESC LIMIT 40").all()).results||[];
  const out={admin,animals:PARTY_ANIMALS,history:history.map(x=>({id:x.id,title:x.title,finishedAt:x.finished_at,results:JSON.parse(x.state_json).results||[]}))};
  if(admin)out.roster=await roster();
  if(!g){out.game=null;return out;}
  const c=JSON.parse(g.config_json), s=JSON.parse(g.state_json), own=admin?null:(c.members[String(user.id)]??null);
  out.game={id:g.id,title:g.title,status:g.status,revision:g.revision,animals:c.animals,own,round:s.round||null,team:own===null?null:s.teams?.[own]||null};
  if(admin){const p=(await db.prepare("SELECT user_id,last_seen FROM safari_party_presence WHERE game_id=?").bind(g.id).all()).results||[];out.game.members=c.members;out.game.present=p.filter(x=>x.last_seen>=Math.floor(Date.now()/1000)-25).map(x=>x.user_id);out.game.state=s;}
  return out;
 }
 if(req.method==='GET')return reply(await view());
 if(req.method!=='POST')return reply({error:'Methode nicht erlaubt.'},405);
 let b;try{b=await readBody(req)}catch{return reply({error:'Ungültige Anfrage.'},400);}
 if(!b||typeof b!=='object'||Array.isArray(b))return reply({error:'Ungültige Anfrage.'},400);
 if(b.action==='join'){
  if(admin)return reply({error:'Nur Tierkonten treten bei.'},403);
  const g=await active();if(!g||g.id!==b.id)return reply({error:'Keine passende Partie offen.'},409);
  const c=JSON.parse(g.config_json);
  if(g.status==='running'&&c.members[String(user.id)]===undefined)return reply({error:'Du nimmst an dieser Partie nicht teil.'},403);
  await db.prepare("INSERT INTO safari_party_presence(game_id,user_id,last_seen) VALUES(?,?,?) ON CONFLICT(game_id,user_id) DO UPDATE SET last_seen=excluded.last_seen").bind(g.id,user.id,Math.floor(Date.now()/1000)).run();
  return reply(await view());
 }
 if(!admin)return reply({error:'Nur der Flamingo darf dies ändern.'},403);
 if(b.action==='create'){
  if(await active())return reply({error:'Es gibt bereits eine offene Partie.'},409);
  const title=typeof b.title==='string'?b.title.trim().slice(0,80):'';
  if(!title)return reply({error:'Bitte einen Spielnamen eingeben.'},400);
  const c={animals:PARTY_ANIMALS.slice(0,6),members:{}};
  try{await db.prepare("INSERT INTO safari_party_games(id,title,status,created_at,config_json) VALUES(?,?,'lobby',?,?)").bind(crypto.randomUUID(),title,new Date().toISOString(),JSON.stringify(c)).run();}
  catch(e){if(await active())return reply({error:'Es gibt bereits eine offene Partie.'},409);throw e;}
  return reply(await view());
 }
 const g=await active();
 if(!g||g.id!==b.id||g.revision!==b.revision)return reply({error:'Spielstand geändert. Bitte neu laden.'},409);
 if(b.action==='cancel'){
  const r=await db.prepare("UPDATE safari_party_games SET status='cancelled',revision=revision+1,finished_at=? WHERE id=? AND revision=? AND status IN ('lobby','running')").bind(new Date().toISOString(),g.id,g.revision).run();
  if(!r.meta.changes)return reply({error:'Spielstand geändert.'},409);return reply(await view());
 }
 if(g.status!=='lobby')return reply({error:'Die Gruppenzuteilung ist nach dem Start gesperrt.'},409);
 if(!['save','start'].includes(b.action))return reply({error:'Unbekannte Aktion.'},400);
 let c;try{c=partyConfig(b,await roster(),b.action==='start')}catch(e){return reply({error:e.message},400);}
 let r;
 if(b.action==='save')r=await db.prepare("UPDATE safari_party_games SET config_json=?,revision=revision+1 WHERE id=? AND revision=? AND status='lobby'").bind(JSON.stringify(c),g.id,g.revision).run();
 else{
  const state={round:1,phase:'ready',activeTeam:0,last:false,gateOpen:false,bridgeOpen:false,starNode:'10',teams:c.animals.map((animal,id)=>({id,animal,node:'Start',coins:10,stars:0,items:[]}))};
  r=await db.prepare("UPDATE safari_party_games SET config_json=?,state_json=?,status='running',started_at=?,revision=revision+1 WHERE id=? AND revision=? AND status='lobby'").bind(JSON.stringify(c),JSON.stringify(state),new Date().toISOString(),g.id,g.revision).run();
 }
 if(!r.meta.changes)return reply({error:'Spielstand geändert. Bitte neu laden.'},409);
 return reply(await view());
}
