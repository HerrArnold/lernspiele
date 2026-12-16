(()=>{'use strict';
const animals=['Stachelschwein','Schuppentier','Python','Afrikanischer Wildhund','Galago','Erdferkel','Büffel','Krokodil','Strauss','Sekretärvogel'];
const el=(tag,txt,cls)=>{const x=document.createElement(tag);if(txt!==undefined)x.textContent=txt;if(cls)x.className=cls;return x};
function mount(root,role,options={}){
 const archiveOnly=options.archiveOnly===true;
 const teacher=role==='cloudflare-admin',child=role==='cloudflare-child';let data=null,draft=null,dirty=false,busy=false,joined='',lastPresence=0,timer=null,renderKey='',stopped=false;
 root.replaceChildren();root.classList.add('gs-lobby');if(teacher)root.classList.add('gs-teacher');
 const title=el('h2',archiveOnly?'Safari-Abenteuer':'Spiel: Die grosse Safari'),intro=el('p',archiveOnly?'Hier findest du die Ergebnisse unserer vergangenen Safari-Abenteuer.':teacher?'Bereite das gemeinsame Abenteuer vor.':'Willkommen beim gemeinsamen Safari-Abenteuer!'),status=el('p','Verbindung wird geprüft …','gs-status'),body=el('div',undefined,'gs-body');
 status.setAttribute('role','status');root.append(title,intro,status,body);
 if(!teacher&&!child){status.textContent='Bitte zuerst mit deinem Tierkonto oder als Flamingo anmelden.';return;}
 async function api(payload,path='/safari-party'){
  const token=teacher?sessionStorage.getItem('lernsafari-admin-token-v2'):(localStorage.getItem('lernsafari-token-v1')||sessionStorage.getItem('lernsafari-token-v1'));
  if(!token)throw Error('Bitte erneut anmelden.');
  const base=String(window.LERNSAFARI_BACKEND_URL||'').replace(/\/+$/,'');
  if(!base.startsWith('https://'))throw Error('Serveradresse fehlt.');
  const headers={Accept:'application/json'};
  if(teacher)headers['X-Safari-Admin']=token;else headers.Authorization='Bearer '+token;
  if(payload)headers['Content-Type']='application/json';
  const res=await fetch(base+path,{method:payload?'POST':'GET',headers,body:payload?JSON.stringify(payload):undefined,cache:'no-store'});
  const x=await res.json();if(!res.ok)throw Error(x.error||'Serverfehler');return x;
 }
 function button(label,fn,parent=body,disabled=false){const b=el('button',label,'gs-btn');b.type='button';b.disabled=disabled;b.onclick=fn;parent.append(b);return b}
 function select(options,value,onchange){const s=el('select');for(const [v,n] of options){const o=el('option',n);o.value=String(v);s.append(o)}s.value=String(value);s.onchange=()=>onchange(s.value);return s}
 function updateStatus(message){status.textContent=message;}
 async function action(p){if(busy||stopped)return;busy=true;try{const x=await api(p);data=x;if(p.action==='join'){joined=p.id;lastPresence=Date.now();}dirty=false;draft=null;renderKey='';render();updateStatus('Verbunden.');}catch(e){updateStatus(e.message+' – bei Bedarf aktualisieren.');}finally{busy=false}}
 async function poll(){if(stopped||busy)return;if(!root.isConnected){stopped=true;clearInterval(timer);return;}if(root.closest('[hidden]'))return;busy=true;
  try{if(archiveOnly){data=await api();render();updateStatus('Verbunden.');return;}let x=await api(!teacher&&joined&&Date.now()-lastPresence>12000&&data?.game?.id===joined&&(data.game.status==='lobby'||data.game.own!==null)?{action:'join',id:joined}:undefined);
   if(!teacher&&x.game?.status==='running'&&x.game.own!==null&&joined!==x.game.id){x=await api({action:'join',id:x.game.id});joined=x.game.id}
   if(!x.game||x.game.id!==joined)joined='';else if(Date.now()-lastPresence>12000)lastPresence=Date.now();if(!teacher&&x.game?.status==='running'&&x.game.own!==null){const sync=await api(undefined,'/safari-party-sync');x.sync=sync.game;}data=x;render();updateStatus('Verbunden.');
  }catch(e){if(joined){joined='';}updateStatus('Verbindung: '+e.message);}finally{busy=false}
 }
 function render(force=false){
  if(!data)return;const g=data.game;
  if(!g||g.status!=='lobby'||!teacher){draft=null;dirty=false}
  if(teacher&&g?.status==='lobby'&&(!draft||(!dirty&&draft.revision!==g.revision)))draft={id:g.id,revision:g.revision,animals:g.animals.slice(),members:{...g.members}};
  if(dirty&&!force){status.textContent='Ungespeicherte Änderungen';return}
  const key=JSON.stringify([g,data.history,data.roster,joined,draft,data.sync]);
  if(!force&&key===renderKey)return;renderKey=key;const openItems=[...body.querySelectorAll('.gs-slot details')].map(e=>e.open);body.replaceChildren();
  if(!archiveOnly){
  const card=el('section',undefined,'gs-card');body.append(card);
  if(!g){card.append(el('h3','Aktuell keine offene Partie'));
   if(teacher){const input=el('input');input.type='text';input.maxLength=80;input.value='Die grosse Safari';input.setAttribute('aria-label','Name der Partie');card.append(input);button('Neue Partie erstellen',()=>action({action:'create',title:input.value}),card);button('Mathe-Safari · 4 Runden',()=>action({action:'create',title:'Mathe-Safari (4 Runden)'}),card)}
   else card.append(el('p','Der Flamingo kann ein neues Abenteuer eröffnen.'));
  }else{
   card.append(el('h3',g.title),el('p',g.status==='lobby'?'Lobby offen – Gruppen werden vorbereitet.':'Partie gestartet · Runde '+(g.round||1)));
   if(teacher&&g.status==='lobby'){
    const edit=()=>{dirty=true;render(true);updateStatus('Ungespeicherte Änderungen')};
    const mathMode=String(g.title||'').startsWith('Mathe-Safari (4 Runden)');if(mathMode&&draft.animals.length!==4){while(draft.animals.length<4)draft.animals.push(animals.find(a=>!draft.animals.includes(a)));draft.animals.length=4;for(const id of Object.keys(draft.members))if(draft.members[id]>=4)delete draft.members[id];}const count=el('label','Anzahl Gruppen ');count.append(select((mathMode?[4]:[4,5,6,7,8]).map(n=>[n,n]),draft.animals.length,v=>{const n=+v;while(draft.animals.length<n)draft.animals.push(animals.find(a=>!draft.animals.includes(a)));draft.animals.length=n;for(const id of Object.keys(draft.members))if(draft.members[id]>=n)delete draft.members[id];edit()}));card.append(count);
    const grid=el('div',undefined,'gs-team-grid');card.append(grid);
    draft.animals.forEach((animal,i)=>{const t=el('div',undefined,'gs-team');t.append(el('strong','Gruppe '+(i+1)),select(animals.filter(a=>a===animal||!draft.animals.includes(a)).map(a=>[a,a]),animal,v=>{draft.animals[i]=v;edit()}));const ms=(data.roster||[]).filter(u=>draft.members[u.id]===i);t.append(el('p',ms.length?ms.map(u=>u.username).join(', '):'Noch kein Tierkonto'));grid.append(t)});
    card.append(el('h3','Tierkonten zuteilen'));
    const table=el('div',undefined,'gs-roster');card.append(table);
    (data.roster||[]).forEach(u=>{const row=el('label',undefined,'gs-row');row.append(el('span',u.username+((g.present||[]).includes(u.id)?' · verbunden':'')),select([['','Nicht teilnehmen'],...draft.animals.map((a,i)=>[i,'Gruppe '+(i+1)+' – '+a])],draft.members[u.id]??'',v=>{if(v==='')delete draft.members[u.id];else draft.members[u.id]=+v;edit()}));table.append(row)});
    card.append(el('p',Object.keys(draft.members).length+' von '+(data.roster||[]).length+' Tierkonten zugeteilt.'));
    const payload=actionName=>({action:actionName,id:draft.id,revision:draft.revision,animals:draft.animals,members:draft.members});
    button('Gruppenzuteilung speichern',()=>action(payload('save')),card);
    button('Änderungen verwerfen / neu laden',()=>{dirty=false;draft=null;renderKey='';poll()},card);
    const missing=draft.animals.filter((_,i)=>!Object.values(draft.members).includes(i));if(missing.length)card.append(el('p','Noch ohne Tierkonto: '+missing.join(', '),'gs-start-hint'));
    button('Partie starten',()=>{if(confirm('Gruppenzuteilung festschreiben und Partie starten?'))action(payload('start'))},card,draft.animals.some((_,i)=>!Object.values(draft.members).includes(i)));
   }else if(teacher){
    const grid=el('div',undefined,'gs-team-grid');card.append(grid);
    (g.state?.teams||[]).forEach(t=>{const x=el('div',undefined,'gs-team');x.append(el('strong',t.animal),el('p','Sterne: '+t.stars+' · Münzen: '+t.coins),el('p',(data.roster||[]).filter(u=>g.members[u.id]===t.id).map(u=>u.username).join(', ')));grid.append(x)});
    card.append(el('p','Die Partie ist zentral gespeichert. Öffne zuerst die Beameransicht in einem neuen Tab. Verschiebe diesen auf den Beamer und starte die Spielleitung hier. Entwicklungsstand: Minispiele werden noch lokal durch den Flamingo gesteuert.'));
    const testBackend=String(window.LERNSAFARI_BACKEND_URL||'').replace(/\/+$/,'')==='https://lernsafari-api-test-v34.ergohd02.workers.dev';
    const url=mode=>'grosse-safari/world.html?v=20261216-board3&mode='+mode+'&id='+encodeURIComponent(g.id)+(testBackend?'&env=test':'');
    button('Spielleitung in diesem Tab öffnen',()=>location.assign(url('host')),card);
    button('Beameransicht in neuem Tab öffnen',()=>{if(!window.open(url('beamer'),'gs-beamer-'+g.id))updateStatus('Bitte Pop-ups für diese Seite erlauben.');},card);
   }else if(g.status==='lobby'){
    if(joined!==g.id)button('Spiel beitreten',()=>action({action:'join',id:g.id}),card);
    card.append(el('p',g.own===null?'Du wartest auf die Gruppenzuteilung durch den Flamingo.':'Deine Gruppe: '+g.animals[g.own]),el('p',joined===g.id?'Du bist verbunden. Warte auf den Spielstart.':'Tritt der Lobby bei.'));
   }else if(g.own===null)card.append(el('p','Du nimmst an dieser Partie nicht teil.'));
   else{
    const synced=data.sync?.state,t=synced?.team||g.team;
    card.classList.add('gs-player');card.replaceChildren();
    const round=el('div','RUNDE '+(synced?.round||g.round||1)+(synced?.last?' · LETZTE RUNDE':''),'gs-round');card.append(round);
    const hero=el('div',undefined,'gs-hero');const portrait=el('img');portrait.alt=g.animals[g.own];portrait.dataset.gsAnimal=g.animals[g.own];hero.append(portrait,el('span','GRUPPE '+(g.own+1)),el('h3',g.animals[g.own]));card.append(hero);
    const stats=el('div',undefined,'gs-stats');for(const [icon,value,label] of [['★',t?.stars??0,'Sterne'],['🪙',t?.coins??10,'Münzen'],['📍',t?.node||'Start','Position']]){const tile=el('div');tile.append(el('span',icon,'gs-stat-icon'),el('strong',String(value)),el('small',label));stats.append(tile)}card.append(stats);
    const bag=t?.items||[];card.append(el('h3','Eure Item-Tasche · '+bag.length+'/3'));const slots=el('div',undefined,'gs-slots');
    for(let i=0;i<3;i++){const slot=el('div',undefined,'gs-slot');if(bag[i]!==undefined){const k=typeof bag[i]==='number'?bag[i]:bag[i].k;const img=el('img');img.dataset.gsItem=String(k);img.alt='';const info=el('details');info.open=!!openItems[i];const summary=el('summary','Item');summary.dataset.gsItemName=String(k);const desc=el('p');desc.dataset.gsItemDesc=String(k);info.append(summary,desc);slot.append(img,info)}else slot.append(el('strong','＋'),el('small','Freier Platz'));slots.append(slot)}card.append(slots);
    const active=synced?.activeTeam===g.own;const panel=el('section',undefined,'gs-action '+(active?'gs-active':'gs-wait'));const scene=synced?.scene,d=synced?.decision;
    panel.append(el('h3',scene?.title||d?.title||(active?'Ihr seid an der Reihe!':'Wartet kurz')));
    if(scene){const art=el('img');art.alt='';if(scene.kind==='shop'){const merchants=el('div',undefined,'gs-merchants');const magic=scene.title.includes('Rafiki');art.dataset.gsMerchant=magic?'Rafiki':'Timon';merchants.append(art);if(!magic){const pumbaa=el('img');pumbaa.alt='';pumbaa.dataset.gsMerchant='Pumbaa';merchants.append(pumbaa)}panel.append(merchants)}else{art.dataset.gsScene=scene.title;panel.append(art)}panel.append(el('p',scene.description))}else if(d?.title==='Ein Stern wartet auf euch!'){const star=el('img');star.alt='';star.dataset.gsScene=d.title;panel.append(star)}else if(!d)panel.append(el('p',synced?.phase==='minigame'?'Macht euch bereit!':active?'Würfelt mit dem grossen Würfel.':'Eine andere Gruppe ist dran.'));
    if(d){const r=data.sync?.request;if(r)panel.append(el('p','Ausgewählt: '+d.options[r.option_index]+' · Flamingo bestätigt.'));else d.options.forEach((label,i)=>{const choice=button(label,async()=>{if(busy)return;busy=true;try{const x=await api({action:'request',id:g.id,decision:d.id,option:i},'/safari-party-sync');data.sync=x.game;renderKey='';render();updateStatus('Anfrage gesendet.');}catch(e){updateStatus(e.message)}finally{busy=false}},panel);choice.dataset.gsChoice=label;});}card.append(panel);if(String(g.title||'').startsWith('Mathe-Safari (4 Runden)')&&synced?.phase==='minigame'&&synced.round>=1&&synced.round<=4){button('Mathe-Minispiel öffnen',()=>window.open('grosse-safari/math-test.html?round='+encodeURIComponent(synced.round)+'&team='+encodeURIComponent(g.own+1),'gs-math-'+g.id+'-'+synced.round),card);}
    if(scene?.kind==='shop'){const stock=(scene.title.includes('Rafiki')?[0,1,2,3]:[4,5,6,7]).filter(k=>k!==3||!synced.gateOpen||!synced.bridgeOpen);const goods=el('div',undefined,'gs-slots gs-shop-stock');for(const k of stock){const tile=el('div',undefined,'gs-slot');const image=el('img');image.dataset.gsItem=String(k);image.alt='';const label=el('strong');label.dataset.gsItemName=String(k);const desc=el('small');desc.dataset.gsItemDesc=String(k);const price=window.GrosseSafariArt?.prices[k];tile.append(image,label,el('b',price===undefined?'':'🪙 '+price),desc);if(price!==undefined&&t?.coins<price){tile.classList.add('gs-unaffordable');tile.append(el('small','Zu wenig Münzen'))}goods.append(tile)}card.append(goods);}
    window.GrosseSafariArt?.hydrate(card);
    if(joined!==g.id)button('Wieder verbinden',()=>action({action:'join',id:g.id}),card)
   }
   if(teacher)button('Partie abbrechen',()=>{if(confirm('Diese Partie wirklich abbrechen?'))action({action:'cancel',id:g.id,revision:g.revision})},card);
  }
  }
  if(!archiveOnly)return;
  const history=el('section',undefined,'gs-card');history.append(el('h3','Vergangene Abenteuer'));body.append(history);
  if(!(data.history||[]).length)history.append(el('p','Noch keine abgeschlossene Partie.'));
  for(const h of data.history||[]){const section=el('div',undefined,'gs-team');section.append(el('strong',h.title),el('p',h.finishedAt?new Date(h.finishedAt).toLocaleDateString('de-CH'):''));for(const t of h.results||[])section.append(el('p',t.rank+'. '+t.animal+' – '+t.stars+' Sterne'));history.append(section)}
 }
 timer=setInterval(poll,3000);poll();
}
window.LernSafariParty={mount};
})();