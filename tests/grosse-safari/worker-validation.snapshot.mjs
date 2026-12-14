// Snapshot of deployed test-worker validation, 2026-12-13. Refresh on worker changes.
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

export {partyConfig,gsSnapshot,PARTY_ANIMALS};
