/* Network bridge for the original offline world, host-authoritative. */
(()=>{
'use strict';
// Prevent browser selection and native image dragging inside the game map.
const panStyle=document.createElement('style');
panStyle.textContent='.viewer-wrap,.viewer-wrap *{-webkit-user-select:none;user-select:none;-webkit-user-drag:none}.viewer-wrap{touch-action:none;cursor:grab}.viewer-wrap:active{cursor:grabbing}.viewer-wrap img{ -webkit-user-drag:none }';
document.head.append(panStyle);
document.addEventListener('dragstart',e=>{if(e.target.closest?.('.viewer-wrap'))e.preventDefault()},true);
document.addEventListener('selectstart',e=>{if(e.target.closest?.('.viewer-wrap'))e.preventDefault()},true);
document.addEventListener('pointerdown',e=>{if(e.target.closest?.('.viewer-wrap')&&!e.target.closest('input,textarea,select,button,a')){const selection=window.getSelection();if(selection&&!selection.isCollapsed)selection.removeAllRanges()}},true);
const params=new URLSearchParams(location.search),mode=params.get('mode'),id=params.get('id'),host=mode==='host';
const test=params.get('env')==='test',scoped=test&&!host;
const apiURL='https://lernsafari-api'+(test?'-test-v34':'')+'.ergohd02.workers.dev'+(scoped?'/safari-party-beamer':'/safari-party-sync');
const token=sessionStorage.getItem(scoped?'gs-beamer:'+id:'lernsafari-admin-token-v2');
const badge=document.createElement('div');badge.style.cssText='position:fixed;bottom:4px;left:5px;z-index:300;background:#342916;color:#fff5d7;padding:7px 12px;border-radius:8px;font:600 12px system-ui;max-width:45vw';badge.textContent='Verbindung …';document.body.append(badge);
const blocker=document.createElement('div');blocker.style.cssText='position:fixed;inset:0;z-index:9999;background:#16291de8;color:white;display:grid;place-items:center;text-align:center;font:18px system-ui;padding:35px';const notice=document.createElement('div');blocker.append(notice);document.body.append(blocker);
function block(message,reload=true){blocker.style.display='grid';notice.replaceChildren();const p=document.createElement('p');p.textContent=message;notice.append(p);if(reload){const b=document.createElement('button');b.textContent='Spielstand neu laden';b.onclick=()=>location.reload();notice.append(b)}}
block('Spielstand wird geladen …',false);
const remote=document.createElement('div');remote.style.cssText='position:fixed;left:10px;bottom:10px;z-index:250;max-width:min(420px,85vw);background:#fff1ca;color:#432b11;border:2px solid #be9550;border-radius:12px;padding:10px;font:14px system-ui;box-shadow:0 5px 18px #0004';remote.hidden=true;document.body.append(remote);
const copy=x=>JSON.parse(JSON.stringify(x));
// Explicit projection: no decisions, requests, checkpoints, account IDs or item inventories.
function publicSnapshot(s){
 const out={};
 for(const k of ['round','turn','activeTeam','phase','starNode','serial','last','gateOpen','bridgeOpen','remaining','banner','miniPaid'])if(s[k]!==undefined)out[k]=s[k];
 out.teams=s.teams.map(t=>({id:t.id,animal:t.animal,node:t.node,coins:t.coins,stars:t.stars,items:(t.items||[]).map(x=>({k:typeof x==='number'?x:x.k,ready:0}))}));
 for(const k of ['camera','motion'])if(s[k])out[k]={x:s[k].x,y:s[k].y,...(k==='camera'?{scale:s[k].scale}:{})};
 if(s.scene){out.scene={kind:s.scene.kind,title:s.scene.title,description:s.scene.description};if(s.scene.kind==='duel'&&Array.isArray(s.scene.participants))out.scene.participants=s.scene.participants.filter(n=>typeof n==='string'&&s.teams.some(t=>t.animal===n)).slice(0,2);}
 return out;
}
let revision=-1,decision=null,applyRequest=null,requestShown='',lastSent='',lastSave='',stopped=false,working=false,config=null,checkpoint=null;
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('grosse-safari:'+id):null;
async function api(payload){
 if(!host&&payload)throw Error('Beamer ist schreibgeschützt.');
 const headers={...(scoped?{Authorization:'Bearer '+token}:{'X-Safari-Admin':token}),Accept:'application/json'};if(payload)headers['Content-Type']='application/json';
 const r=await fetch(apiURL+(payload?'':'?id='+encodeURIComponent(id)),{method:payload?'POST':'GET',headers,body:payload?JSON.stringify(payload):undefined,cache:'no-store'});const x=await r.json();if(!r.ok)throw Error(x.error||'Serverfehler');return x;
}
function fail(e){if(!host){badge.textContent='Beamer · Verbindung unterbrochen – neuer Versuch …';return;}stopped=true;remote.hidden=true;block('Verbindung unterbrochen: '+e.message+' . Es wird nicht weitergespielt. Beim Neuladen wird der letzte bestätigte Speicherpunkt verwendet.');}
const publicPanel=document.createElement('section');publicPanel.style.cssText='position:fixed;left:50%;bottom:6%;transform:translateX(-50%);z-index:250;width:min(620px,85vw);background:#fff4d5ee;color:#4a321b;border:3px solid #b88c48;border-radius:18px;padding:20px;text-align:center;box-shadow:0 8px 30px #0005;font:600 20px system-ui;pointer-events:none';publicPanel.hidden=true;document.body.append(publicPanel);
function publicScene(){
 if(!$('eventScene').hidden)return {kind:'event',title:$('eventTitle').textContent,description:$('eventDescription').textContent};
 if(!$('duelScene').hidden)return {kind:'duel',title:$('duelTitle').textContent,description:$('duelRules').textContent,participants:[$('duelA').textContent,$('duelB').textContent]};
 if(!$('shopScene').hidden)return {kind:'shop',title:$('shopTitle').textContent,description:'Die Gruppe entscheidet, ob sie einen Gegenstand kauft.'};
 if(game.phase==='minigame'&&!mini?.paid)return {kind:'mini',title:minigames[game.round-1],description:miniDefs[game.round-1].rules};
 return null;
}
// Public scenes are reconstructed from local, trusted artwork, never remote HTML.
const displayStyle=document.createElement('style');displayStyle.textContent=`
.turnbanner.flash{background:#302819f5;color:#fff7dd;border:2px solid #e9c574;border-radius:16px;padding:12px 24px;box-shadow:0 4px 16px #0008;text-shadow:none;display:grid;gap:6px;text-align:center;max-width:85vw}
.turnbanner strong,.turnbanner small{display:block;color:#fff7dd;text-shadow:none;line-height:1.2}
.field.starspot{outline:4px solid #fff3a0;box-shadow:0 0 12px 6px #ffdd42,0 0 28px 12px #ffc40080!important;z-index:8}
.field.starspot::after{font-size:42px!important;right:-20px!important;top:-35px!important;color:#ffdf45!important;text-shadow:0 2px 2px #533000,0 0 9px #fff!important;filter:drop-shadow(0 0 6px #ffcf24)}
body.gs-beamer .gamebar .gamebuttons{visibility:hidden}body.gs-beamer .roundhud{gap:9px}body.gs-beamer #starInfo{opacity:1}
#gs-public-scene{position:fixed;inset:0;z-index:280;background:#172819a8;display:grid;place-items:center;padding:24px;pointer-events:none}
#gs-public-scene[hidden]{display:none!important}
#gs-public-scene .gs-screen-card{width:min(1050px,94vw);max-height:91vh;overflow:hidden;box-sizing:border-box;background:linear-gradient(135deg,#235537,#102f23);color:#fff5cc;border:3px solid #e7c84e;border-radius:28px;padding:clamp(16px,3vw,36px);text-align:center;box-shadow:0 12px 50px #0008}
#gs-public-scene .gs-screen-card[data-tone="purple"]{background:linear-gradient(135deg,#563c73,#2e244b)}
#gs-public-scene .gs-screen-card[data-tone="bad"]{background:linear-gradient(135deg,#743b37,#3f2226)}
#gs-public-scene .gs-screen-card[data-tone="shop"]{background:linear-gradient(135deg,#765020,#392a1c);background-size:cover;background-position:center}
#gs-public-scene .gs-screen-merchants{display:flex;justify-content:center;gap:24px}#gs-public-scene .gs-screen-merchants img{height:min(20vh,160px);max-width:40%;margin:0}#gs-public-scene .gs-screen-merchants>div{flex:1;min-width:0}#gs-public-scene .gs-screen-merchants>div img{max-width:100%;margin:0 auto}
#gs-public-scene .gs-screen-good[data-unavailable="true"]{opacity:.65}#gs-public-scene .gs-screen-good .gs-screen-art{margin:0 auto}
#gs-public-scene h2{font-size:clamp(26px,4vw,56px);margin:12px 0;color:inherit}#gs-public-scene p{font-size:clamp(17px,2.1vw,29px);margin:8px 0;line-height:1.25}#gs-public-scene .gs-screen-art{display:block;height:min(30vh,280px);max-width:85%;object-fit:contain;margin:12px auto}
#gs-public-scene .gs-screen-goods{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:18px}#gs-public-scene .gs-screen-good{background:#fff6dc;color:#4e341b;border-radius:14px;padding:10px;display:grid;gap:7px;align-content:start}
#gs-public-scene .gs-screen-good img{height:min(13vh,100px);width:100%;object-fit:contain}#gs-public-scene .gs-screen-good strong{font-size:clamp(14px,1.65vw,23px)}#gs-public-scene .gs-screen-good small{font-size:clamp(11px,1.15vw,16px);line-height:1.2}
`;document.head.append(displayStyle);
const screen=document.createElement('div');screen.id='gs-public-scene';screen.hidden=true;document.body.append(screen);
let screenKey='';
function renderPublicScene(scene){
 const key=JSON.stringify([scene,activeTeam,state.gateOpen,state.bridgeOpen,actor().coins]);if(key===screenKey)return;screenKey=key;screen.replaceChildren();screen.hidden=!scene;if(!scene)return;
 const card=document.createElement('section');card.className='gs-screen-card';screen.append(card);
 const add=(tag,value,parent=card)=>{const e=document.createElement(tag);e.textContent=value;parent.append(e);return e};
 const art=(src,parent=card)=>{if(!src)return;const img=document.createElement('img');img.src=src;img.alt='';img.className='gs-screen-art';parent.append(img)};
 const ev=Object.entries(eventCatalogue).flatMap(([field,list])=>list.map(e=>({field,e}))).find(x=>x.e.name===scene.title);
 card.dataset.tone=scene.kind==='shop'?'shop':ev?.e.tone||ev?.field||'green';
 add('strong',scene.kind==='shop'?'SHOP':scene.kind==='event'?(ev?.field==='green'?'GLÜCKSFELD':'SAFARI-EREIGNIS'):scene.kind==='duel'?'SAFARI-DUELL':'GROSSE SAFARI');
 if(scene.kind!=='duel')add('p',name(actor()));
 if(ev)art(eventArt(ev.e));else if(scene.kind==='duel'){const pair=document.createElement('div');pair.className='gs-screen-merchants';card.append(pair);for(const n of scene.participants||[name(actor())]){const animal=animalCatalog.find(a=>a.name===n);if(!animal)continue;const tile=document.createElement('div');pair.append(tile);art(animal.src,tile);add('strong',n,tile);}}
 if(scene.kind==='shop'){const magic=scene.title.includes('Rafiki');const bg=asset(magic?'Grosse_Safari_Zauberladen.png':'Grosse_Safari_Krimskrams_Basar.png');if(bg)card.style.backgroundImage='linear-gradient(#342815b3,#342815e6),url("'+bg+'")';const merchants=document.createElement('div');merchants.className='gs-screen-merchants';card.append(merchants);art(merchantArt[magic?'Rafiki':'Timon'],merchants);if(!magic)art(merchantArt.Pumbaa,merchants);}
 add('h2',scene.title);add('p',scene.description);
 if(scene.kind==='shop'){
 add('p','Gruppenkasse: '+actor().coins+' Münzen · Ein Kauf pro Zug');
 const stock=(scene.title.includes('Rafiki')?[0,1,2,3]:[4,5,6,7]).filter(k=>k!==3||!state.gateOpen||!state.bridgeOpen);
 const goods=document.createElement('div');goods.className='gs-screen-goods';card.append(goods);
 for(const k of stock){const tile=document.createElement('div');tile.className='gs-screen-good';goods.append(tile);tile.dataset.unavailable=String(actor().coins<items[k][1]);art(itemArt[k],tile);add('strong',items[k][0],tile);add('strong','🪙 '+items[k][1],tile);add('small',itemDescriptions[k],tile);if(actor().coins<items[k][1])add('small','Zu wenig Münzen',tile);}
 }
}

// Same-browser projector: explicit public windows only; never transmit the teacher's mini body.
const gsProjectIds=['eventScene','duelScene','shopScene','decision'];
const gsItemFX=itemFX;itemFX=function(k,t){gsItemFX(k,t);if(host&&channel)channel.postMessage({id,fx:{k,team:t?.id}})};
for(const which of ['gate','bridge']){const original=which==='gate'?animateGate:animateBridge;const wrapped=function(open){if(host&&channel)channel.postMessage({id,opening:{which,open:!!open}});return original(open)};if(which==='gate')animateGate=wrapped;else animateBridge=wrapped;}
let gsProjectLast=0,gsProjectSignature='',gsProjectReceived='';
function gsProjectFrame(){
 const windows=[];
 for(const key of gsProjectIds){const el=$(key);if(!el||el.hidden)continue;
 const clone=el.cloneNode(true);
 clone.querySelectorAll('input,textarea,select,script,iframe,object,embed,form').forEach(e=>e.remove());
 clone.querySelectorAll('button').forEach(e=>{e.tabIndex=-1;e.setAttribute('aria-disabled','true')});
 windows.push({key,html:clone.innerHTML,cls:el.className,tone:el.dataset.tone||''});
 }
 const m=game.phase==='minigame'&&mini&&!mini.paid?{title:minigames[game.round-1],rules:mini.def.rules,clock:$('miniClock')?.textContent||''}:null;
 if(m){m.type=$('miniType').textContent;m.round=game.round;m.kind=mini.def.kind;
 const b=document.createElement('div');
 if(['missing','market','tower'].includes(m.kind)&&!(m.kind==='market'&&mini.birdSetup)){const source=$('miniBody').cloneNode(true);source.querySelectorAll('button,input,select,textarea,form,a,audio,video,.mini-prompt,.mini-scoregrid,.mini-checkscore').forEach(e=>e.remove());b.append(...source.childNodes);}
 else if(m.kind==='report'){b.append(miniEl('h3','Hörverständnis'));if(mini.reportQuestions)gsPaperReportQuestions(b,mini.reportAnswers===true);else b.append(miniEl('p','Hört aufmerksam zu. Die Fragen erscheinen anschliessend.'));}
 else if(m.kind==='feelings'||m.kind==='music'){const t=teams[mini.step%teams.length];b.append(miniEl('h3',(m.kind==='music'?'Lied ':'Karte ')+(mini.step+1)+' · '+name(t)),miniEl('p',m.kind==='music'?'Hört zu und ratet das Lied.':'Schaut zu und notiert das Gefühl auf eurem Blatt.'));}
 else b.append(miniEl('p','Achtet auf die Spielleitung.'));m.html=b.innerHTML;
 m.scores=teams.map(t=>({name:name(t),score:m.kind==='teacher'?mini.teams[t.id].alive:mini.teams[t.id].score}));}
 return {windows,mini:m};
}
function gsProjectApply(frame){
 if(host||!frame||!Array.isArray(frame.windows))return;
 gsProjectLast=Date.now();const sig=JSON.stringify(frame);if(sig===gsProjectReceived)return;gsProjectReceived=sig;
 for(const key of gsProjectIds){const el=$(key);if(!el)continue;const w=frame.windows.find(x=>x.key===key);el.hidden=!w;if(!w)continue;
 const doc=new DOMParser().parseFromString(w.html,'text/html');
 doc.querySelectorAll('script,iframe,object,embed,form,input,textarea,select,link,meta,style,audio,video').forEach(e=>e.remove());
 for(const e of doc.body.querySelectorAll('*'))for(const at of [...e.attributes]){if(/^on/i.test(at.name)||['srcdoc','href','action','formaction'].includes(at.name)||at.name==='src'&&!/^(data:image\/|https:\/\/|\.\.?\/|[\w-]+\/)/i.test(at.value))e.removeAttribute(at.name)}
 el.replaceChildren(...doc.body.childNodes);el.className=w.cls;el.dataset.tone=w.tone;el.inert=true;
 }
 const m=$('miniScene');if(m){m.hidden=!frame.mini;if(frame.mini){const x=frame.mini,b=$('miniBody');$('miniTitle').textContent=x.title;$('miniType').textContent=x.type||'';$('miniRules').textContent=x.rules||'';$('miniClock').textContent=x.clock;m.dataset.round=x.round;m.style.setProperty('--mini-accent',miniAccent[x.round-1]);const doc=new DOMParser().parseFromString(x.html||'','text/html');doc.querySelectorAll('script,iframe,object,embed,form,input,textarea,select,link,meta,style,audio,video').forEach(e=>e.remove());for(const e of doc.body.querySelectorAll('*'))for(const at of [...e.attributes])if(/^on/i.test(at.name)||['srcdoc','href','action','formaction'].includes(at.name))e.removeAttribute(at.name);b.replaceChildren(...doc.body.childNodes);const scores=miniEl('div','','mini-scoregrid');for(const t of x.scores||[])scores.append(miniEl('div',t.name+' · '+t.score+(x.kind==='teacher'?' im Spiel':' P')));b.append(scores);m.inert=true;}}
 publicPanel.hidden=true;
}
function gsProjectSend(){if(!host||stopped||!config||!channel)return;const frame=gsProjectFrame(),sig=JSON.stringify(frame);if(sig!==gsProjectSignature){gsProjectSignature=sig;channel.postMessage({id,project:frame})}}

function capture(){
 const snap={round:game.round,turn:game.turn,activeTeam,phase:game.phase,starNode:game.star,serial,teams:teams.map(t=>({id:t.id,animal:name(t),node:t.node,coins:t.coins,stars:t.stars,items:t.bag.map(x=>({k:x.k,ready:x.ready})),openings:t.openings||0,laps:t.laps||0,steps:t.steps||0,red:t.red||0,shieldRound:t.shieldRound||0})),hit:[...game.hit],last:game.last,gateOpen:state.gateOpen,bridgeOpen:state.bridgeOpen,bought:game.bought,shop:game.shop,used:game.used,double:game.double,remaining:game.remaining,discount:game.discount,mod:game.mod,duels:game.duels||0,duelRound:game.duelRound||0,miniPaid:mini?.round===game.round&&mini.paid===true,banner:[...$('turnBanner').children].map(e=>e.textContent.trim()).filter(Boolean).join(' · ').slice(0,180),camera:{...state.camera},decision};
 snap.scene=publicScene();if(state.moving)snap.motion={x:actor().x,y:actor().y};return snap;
}
// Separate classroom test preset, selected by persisted lobby title.
const mathTitles=['Timons Rechen-Sprint','Pumbaas Rechen-Rausch','Zazus Tausender-Schatzsuche','Simbas Mathe-Finale'];
let mathMode=false;
function enableMathMode(){
 if(mathMode)return;
 mathMode=true;
 const random=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
 function question(r){
  if(r===4)r=random(1,3);
  let a,b,op,answer;
  if(r===2){a=random(2,10);b=random(2,10);answer=a*b;op='×'}
  else{const max=r===1?100:1000;a=random(10,max-10);if(random(0,1)){b=random(1,max-a);op='+';answer=a+b}else{b=random(1,a);op='−';answer=a-b}}
  return {q:a+' '+op+' '+b+' = ?',a:String(answer)};
 }
 for(let i=0;i<4;i++){minigames[i]=mathTitles[i];miniDefs[i]={type:'Team',time:i===3?120:90,kind:'digital',rules:'Rechnet am Gruppen-Laptop. Eine richtige Antwort ergibt einen Punkt. Nach einem Fehler zwei Sekunden Pause.'};makers[i+1]=()=>question(i+1);}
 const originalBegin=beginTurn;beginTurn=function(){if(game.round===4)game.last=true;return originalBegin()};
 const originalBody=renderMiniBody;renderMiniBody=function(){if(!mathMode||mini?.def.kind==='digital')return originalBody();const b=$('miniBody');b.replaceChildren(miniEl('p','Öffnet das Mathe-Minispiel auf den Gruppen-Laptops. Tragt die dort erreichten Punkte hier ein, bevor ihr das Ergebnis bestätigt.'));miniScoreInputs(b,'Richtige Antworten',120);};
}
// Accept tied places; normalize gaps before distributing the existing prize pool.
renderMiniResults=function(){if(host&&mini?.def.kind==='digital')return gsRenderDigitalResults();let p=$('roundPanel');p.hidden=false;p.replaceChildren(miniEl('h2','Minispiel '+game.round+' · Ergebnis'));let ranks=miniRanks(),pay=rankDefault(teams.length),grid=miniEl('div','','rankGrid');let selects=teams.map((t,i)=>{let l=miniEl('label',name(t)+' · '+(mini.def.kind==='teacher'?mini.teams[i].alive+' übrig':mini.teams[i].score+' P'));let s=document.createElement('select');for(let j=1;j<=teams.length;j++)s.add(new Option(j,j));s.value=ranks[i];l.append(s);grid.append(l);return s});p.append(grid,miniEl('p','Gleiche Platznummern sind erlaubt. Die endgültigen Ränge werden automatisch angepasst. Münzen: '+pay.join(' / ')));let err=miniEl('p','','rankerror');p.append(err,button('Zurück zu den Ergebnissen',()=>{p.hidden=true;renderRoundPanel()}),button('Ergebnis bestätigen',()=>{if(mini.paid)return;let chosen=selects.map(s=>+s.value),r=chosen.map(v=>1+chosen.filter(x=>x<v).length);mini.paid=true;game.miniHistory??=[];game.miniHistory.push({round:game.round,scores:mini.teams.map(x=>x.score),ranks:r});for(let t of teams){let rank=r[t.id],count=r.filter(x=>x===rank).length;money(t,Math.ceil(pay.slice(rank-1,rank-1+count).reduce((a,b)=>a+b,0)/count))}renderAfterGame()},false,'gold'));};
function restore(s,counts,initial=false){
 if(initial){rebuildTeams(config.animals.map(n=>animalCatalog.find(a=>a.name===n).id));resetGame();}
 activeTeam=Number.isInteger(s.activeTeam)?s.activeTeam:0;serial=s.serial||1;
 Object.assign(game,{mode:'game',round:s.round||1,turn:s.turn||0,phase:s.phase||'ready',star:s.starNode??graph.initial_star,last:!!s.last||mathMode&&s.round===4,remaining:s.remaining||0,bought:!!s.bought,shop:!!s.shop,used:!!s.used,double:!!s.double,discount:s.discount||0,mod:s.mod||0,hit:new Set(s.hit||[]),duels:s.duels||0,duelRound:s.duelRound||0});
 for(const a of s.teams){const t=teams[a.id];Object.assign(t,{node:a.node,coins:a.coins,stars:a.stars,bag:(a.items||[]).map(x=>typeof x==='number'?{k:x,ready:serial}:x),openings:a.openings||0,laps:a.laps||0,steps:a.steps||0,red:a.red||0,shieldRound:a.shieldRound||0,childCount:counts?.[a.id]||3});}
 game.eligible=actor().bag.filter(x=>x.ready<=serial);tokenEl=actor().el;state.currentNode=actor().node;state.moving=false;
 if(state.gateOpen!==!!s.gateOpen||initial){state.gateOpen=!!s.gateOpen;updateGateVisual(state.gateOpen?1:0);}
 if(state.bridgeOpen!==!!s.bridgeOpen||initial){state.bridgeOpen=!!s.bridgeOpen;updateBridgeVisual(state.bridgeOpen?1:0);if(bridgeMarker)bridgeMarker.hidden=state.bridgeOpen;}
 arrangeTeams();drawTeams();updateStatuses();if(s.camera&&!host){state.followFigure=false;state.camera={x:s.camera.x,y:s.camera.y,scale:Math.max(fitScale(),s.camera.scale)};applyCamera()}
 if(host&&initial){if(game.phase==='minigame'){miniInit();if(s.miniPaid){mini.paid=true;$('miniScene').hidden=true;$('roundPanel').hidden=false;renderAfterGame();}else renderRoundPanel();}else if(game.phase==='ended'){block('Die Partie ist abgeschlossen. Die Ergebnisse sind im Baobab-Archiv gespeichert.',false);return;}else overview();}
 if(!host){if(s.motion){const t=actor();placeAnimal(t,s.motion.x,s.motion.y);}publicPanel.hidden=true;renderPublicScene(s.scene);}
 if(!host&&s.banner&&badge.dataset.banner!==s.banner){badge.dataset.banner=s.banner;showTurn(s.banner);}
 if(!host&&s.phase==='ended'){showTurn('Die Safari ist geschafft!',s.teams.slice().sort((a,b)=>b.stars-a.stars||b.coins-a.coins).map(t=>t.animal+' ★ '+t.stars).join(' · '));}
}
function setDecision(title,team,options,handler){
 if(!host)return;decision={id:crypto.randomUUID(),title,team,options};applyRequest=handler;requestShown='';remote.hidden=true;lastSent='';
}
function clearDecision(){decision=null;applyRequest=null;requestShown='';remote.hidden=true;lastSent='';}
const groupChoiceTitles=new Set(['Welchen Weg nehmt ihr?','Ein Stern wartet auf euch!','Rafikis Zauberstab','Rafikis Schutzblatt','Pumbaas Goldkäfer','Geschenkezauber','Item einsetzen','Zielgruppe wählen']);
// Kuddelmuddel: all opponents on different non-start fields, irrespective of rank. Keep other attack rules.
function itemFoes(k){return k===2?teams.filter(o=>o!==actor()&&!game.hit.has(o.id)):eligibleFoes()}
itemBefore=async function(){if(busy||game.phase!=='ready'||game.used)return;controlsBusy(true);try{let t=actor(),opts=[2,4,5,7,8,9].filter(available).map(k=>({label:items[k][2]+' '+items[k][0],value:k,disabled:([2,7].includes(k)&&!itemFoes(k).some(o=>validItemTarget(k,t,o)))||([8,9].includes(k)&&game.round<2)||(k===9&&t.coins<15)}));let k=await choose('Item einsetzen','Die Spielleitung bestätigt den Einsatz. Höchstens ein aktives Item pro Zug.',[...opts,{label:'Abbrechen',value:null}]);if(k===null)return;if([2,7].includes(k)){let foes=itemFoes(k).filter(o=>validItemTarget(k,t,o));let id=await choose('Zielgruppe wählen','Nur berechtigte Zielgruppen können gewählt werden.',[...foes.map(o=>({label:name(o),value:o.id})),{label:'Abbrechen',value:null}]);if(id===null)return;let o=teams[id];use(k);game.hit.add(id);if(!(await shield(o))){itemTargetFX(k,t,o);if(k===7){let n=Math.min(5,o.coins);money(o,-n);money(t,n)}else{[t.node,o.node]=[o.node,t.node];state.currentNode=t.node;arrangeTeams();followActive()}}}else if(use(k)){if(k===4)game.mod=2;if(k===5)game.double=true;if(k===8)game.discount=5;if(k===9){game.phase='moving';await starFlight(t,nodeById[game.star]);t.node=game.star;state.currentNode=t.node;arrangeTeams();followActive();await arrival(true);await landing();await finishTurn();}}}finally{controlsBusy(false)}};
runFinale=async function(){if(busy)return;controlsBusy(true);game.phase='finale';try{await finalMarket();let maxOpen=Math.max(...teams.map(t=>t.openings)),metric=maxOpen?'openings':'steps',title=maxOpen?'Mufasas Wegbereiterstern':'Mufasas Wanderstern',max=Math.max(...teams.map(t=>t[metric]));let winners=teams.filter(t=>t[metric]===max&&max>0);await choose(title,(maxOpen?'Für die Gruppe(n), die am meisten Abkürzungen geöffnet haben.':'Da keine Abkürzung geöffnet wurde: für die Gruppe(n), die am meisten Schritte zurückgelegt haben.')+' '+(winners.length?winners.map(name).join(', ')+' · '+max+' '+(maxOpen?'geöffnete Abkürzung(en)':'Schritte'):'Kein Bonusstern'),[{label:'Bonussterne vergeben',value:true,primary:true}]);winners.forEach(t=>t.stars++);$('bonus1').textContent='★';drawTeams();let red=Math.max(...teams.map(t=>t.red)),mut=teams.filter(t=>t.red===red&&red>0);await choose('Mufasas Mutmacherstern','Für die Gruppe(n), die am häufigsten auf roten Feldern gelandet sind. '+(mut.length?mut.map(name).join(', ')+' · '+red+' rote Felder':'Keine roten Felder – kein Bonusstern'),[{label:'Weiter zur Siegerehrung',value:true,primary:true}]);mut.forEach(t=>t.stars++);$('bonus2').textContent='★';drawTeams();game.phase='ended';let sorted=[...teams].sort((a,b)=>b.stars-a.stars||b.coins-a.coins);let p=$('roundPanel');p.hidden=false;p.replaceChildren();let h=document.createElement('h2');h.textContent='Grosse Safari · Siegerehrung';p.append(h);for(let t of sorted){let x=document.createElement('p');x.textContent=name(t)+' · ★ '+t.stars+' · 🪙 '+t.coins;p.append(x)}p.append(button('Ergebnis schliessen',()=>p.hidden=true));showTurn('Die Safari ist geschafft!',sorted.filter(t=>t.stars===sorted[0].stars&&t.coins===sorted[0].coins).map(name).join(' & ')+' gewinnt!')}finally{controlsBusy(false)}};
arrival=async function(flight=false){let t=actor(),n=nodeById[t.node],price=15-(game.discount||0);if(game.round>=2&&t.node===game.star){let v=await choose('Ein Stern wartet auf euch!',name(t)+' · '+t.coins+' Münzen vorhanden.',[{label:'★ Kaufen · '+price+' Münzen',value:true,disabled:t.coins<price,primary:true},{label:'Weiter ohne Stern',value:false}]);if(v){money(t,-price);t.stars++;game.bought=true;relocateStar();drawTeams();showTurn('Ein Stern für '+name(t)+'!','Der nächste Stern wartet bei Feld '+game.star);await pause(450)}}if(n.shop&&!game.shop&&!flight)await visitShop(n.shop,t)};
const priorDrawRank=drawTeams;
drawTeams=function(){priorDrawRank();const sorted=[...teams].sort((a,b)=>b.stars-a.stars||b.coins-a.coins||a.id-b.id);const cards=new Map([...teamStrip.children].map(e=>[Number(e.dataset.team),e]));for(const t of sorted){const card=cards.get(t.id);if(!card)continue;const rank=1+sorted.filter(o=>o.stars>t.stars||o.stars===t.stars&&o.coins>t.coins).length;const label=card.querySelector('.teamtext strong');if(label)label.textContent=(rank===1?'♛ ':'')+rank+'. '+name(t);card.classList.toggle('gs-leading',rank===1);teamStrip.append(card);}};
const rankStyle=document.createElement('style');rankStyle.textContent='.teamcard.active{background:#d8ffac!important;border-color:#65d02e!important;box-shadow:0 0 14px #8fff3d!important}.teamcard.gs-leading:not(.active){border-color:#d9ac2b!important}';document.head.append(rankStyle);
// High-contrast map markers and off-screen navigation.
const markerStyle=document.createElement('style');
markerStyle.textContent='.animal-token.active .animal-art{filter:drop-shadow(0 0 3px #7aff23) drop-shadow(0 0 7px #7aff23) drop-shadow(0 0 12px #9fff49)!important}.animal-token.active .animal-badge{background:#c6ff83!important;border:2px solid #40b51b!important;color:#16350a!important}.animal-token.active:not(.walking) .animal-art img{animation:gsActiveBob .85s ease-in-out infinite alternate!important}@keyframes gsActiveBob{from{translate:0 0}to{translate:0 -6px}}.gs-map-star{position:absolute;left:50%;top:50%;width:54px;height:54px;translate:-50% -50%;pointer-events:none;filter:drop-shadow(0 0 7px #ffdf00) drop-shadow(0 0 12px #fff000);animation:gsStarPulse 1s ease-in-out infinite alternate;z-index:4}@keyframes gsStarPulse{from{scale:1}to{scale:1.15}}.gs-offscreen{position:fixed;z-index:180;display:flex;align-items:center;justify-content:center;gap:5px;border:3px solid;border-radius:22px;padding:5px 8px;font:700 23px system-ui;box-shadow:0 3px 9px #0005;cursor:pointer}.gs-offscreen[hidden]{display:none}.gs-offscreen img{width:34px;height:34px;object-fit:contain}.gs-offscreen-star{background:#fff6a2;border-color:#8335bc;color:#8335bc}.gs-offscreen-animal{background:#d8ffac;border-color:#64c82b;color:#32861c}';
document.head.append(markerStyle);
const starSVG='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M32 4 40 23 61 25 45 39 50 60 32 49 14 60 19 39 3 25 24 23Z" fill="#ffdd00" stroke="#8035ba" stroke-width="4" stroke-linejoin="round"/></svg>';
const starIcon='data:image/svg+xml,'+encodeURIComponent(starSVG);
const starVisual=document.createElement('img');starVisual.className='gs-map-star';starVisual.src=starIcon;starVisual.alt='';
const oldRefreshMarker=refreshStar;
refreshStar=function(){oldRefreshMarker();const f=fieldLayer.querySelector('.field.starspot');if(f&&starVisual.parentNode!==f)f.append(starVisual)};
function edgeMarker(kind){const b=document.createElement('button');b.type='button';b.className='gs-offscreen gs-offscreen-'+kind;b.hidden=true;const im=document.createElement('img');im.alt='';const arrow=document.createElement('span');arrow.textContent='➜';b.append(im,arrow);document.body.append(b);return {b,im,arrow}}
const edgeStar=edgeMarker('star'),edgeAnimal=edgeMarker('animal');edgeStar.im.src=starIcon;
function updateEdge(m,el,x,y,label){const v=document.querySelector('.viewer-wrap');if(!v||!el||!el.isConnected){m.b.hidden=true;return}const vr=v.getBoundingClientRect(),r=el.getBoundingClientRect(),l=Math.max(0,vr.left),top=Math.max(0,vr.top),right=Math.min(innerWidth,vr.right),bottom=Math.min(innerHeight,vr.bottom),cx=(l+right)/2,cy=(top+bottom)/2,tx=r.left+r.width/2,ty=r.top+r.height/2;if(right-l<120||bottom-top<120||(tx>=l&&tx<=right&&ty>=top&&ty<=bottom)){m.b.hidden=true;return}const dx=tx-cx,dy=ty-cy,k=Math.min((right-l-110)/2/Math.max(Math.abs(dx),.001),(bottom-top-70)/2/Math.max(Math.abs(dy),.001));m.b.hidden=false;m.b.style.left=(cx+dx*k)+'px';m.b.style.top=(cy+dy*k)+'px';m.b.style.transform='translate(-50%,-50%)';m.arrow.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';m.b.title=label;m.b.setAttribute('aria-label',label);m.b.onclick=()=>{if(host)focusPoint(x,y,Math.max(fitScale()*1.65,1.05))};}
setInterval(()=>{if(!config||stopped)return;const t=actor(),n=nodeById[game.star];if(t){const src=animalCatalog[t.animal].src;if(edgeAnimal.im.src!==src)edgeAnimal.im.src=src;updateEdge(edgeAnimal,t.el,t.x,t.y,'Zum aktiven Tier: '+name(t))}if(n)updateEdge(edgeStar,starVisual,n.x,n.y,'Zum aktuellen Stern');if(!edgeStar.b.hidden&&!edgeAnimal.b.hidden){const a=edgeStar.b.getBoundingClientRect(),b=edgeAnimal.b.getBoundingClientRect();if(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)edgeAnimal.b.style.top=(parseFloat(edgeAnimal.b.style.top)+(b.top<innerHeight/2?55:-55))+'px'}},100);
// Consistent event polarity in host and public displays.
const eventBorderStyle=document.createElement('style');
eventBorderStyle.textContent='#eventScene[data-tone="green"] .eventCard,#gs-public-scene .gs-screen-card[data-tone="green"]{border:4px solid #45ce55!important;box-shadow:0 0 24px #35b94a80!important}#eventScene[data-tone="bad"] .eventCard,#gs-public-scene .gs-screen-card[data-tone="bad"]{border:4px solid #ef4141!important;box-shadow:0 0 24px #e9323280!important}';
document.head.append(eventBorderStyle);
// Reuse the existing LernSafari Wikimedia bird photo catalogue.
const gsBirdFiles={"Saatkrähe":"Corvus frugilegus.jpg","Kolkrabe":"Corvus corax.jpg","Alpendohle":"Pyrrhocorax graculus.jpg","Alpenkrähe":"Red-billed Chough (Pyrrhocorax pyrrhocorax).jpg","Nebelkrähe":"Corvus cornix - Hooded crow.jpg","Dohle":"Corvus.Monedula.jpg","Tannenhäher":"Nucifraga caryocatactes Davos 1.jpg","Eichelhäher":"Garrulusglandarius.jpg","Elster":"Common magpie (Pica pica).jpg","Rabenkrähe":"Corvus-corone.jpg"};
const gsBirdRender=renderMarket;
renderMarket=function(b){for(const [name,file] of Object.entries(gsBirdFiles)){if(!miniBirdPhotos[name]||miniBirdPhotos[name]===birdIllustrations[name])miniBirdPhotos[name]='https://commons.wikimedia.org/wiki/Special:FilePath/'+encodeURIComponent(file)+'?width=640'}gsBirdRender(b);if(!mini.birdSetup){const tiles=b.querySelectorAll('.mini-birds > div');tiles.forEach((tile,i)=>{const n=mini.birdList[i],im=tile.querySelector('img');if(!im)return;im.referrerPolicy='no-referrer';im.onerror=()=>{im.onerror=null;if(birdIllustrations[n]){im.src=birdIllustrations[n];tile.append(miniEl('small','Bestimmungsbild (Bildersatz)'))}else{im.hidden=true;tile.append(miniEl('p','Foto konnte nicht geladen werden. Bitte Foto zuordnen.'))}};if(mini.birdAnswers&&gsBirdFiles[n]){const link=document.createElement('a');link.href='https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(gsBirdFiles[n]);link.target='_blank';link.rel='noopener noreferrer';link.textContent='Bildquelle / Lizenz';tile.append(link)}})}};
// Original in-house vector artwork, no external assets or third-party licences.
schoolShapes.splice(0,schoolShapes.length,...["<path d=\"M20 75 68 20 82 33 34 88 15 91Z\" fill=\"#edbc43\"/><path d=\"M20 75 34 88 15 91Z\" fill=\"#e8c39b\"/><path d=\"m15 91 4-11 7 8Z\" fill=\"#333\"/><path d=\"m68 20 7-8q4-4 8 0l8 7q4 4 0 8l-9 6Z\" fill=\"#dc8490\"/><path d=\"m25 76 48-53\" stroke=\"#ffe29b\" stroke-width=\"3\"/>","<path d=\"m20 78 49-54 12 11-49 54-15 5Z\" fill=\"#368fcb\"/><path d=\"m20 78 12 11-15 5Z\" fill=\"#555\"/><path d=\"m65 28 14-16 14 13-14 16Z\" fill=\"#225783\"/><path d=\"m81 36 9-10-3-3-17 19\" fill=\"none\" stroke=\"#b9dcec\" stroke-width=\"4\"/>","<rect x=\"7\" y=\"35\" width=\"86\" height=\"29\" rx=\"4\" fill=\"#e4b954\"/><path d=\"M15 36v12m8-12v8m8-8v12m8-12v8m8-8v12m8-12v8m8-8v12m8-12v8m8-8v12m8-12v8\" stroke=\"#6e4e24\" stroke-width=\"2\"/><path d=\"M12 59h75\" stroke=\"#f9dd94\" stroke-width=\"3\"/>","<path d=\"M34 63 73 11 55 55 26 11 66 63\" fill=\"#c4cbd0\"/><circle cx=\"50\" cy=\"54\" r=\"4\" fill=\"#66747f\"/><ellipse cx=\"27\" cy=\"76\" rx=\"14\" ry=\"16\" fill=\"#e06b54\"/><ellipse cx=\"73\" cy=\"76\" rx=\"14\" ry=\"16\" fill=\"#e06b54\"/><ellipse cx=\"27\" cy=\"76\" rx=\"7\" ry=\"9\" fill=\"white\"/><ellipse cx=\"73\" cy=\"76\" rx=\"7\" ry=\"9\" fill=\"white\"/>","<rect x=\"19\" y=\"12\" width=\"64\" height=\"76\" rx=\"5\" fill=\"#bb634b\"/><path d=\"M25 75h53v12H25q-10-6 0-12\" fill=\"#fff3d7\"/><path d=\"M30 14v60\" stroke=\"#884333\" stroke-width=\"4\"/><rect x=\"40\" y=\"31\" width=\"32\" height=\"22\" rx=\"3\" fill=\"#f7dfab\"/><path d=\"M45 39h22m-22 6h17\" stroke=\"#b38b52\" stroke-width=\"2\"/>","<rect x=\"8\" y=\"31\" width=\"84\" height=\"43\" rx=\"17\" fill=\"#9b75c4\"/><path d=\"M11 45h77\" stroke=\"#f4d597\" stroke-width=\"4\"/><path d=\"M14 49h72\" stroke=\"#644187\" stroke-width=\"2\" stroke-dasharray=\"3 2\"/><rect x=\"65\" y=\"41\" width=\"10\" height=\"13\" rx=\"3\" fill=\"#e2b64d\"/>","<rect x=\"6\" y=\"13\" width=\"88\" height=\"69\" rx=\"3\" fill=\"#ae7747\"/><rect x=\"12\" y=\"19\" width=\"76\" height=\"56\" rx=\"2\" fill=\"#31544b\"/><path d=\"M7 83h86\" stroke=\"#754825\" stroke-width=\"5\"/><path d=\"M25 77h15m10 0h7\" stroke=\"#faf6df\" stroke-width=\"4\"/>","<g transform=\"rotate(-20 50 50)\"><rect x=\"15\" y=\"30\" width=\"70\" height=\"40\" rx=\"7\" fill=\"#ee9bab\"/><path d=\"M56 30h21q8 0 8 8v24q0 8-8 8H56Z\" fill=\"#78a7d3\"/><path d=\"M21 36h28\" stroke=\"#ffd1d6\" stroke-width=\"3\"/></g>","<path d=\"M22 33 68 22 82 39 77 75 34 85 18 68Z\" fill=\"#58a8ab\"/><path d=\"M22 33 68 22 82 39 36 50Z\" fill=\"#8dcbca\"/><path d=\"m36 50 46-11-5 36-43 10Z\" fill=\"#398e98\"/><ellipse cx=\"51\" cy=\"36\" rx=\"12\" ry=\"6\" fill=\"#344550\"/><path d=\"m44 58 25-6\" stroke=\"#c2d4da\" stroke-width=\"8\"/><circle cx=\"57\" cy=\"55\" r=\"2.5\" fill=\"#536570\"/>","<path d=\"M24 10h43l14 15v65H24Z\" fill=\"#fffdf5\" stroke=\"#8d9aa3\" stroke-width=\"2\"/><path d=\"M67 10v15h14\" fill=\"#dce9ef\" stroke=\"#8d9aa3\" stroke-width=\"2\"/><path d=\"M34 40h37M34 50h37M34 60h37M34 70h37\" stroke=\"#b7c9d8\" stroke-width=\"2\"/>","<path d=\"M28 14h44v38H28Z\" fill=\"#c79560\"/><path d=\"M32 53V83m36-30v30M24 64l-3 26m55-26 3 26\" stroke=\"#725442\" stroke-width=\"5\" fill=\"none\"/><path d=\"m24 52 47 0 9 12H20Z\" fill=\"#dfb17b\"/><path d=\"M20 64h60v5H20Z\" fill=\"#b77d46\"/>","<path d=\"M18 38 16 88M83 38l3 50M33 34v42m35-42v42\" fill=\"none\" stroke=\"#665b4e\" stroke-width=\"6\" stroke-linecap=\"round\"/><path d=\"M19 34h63v29H19Z\" fill=\"#b9844e\"/><path d=\"M24 42h53v15H24Z\" fill=\"#6f4c32\"/><path d=\"m9 20 71-3 13 18-82 4Z\" fill=\"#e2b47a\"/><path d=\"m11 39 82-4v7l-82 4Z\" fill=\"#a8703d\"/><path d=\"m17 26 60-2\" stroke=\"#f3d3a2\" stroke-width=\"2\"/>"]);
const gsOriginalMissing=renderMissing;
renderMissing=function(b){gsOriginalMissing(b);if(!mini.answerShown)return;const m=mini.missing[mini.step];if(!m)return;const solution=[...b.querySelectorAll('h3')].find(e=>e.textContent.startsWith('Lösung:'));if(!solution)return;solution.style.cssText='background:#e7f7d7;border:2px solid #68aa42;border-radius:12px;padding:12px;color:#234b18;text-align:center;';const answer=document.createElement('div');answer.style.cssText='width:84px;height:84px;margin:8px auto 0';answer.innerHTML=schoolPic(m.count?m.k:m.miss);solution.append(answer);};
// User-approved original school photos; retain vector fallback until the files are uploaded.
const gsSchoolNames=['pencil.png','pen.webp','ruler.webp','scissors.webp','book.webp','pencil-case.webp','blackboard.webp','rubber.webp','sharpener.webp','paper.webp','chair.webp','desk.webp'];
const gsSchoolBase=new URL('school-items/',location.href);
const gsSchoolStyle=document.createElement('style');gsSchoolStyle.textContent='.gs-school-photo{display:block;width:100%;height:100%;max-height:120px;object-fit:contain}.gs-school-wrap{position:relative;display:block;width:100%;aspect-ratio:1;max-height:120px}.gs-school-wrap svg{width:100%;height:100%}.gs-school-wrap img[hidden],.gs-school-wrap svg[hidden]{display:none!important}';document.head.append(gsSchoolStyle);
function gsUpgradeSchoolImages(root){for(const svg of root.querySelectorAll('.mini-school svg, h3 svg')){if(svg.closest('.gs-school-wrap'))continue;const k=schoolShapes.findIndex(shape=>{const tmp=document.createElementNS('http://www.w3.org/2000/svg','svg');tmp.innerHTML=shape;return tmp.innerHTML===svg.innerHTML});if(k<0)continue;const wrap=document.createElement('span');wrap.className='gs-school-wrap';svg.replaceWith(wrap);wrap.append(svg);const img=document.createElement('img');img.className='gs-school-photo';img.alt='';img.hidden=true;img.onload=()=>{svg.hidden=true;svg.style.display='none';img.hidden=false};img.onerror=()=>img.remove();wrap.append(img);img.src=new URL(gsSchoolNames[k],gsSchoolBase).href}}
const gsPhotoMissing=renderMissing;renderMissing=function(b){gsPhotoMissing(b);gsUpgradeSchoolImages(b)};
const originalChoose=choose;
choose=function(title,desc,options){
 const promise=originalChoose(title,desc,options);
 if(!host||!groupChoiceTitles.has(title))return promise;
 const enabled=options.map((o,i)=>({o,i})).filter(x=>!x.o.disabled);
 let owner=activeTeam;if(title==='Rafikis Schutzblatt'){const t=teams.find(t=>desc.startsWith(name(t)+' '));if(t)owner=t.id;}
 setDecision(title,owner,enabled.map(x=>x.o.label),i=>{const b=$('decisionOptions').querySelectorAll('button')[enabled[i]?.i];if(b&&!b.disabled)b.click()});
 return promise.finally(clearDecision);
};
const originalShop=visitShop;
visitShop=function(shop,t){
 const promise=originalShop(shop,t);
 if(!host||$('shopScene').hidden)return promise;
 const goods=[...$('shopGoods').querySelectorAll('button')].filter(b=>!b.disabled);
 const options=goods.map(b=>b.textContent.trim().replace(/\s+/g,' '));options.push('Weiter ohne Kauf');
 setDecision($('shopTitle').textContent,t.id,options,i=>{if(i===goods.length)$('shopLeave').click();else{goods[i]?.click();remote.hidden=false;remote.replaceChildren(document.createTextNode('Kaufvorschlag ausgewählt. Bei Bedarf Item abgeben; Kauf in der Verkaufsszene bestätigen.'));}});
 return promise.finally(clearDecision);
};
function offerReadyItem(){
 if(!host||decision||busy||game.phase!=='ready'||game.used)return;
 const ks=[2,4,5,7,8,9].filter(available).filter(k=>!([2,7].includes(k)&&!itemFoes(k).some(o=>validItemTarget(k,actor(),o)))&&!([8,9].includes(k)&&game.round<2)&&!(k===9&&actor().coins<15));
 if(!ks.length)return;setDecision('Item einsetzen?',activeTeam,['Item-Auswahl öffnen'],()=>{clearDecision();itemBefore()});
}
const oldControls=controlsBusy;
controlsBusy=function(v){if(v&&decision?.title==='Item einsetzen?')clearDecision();oldControls(v);};
function requestPanel(req){
 if(!decision||!req||!Number.isInteger(req.option_index)||!decision.options[req.option_index]){remote.hidden=true;return;}
 const key=decision.id+':'+req.option_index;if(requestShown===key)return;requestShown=key;
 remote.replaceChildren();let p=document.createElement('p');p.textContent=teams[decision.team]?name(teams[decision.team])+': '+decision.options[req.option_index]:decision.options[req.option_index];remote.append(p);
 const b=document.createElement('button');b.textContent='Anfrage bestätigen';b.onclick=()=>{b.disabled=true;applyRequest?.(req.option_index);};const skip=document.createElement('button');skip.textContent='Nicht übernehmen';skip.onclick=()=>remote.hidden=true;remote.append(b,skip);remote.hidden=false;
}
function displayControls(){
 const button=document.createElement('button');
 button.style.cssText='position:fixed;bottom:10px;right:10px;z-index:10001;padding:10px 15px;font:600 14px system-ui;border-radius:9px;cursor:pointer';
 if(host){button.textContent='Beameransicht in neuem Tab öffnen';button.onclick=()=>{const u=new URL(location.href);u.searchParams.set('mode','beamer');if(!window.open(u.href,'gs-beamer-'+id))alert('Bitte Pop-ups erlauben.');};}
 else{
 button.textContent='Vollbild';button.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{badge.textContent='Vollbild nicht verfügbar';}};
 document.addEventListener('fullscreenchange',()=>button.textContent=document.fullscreenElement?'Vollbild verlassen':'Vollbild');
 // Block all original interaction, including keyboard shortcuts, without blocking the display control.
 for(const type of ['click','pointerdown','pointerup','mousedown','mouseup','touchstart','touchend','wheel','keydown','keyup','submit']){
 document.addEventListener(type,e=>{if(e.target===button||button.contains(e.target))return;e.stopImmediatePropagation();if(e.cancelable)e.preventDefault();},{capture:true,passive:false});
 }
 document.querySelectorAll('button,input,select,textarea,a[href]').forEach(e=>{e.tabIndex=-1;if('disabled' in e)e.disabled=true;});
 }
 document.body.append(button);
}
function stable(s){return !busy&&!state.moving&&!pending&&(!decision||decision.title==='Item einsetzen?')&&['ready','minigame','ended'].includes(s.phase);}

let gsDigital=null,gsDigitalBusy=false;
async function gsDigitalApi(payload,full=false){const headers={...(scoped?{Authorization:'Bearer '+token}:{'X-Safari-Admin':token}),Accept:'application/json'};if(payload)headers['Content-Type']='application/json';const r=await fetch(apiURL.replace(/\/safari-party-sync$/,'/safari-party-digital'),{method:payload?'POST':'GET',headers,body:payload?JSON.stringify({id,round:game.round,...payload}):undefined,cache:'no-store'});const x=await r.json();if(!r.ok)throw Error(x.error||'Minispielserver');return full?x:x.digital}

function gsRenderDigitalResults(){
 const p=$('roundPanel');p.hidden=false;p.replaceChildren(miniEl('h2','Minispiel '+game.round+' · Ergebnis'));
 const ranks=miniRanks(),pay=rankDefault(teams.length),grid=miniEl('div','','rankGrid');
 teams.forEach((t,i)=>{const rank=ranks[i],count=ranks.filter(x=>x===rank).length,coins=Math.ceil(pay.slice(rank-1,rank-1+count).reduce((a,b)=>a+b,0)/count);grid.append(miniEl('p',name(t)+' · '+mini.teams[i].score+' P · Rang '+rank+' · '+coins+' Münzen'));});
 const status=miniEl('p','','rankerror');const confirmButton=button('Ergebnis bestätigen',async()=>{
  if(mini.paid||confirmButton.disabled)return;confirmButton.disabled=true;status.textContent='Münzen werden serverseitig gespeichert …';
  try{
   while(working||gsDigitalBusy)await new Promise(r=>setTimeout(r,50));
   gsDigitalBusy=true;
   const x=await gsDigitalApi({action:'payout'},true);
   if(!x.paid||x.state?.round!==game.round||!x.state.miniPaid||!Number.isInteger(x.revision))throw Error('Keine bestätigte Auszahlung erhalten.');
   revision=x.revision;checkpoint=x.state.checkpoint;mini.paid=true;
   x.state.teams.forEach((t,i)=>money(teams[i],t.coins-teams[i].coins));
   game.miniHistory??=[];game.miniHistory.push({round:game.round,scores:x.result.scores,ranks:x.result.ranks});
   renderAfterGame();
  }catch(e){status.textContent=e.message+' – bitte erneut bestätigen oder neu laden.';confirmButton.disabled=false;}
  finally{gsDigitalBusy=false;}
 },false,'gold');
 p.append(grid,miniEl('p','Die Münzen werden anhand der gespeicherten Punkte automatisch vergeben. Gleichstände werden nach den Spielregeln geteilt.'),status,confirmButton);
}

function gsDigitalApply(d){if(!d||!mini)return;gsDigital=d;mini.running=d.phase==='running'&&d.remaining>0;mini.finished=d.phase==='finished'||d.remaining<=0;mini.left=d.remaining/1000;mini.deadline=d.deadline;d.teams.forEach((t,i)=>Object.assign(mini.teams[i],{score:t.score,index:t.index,errors:t.errors}));$('miniClock').textContent=Math.ceil(d.remaining/1000)+' s';$('miniStart').disabled=mini.running||mini.finished;$('miniPause').disabled=!mini.running;const b=$('miniBody');if(!$('miniScene').hidden){b.replaceChildren(miniEl('h3','Gruppen-Laptops · zentral verbunden'));d.teams.forEach((t,i)=>b.append(miniEl('p',name(teams[i])+' · '+t.score+' P · '+(t.ready?'bereit':'wartet'))));}}
async function gsDigitalRefresh(){if(!host||game.phase!=='minigame'||!mini||mini.paid||mini.def.kind!=='digital'||gsDigitalBusy)return;gsDigitalBusy=true;try{let d=await gsDigitalApi();if(!d)d=await gsDigitalApi({action:'init',bank:mini.bank,seconds:mini.def.time});gsDigitalApply(d);if(mini.finished&&!$('miniScene').hidden)gsLocalEnd()}finally{gsDigitalBusy=false}}
const gsLocalStart=miniStart,gsLocalPause=miniPause,gsLocalEnd=miniEnd;
async function gsDigitalControl(action){if(gsDigitalBusy)return;gsDigitalBusy=true;try{const d=await gsDigitalApi({action});gsDigitalApply(d);if(action==='finish')gsLocalEnd()}catch(e){alert(e.message)}finally{gsDigitalBusy=false}}
miniStart=function(){if(host&&mini?.def.kind==='digital')return gsDigitalControl('start');return gsLocalStart()};
miniPause=function(){if(host&&mini?.def.kind==='digital')return gsDigitalControl('pause');return gsLocalPause()};
miniEnd=function(){if(host&&mini?.def.kind==='digital')return gsDigitalControl('finish');return gsLocalEnd()};
// Blank-paper mode: keep the original questions, scoring and time limits.
miniDefs[0].rules+=' Nummeriert eure Antworten von 1 bis 7 auf einem leeren Blatt.';
miniDefs[2].rules='Mission 1: sechs Vogelnamen mit Bildnummer notieren. Mission 2: auf einem leeren Blatt Pfeile zwischen den Namen zeichnen. Rot oder G = Geld, Grün oder D = Dienstleistung. Keine Beträge, keine Waren oder Geschenke einzeichnen.';
miniDefs[6].rules='Ein Kind stellt den geheimen Satz dar. Je ein Kind pro Gruppe notiert das geratene Gefühl auf einem leeren Blatt. Nur die darstellende Person sieht die Geheimkarte. Rollen wechseln.';
miniDefs[9].rules='Hört zuerst zu. Danach erscheinen die zehn Fragen auf dem Beamer. Antwortet mit Nummern und Stichworten auf einem leeren Blatt. Kein Arbeitsblatt nötig.';
function gsPaperReportQuestions(b,answers=false){
 const grid=miniEl('div','','gs-paper-questions');
 grid.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 20px;text-align:left';
 const options={0:'Elster / Dohle / Kolkrabe',3:'5 / 7 / 9',4:'Fisch / Frosch / Krokodil'};
 reportQA.forEach(([q,a],i)=>{
  const item=miniEl('div','','gs-paper-question');
  item.append(miniEl('strong',(i+1)+'. '+q));
  if(Object.hasOwn(options,i))item.append(miniEl('div',options[i]));
  if(i===9)item.append(miniEl('div','Schreibt die vier Orte in der richtigen Reihenfolge.'));
  if(answers)item.append(miniEl('div','Lösung: '+a));
  grid.append(item);
 });
 b.append(miniEl('p','Schreibt nur die Nummer und eure Antwort. Wählt bei Auswahlfragen eine Antwort.'),grid);
}
renderReport=function(b){
 b.append(miniEl('h3','Hörverständnis · zuerst zuhören'),
  button(mini.secret?'Hörtext verbergen':'Hörtext nur für Lehrperson anzeigen',()=>{mini.secret=!mini.secret;renderMiniBody()}));
 if(mini.secret)b.append(miniEl('p',reportText,'mini-prompt'));
 b.append(miniEl('p','Lies den Text vor. Der Beamer zeigt den Hörtext nicht. Danach Fragen für alle Gruppen einblenden.'),
  button(mini.reportQuestions?'Fragen verbergen':'Fragen auf Beamer anzeigen',()=>{mini.reportQuestions=!mini.reportQuestions;mini.secret=false;if(!mini.reportQuestions)mini.reportAnswers=false;renderMiniBody()},false,'gold'));
 if(mini.reportQuestions){
  gsPaperReportQuestions(b,mini.reportAnswers===true);
  b.append(button(mini.reportAnswers?'Lösungen verbergen':'Lösungen nach Abgabe anzeigen',()=>{mini.reportAnswers=!mini.reportAnswers;renderMiniBody()}));
 }
 miniScoreInputs(b,'Richtige Antworten',10);
};
const gsPaperMarket=renderMarket;
renderMarket=function(b){
 gsPaperMarket(b);
 const intro=b.querySelector('p');
 if(intro)intro.textContent='Schreibt die sechs Vogelnamen mit den Bildnummern 1–6 auf ein leeres Blatt.';
 const instruction=[...b.querySelectorAll('p')].find(p=>p.textContent.startsWith('Arbeitsblatt drucken:'));
 if(instruction)instruction.textContent='Auf demselben leeren Blatt: Schreibt Bertha, Simba, Timon & Pumbaa, Zazu und Rafiki auf. Zeichnet die Pfeile selbst. Rot oder G = Geldfluss; Grün oder D = Dienstleistung. Die Pfeilspitze zeigt, wer etwas erhält. Keine Geldbeträge, Waren oder Geschenke einzeichnen. 4 Punkte.';
};
const gsPaperFeelings=renderFeelings;
renderFeelings=function(b){
 gsPaperFeelings(b);
 const intro=b.querySelector('p');
 if(intro)intro.textContent='Je ein Kind pro Gruppe notiert das Gefühl auf einem leeren Blatt. Die darstellende Person rät nicht. Geheimkarte nur ihr auf dem Lehrpersonen-Laptop zeigen.';
};
const gsPaperPrep=renderMiniPrep;
renderMiniPrep=function(){
 gsPaperPrep();
 const b=$('miniPrepBody'),intro=b.querySelector('p');
 if(intro)intro.textContent='Pro Gruppe: leere Blätter, Bleistifte und 20 gleiche Spielkarten. Rote und grüne Stifte sind optional: G = Geld, D = Dienstleistung. Geheimkarten auf dem Lehrpersonen-Laptop; Fragen auf dem Beamer. Kopfhörer und lokale Lieder für Runde 12. Kein Druck nötig.';
 for(const btn of b.querySelectorAll('button'))if(btn.textContent.startsWith('Drucken:')||btn.textContent==='Lösungsblatt drucken')btn.textContent='Optional: '+btn.textContent;
};
// End blank-paper mode.
const gsLocalBody=renderMiniBody;renderMiniBody=function(){if(host&&mini?.def.kind==='digital'){ $('miniBody').replaceChildren(miniEl('p','Warte auf zentrale Aufgabenverwaltung …'));return}return gsLocalBody()};
async function tick(){
 if(stopped||working||gsDigitalBusy)return;working=true;
 try{
  if(host){
   offerReadyItem();
   const s=capture(),isStable=stable(s),forSave=copy(s);if(isStable)delete forSave.decision;
   // Do not repeat payouts after reconnect. An unfinished minigame restarts locally.
   const sig=JSON.stringify(s),ss=JSON.stringify(forSave);
   if(channel)channel.postMessage({id,s:publicSnapshot(s)});
   if(sig!==lastSent||isStable&&ss!==lastSave){
    if(isStable&&decision?.title==='Item einsetzen?'){ // checkpoint without optional request, then publish it for the group
      if(ss!==lastSave){const r=await api({action:'publish',id,revision,state:forSave,stable:true});revision=r.revision;lastSave=ss;}
      const r=await api({action:'publish',id,revision,state:s,stable:false});revision=r.revision;
    }else{const r=await api({action:'publish',id,revision,state:s,stable:isStable});revision=r.revision;if(isStable)lastSave=ss;if(r.finished){stopped=true;badge.textContent='Partie archiviert';return;}}
    lastSent=sig;
   }
   const x=await api();if(x.game?.id!==id||x.game.revision!==revision)throw Error('Spielstand wurde in einem anderen Fenster geändert.');
   await gsDigitalRefresh();requestPanel(x.game.request);badge.textContent='Flamingo · verbunden · v'+revision;
  }else{
   const x=await api();if(x.game?.id!==id)throw Error('Die Partie ist nicht mehr verfügbar.');
   if(x.game.revision!==revision){restore(publicSnapshot(x.game.state),null);revision=x.game.revision;}
   badge.textContent='Beamer · '+(x.game.status==='finished'?'Partie beendet':'verbunden');
   if(x.game.status==='finished')stopped=true;
  }
 }catch(e){fail(e)}finally{working=false}
}
async function start(){
 try{
  const x=await api();if(x.game?.id!==id||(!scoped&&x.game.own!==null))throw Error('Keine berechtigte Flamingo-Sitzung.');
  config=x.game;if(String(config.title||'').startsWith('Mathe-Safari (4 Runden)')){if(config.animals.length!==4)throw Error('Der Mathe-Test benötigt genau vier Gruppen.');enableMathMode();}revision=config.revision;const s=config.state;checkpoint=s.checkpoint;
  if(host&&config.status==='finished'){block('Die Partie ist bereits abgeschlossen.',false);return;}
  // All group changes stay in the authenticated lobby.
  for(const key of ['btnGameMode','btnReset','btnApplyGroups','groupCount','groupChoices','btnMove','targetSelect','btnGate','btnBridge']){const e=$(key);if(e){e.hidden=true;e.disabled=true;}}
  if(host){const incomplete=checkpoint&&(['moving','finale'].includes(s.phase)||s.decision&&s.decision.title!=='Item einsetzen?');if(incomplete&&!confirm('Der letzte Zug war noch nicht vollständig abgeschlossen. Möchtest du den letzten bestätigten Speicherpunkt laden?')){block('Spielstart abgebrochen. Der gespeicherte Stand bleibt erhalten.');return;}restore(checkpoint||s,config.counts,true);}
  else{
   document.body.classList.add('gs-beamer');restore(publicSnapshot(s),null,true);
   const css=document.createElement('style');css.textContent='.turnDock,#roundPanel,#miniPrep,#miniStart,#miniPause,#miniFinish,#miniPrint,#miniChilds,#btnMenu,#btnRestore,#btnReset,.sidebar,.hud{display:none!important}.teamstrip{pointer-events:none!important}.viewer-wrap{pointer-events:none!important}';document.head.append(css);
   document.addEventListener('keydown',e=>{e.stopImmediatePropagation();if(e.key.toLowerCase()==='f'&&!document.fullscreenElement)document.documentElement.requestFullscreen?.()},true);
   if(channel)channel.onmessage=e=>{if(e.data?.id!==id||stopped)return;if(e.data.project)gsProjectApply(e.data.project);if(e.data.fx&&Number.isInteger(e.data.fx.k)&&e.data.fx.k>=0&&e.data.fx.k<10)gsItemFX(e.data.fx.k,teams[e.data.fx.team]);if(e.data.opening){const o=e.data.opening;if(o.which==='gate')animateGate(o.open);else if(o.which==='bridge')animateBridge(o.open);}if(e.data.s)restore(publicSnapshot(e.data.s),null);};
   overview();
  }
  displayControls();if(host){await tick();if(stopped)return;}blocker.style.display='none';setInterval(tick,host?1200:2000);if(host&&channel){setInterval(gsProjectSend,180);setInterval(()=>{gsProjectSignature='';gsProjectSend()},2000);}if(host&&channel)setInterval(()=>{if(!stopped&&state.moving)channel.postMessage({id,s:publicSnapshot(capture())});},120);
 }catch(e){fail(e)}
}
start();
})();