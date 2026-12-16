(()=>{'use strict';
const animals=['Stachelschwein','Schuppentier','Python','Afrikanischer Wildhund','Galago','Erdferkel','Büffel','Krokodil','Strauss','Sekretärvogel'];
const el=(tag,txt,cls)=>{const x=document.createElement(tag);if(txt!==undefined)x.textContent=txt;if(cls)x.className=cls;return x};
function mount(root,role,options={}){
 const archiveOnly=options.archiveOnly===true;
 const teacher=role==='cloudflare-admin',child=role==='cloudflare-child';let data=null,draft=null,dirty=false,busy=false,joined='',lastPresence=0,timer=null,renderKey='',stopped=false;
 root.replaceChildren();root.classList.add('gs-lobby');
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
  if(!force&&key===renderKey)return;renderKey=key;body.replaceChildren();
  if(!archiveOnly){
  const card=el('section',undefined,'gs-card');body.append(card);
  if(!g){card.append(el('h3','Aktuell keine offene Partie'));
   if(teacher){const input=el('input');input.type='text';input.maxLength=80;input.value='Die grosse Safari';input.setAttribute('aria-label','Name der Partie');card.append(input);button('Neue Partie erstellen',()=>action({action:'create',title:input.value}),card);button('Mathe-Safari · 4 Runden',()=>action({action:'create',title:'Mathe-Safari (4 Runden)'}),card)}
   else card.append(el('p','Der Flamingo kann ein neues Abenteuer eröffnen.'));
  }else{
   card.append(el('h3',g.title),el('p',g.status==='lobby'?'Lobby offen – Gruppen werden vorbereitet.':'Partie gestartet · Runde '+(g.round||1)));
   if(teacher&&g.status==='lobby'){
    const edit=()=>{dirty=true;render(true);updateStatus('Ungespeicherte Änderungen')};
    const mathMode=String(g.title||'').startsWith('Mathe-Safari (4 Runden)');if(mathMode){while(draft.animals.length<4)draft.animals.push(animals.find(a=>!draft.animals.includes(a)));draft.animals.length=4;for(const id of Object.keys(draft.members))if(draft.members[id]>=4)delete draft.members[id];}const count=el('label','Anzahl Gruppen ');count.append(select((mathMode?[4]:[4,5,6,7,8]).map(n=>[n,n]),draft.animals.length,v=>{const n=+v;while(draft.animals.length<n)draft.animals.push(animals.find(a=>!draft.animals.includes(a)));draft.animals.length=n;for(const id of Object.keys(draft.members))if(draft.members[id]>=n)delete draft.members[id];edit()}));card.append(count);
    const grid=el('div',undefined,'gs-team-grid');card.append(grid);
    draft.animals.forEach((animal,i)=>{const t=el('div',undefined,'gs-team');t.append(el('strong','Gruppe '+(i+1)),select(animals.filter(a=>a===animal||!draft.animals.includes(a)).map(a=>[a,a]),animal,v=>{draft.animals[i]=v;edit()}));const ms=(data.roster||[]).filter(u=>draft.members[u.id]===i);t.append(el('p',ms.length?ms.map(u=>u.username).join(', '):'Noch kein Tierkonto'));grid.append(t)});
    card.append(el('h3','Tierkonten zuteilen'));
    const table=el('div',undefined,'gs-roster');card.append(table);
    (data.roster||[]).forEach(u=>{const row=el('label',undefined,'gs-row');row.append(el('span',u.username+((g.present||[]).includes(u.id)?' · verbunden':'')),select([['','Nicht teilnehmen'],...draft.animals.map((a,i)=>[i,'Gruppe '+(i+1)+' – '+a])],draft.members[u.id]??'',v=>{if(v==='')delete draft.members[u.id];else draft.members[u.id]=+v;edit()}));table.append(row)});
    card.append(el('p',Object.keys(draft.members).length+' von '+(data.roster||[]).length+' Tierkonten zugeteilt.'));
    const payload=actionName=>({action:actionName,id:draft.id,revision:draft.revision,animals:draft.animals,members:draft.members});
    button('Gruppenzuteilung speichern',()=>action(payload('save')),card);
    button('Änderungen verwerfen / neu laden',()=>{dirty=false;draft=null;renderKey='';poll()},card);
    button('Partie starten',()=>{if(confirm('Gruppenzuteilung festschreiben und Partie starten?'))action(payload('start'))},card,draft.animals.some((_,i)=>!Object.values(draft.members).includes(i)));
   }else if(teacher){
    const grid=el('div',undefined,'gs-team-grid');card.append(grid);
    (g.state?.teams||[]).forEach(t=>{const x=el('div',undefined,'gs-team');x.append(el('strong',t.animal),el('p','Sterne: '+t.stars+' · Münzen: '+t.coins),el('p',(data.roster||[]).filter(u=>g.members[u.id]===t.id).map(u=>u.username).join(', ')));grid.append(x)});
    card.append(el('p','Die Partie ist zentral gespeichert. Öffne zuerst die Beameransicht in einem neuen Tab. Verschiebe diesen auf den Beamer und starte die Spielleitung hier. Entwicklungsstand: Minispiele werden noch lokal durch den Flamingo gesteuert.'));
    const testBackend=String(window.LERNSAFARI_BACKEND_URL||'').replace(/\/+$/,'')==='https://lernsafari-api-test-v34.ergohd02.workers.dev';
    const url=mode=>'grosse-safari/world.html?v=20261216-math1&mode='+mode+'&id='+encodeURIComponent(g.id)+(testBackend?'&env=test':'');
    button('Spielleitung in diesem Tab öffnen',()=>location.assign(url('host')),card);
    button('Beameransicht in neuem Tab öffnen',()=>{if(!window.open(url('beamer'),'gs-beamer-'+g.id))updateStatus('Bitte Pop-ups für diese Seite erlauben.');},card);
   }else if(g.status==='lobby'){
    if(joined!==g.id)button('Spiel beitreten',()=>action({action:'join',id:g.id}),card);
    card.append(el('p',g.own===null?'Du wartest auf die Gruppenzuteilung durch den Flamingo.':'Deine Gruppe: '+g.animals[g.own]),el('p',joined===g.id?'Du bist verbunden. Warte auf den Spielstart.':'Tritt der Lobby bei.'));
   }else if(g.own===null)card.append(el('p','Du nimmst an dieser Partie nicht teil.'));
   else{
    const synced=data.sync?.state,t=synced?.team||g.team;
    card.append(el('h3','Deine Gruppe: '+g.animals[g.own]),el('p','Runde '+(synced?.round||g.round||1)+(synced?.last?' · Letzte Runde':'')),el('p','Sterne: '+(t?.stars??0)+' · Münzen: '+(t?.coins??10)),el('p','Position: '+(t?.node||'Start')));
    const itemNames=['Rafikis Zauberstab','Rafikis Schutzblatt','Rafikis Kuddelmuddel-Zauber','Rafikis Zauberschlüssel','Pumbaas Turbo-Made','Timons Würfel-Wahnsinn','Pumbaas Goldkäfer','Timons Münz-Angel','Mufasas Sternensegen','Mufasas Sternenreise'];
    const bag=(t?.items||[]).map(i=>itemNames[typeof i==='number'?i:i.k]||'Item');
    card.append(el('h3','Deine Item-Tasche'),el('p',bag.length?bag.join(' · '):'Noch keine Items'),el('p','Freie Plätze: '+Math.max(0,3-bag.length)),el('p',synced?.activeTeam===g.own?'Ihr seid an der Reihe!':'Die anderen Gruppen sind dran.'));
    if(synced?.scene){const scene=el('div',undefined,'gs-team');scene.append(el('strong',synced.scene.title),el('p',synced.scene.description));card.append(scene);}else if(synced?.banner)card.append(el('p',synced.banner));
    if(String(g.title||'').startsWith('Mathe-Safari (4 Runden)')&&synced?.phase==='minigame'&&synced.round>=1&&synced.round<=4){button('Mathe-Minispiel öffnen',()=>window.open('grosse-safari/math-test.html?round='+encodeURIComponent(synced.round)+'&team='+encodeURIComponent(g.own+1),'gs-math-'+g.id+'-'+synced.round),card);}
    const d=synced?.decision;
    if(d){card.append(el('h3',d.title));const r=data.sync.request;if(r)card.append(el('p','Anfrage gesendet: '+d.options[r.option_index]+' – der Flamingo bestätigt.'));else d.options.forEach((label,i)=>button(label,async()=>{if(busy)return;busy=true;try{const x=await api({action:'request',id:g.id,decision:d.id,option:i},'/safari-party-sync');data.sync=x.game;renderKey='';render();updateStatus('Anfrage gesendet.');}catch(e){updateStatus(e.message)}finally{busy=false}},card));}
    else card.append(el('p',synced?.phase==='minigame'?'Minispiel: Warte auf die Anweisung der Spielleitung.':'Warte auf den nächsten Spielzug oder eine Entscheidung.'));
    if(joined!==g.id)button('Wieder verbinden',()=>action({action:'join',id:g.id}),card)
   }
   if(teacher)button('Partie abbrechen',()=>{if(confirm('Diese Partie wirklich abbrechen?'))action({action:'cancel',id:g.id,revision:g.revision})},card);
  }
  }
  const history=el('section',undefined,'gs-card');history.append(el('h3','Vergangene Abenteuer'));body.append(history);
  if(!(data.history||[]).length)history.append(el('p','Noch keine abgeschlossene Partie.'));
  for(const h of data.history||[]){const section=el('div',undefined,'gs-team');section.append(el('strong',h.title),el('p',h.finishedAt?new Date(h.finishedAt).toLocaleDateString('de-CH'):''));for(const t of h.results||[])section.append(el('p',t.rank+'. '+t.animal+' – '+t.stars+' Sterne'));history.append(section)}
 }
 timer=setInterval(poll,3000);poll();
}
window.LernSafariParty={mount};
})();