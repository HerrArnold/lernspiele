/* LernSafari Advent 2026: statische Challenges, 07:45 Europe/Zurich; keine D1-Abfrage zum Öffnen. */
'use strict';
(function(root){
 const ITEMS=[
 ['Drei Glücksmomente','Schreibe drei Dinge auf, für die du dankbar bist. Auch kleine Dinge zählen.'],
 ['Ein Kompliment verschenken','Schreibe einem Kind aus deiner Klasse ein nettes Kompliment auf einen Zettel. Schenke ihm den Zettel.'],
 ['Ein neuer Pausenfreund','Verbringe heute einen Teil der Pause mit jemandem, mit dem du sonst selten spielst.'],
 ['Ein heimlicher Helfer','Erledige heute eine kleine gute Tat im Schulzimmer, ohne dass dich jemand darum bittet.'],
 ['Ein Bild verschenken','Zeichne ein schönes Bild und verschenke es an jemanden, dem du eine Freude machen möchtest.'],
 ['Ein lieber Gruss','Rufe jemanden an oder schicke mit Hilfe einer erwachsenen Person einen lieben Gruss.'],
 ['Drei Wünsche für unsere Klasse','Schreibe drei Dinge auf, die du dir für unsere Klasse oder unsere Schule wünschst.'],
 ['Jemanden ermutigen','Achte auf jemanden, dem etwas schwerfällt. Sage etwas Nettes, das Mut macht.'],
 ['Eine kleine Auszeit','Nimm dir zehn Minuten nur für dich. Lies, zeichne oder mache etwas, das dir guttut.'],
 ['Danke sagen','Bedanke dich bei einer Person in der Schule, die dir hilft. Sage, wofür du dankbar bist.'],
 ['Das Glück weitergeben','Überlege dir drei Dinge, die dich glücklich machen. Tausche dich mit einem anderen Kind aus.'],
 ['Die Überraschungshilfe','Übernimm zu Hause freiwillig eine kleine Aufgabe, zum Beispiel den Tisch decken.'],
 ['Ein schöner Moment','Erinnere dich an einen besonders schönen Moment dieses Jahres. Male ihn oder erzähle davon.'],
 ['Mein Vorsatz fürs neue Jahr','Überlege dir eine Sache, die du im neuen Jahr lernen oder ausprobieren möchtest.'],
 ['Ein lieber Brief','Schreibe einer Person einen kurzen Brief. Was schätzt du an ihr?'],
 ['Meine Superkraft','Schreibe etwas auf, das du besonders gut kannst. Wie könntest du damit jemandem helfen?'],
 ['Gemeinsam statt allein','Lade jemanden zum Mitspielen ein. Achte darauf, dass niemand ausgeschlossen wird.'],
 ['Unser schönster Klassenmoment','Denke an eine schöne Erinnerung mit deiner Klasse. Teile sie mit jemandem.'],
 ['Ein Lichtblick für jemanden','Mache einer Person eine kleine Freude: mit deiner Zeit, deiner Hilfe oder lieben Worten.'],
 ['Weihnachtswörter sammeln','Suche fünf Wörter, die für dich zur Weihnachtszeit gehören. Schreibe oder male sie auf.'],
 ['Einmal richtig zuhören','Nimm dir Zeit für eine Person. Höre zu und stelle eine interessierte Frage.'],
 ['Mein Wunsch für die Welt','Überlege dir einen Wunsch, der die Welt schöner machen würde. Male oder schreibe ihn auf.'],
 ['Jemanden zum Lachen bringen','Erzähle jemandem einen lustigen Witz oder bringe die Person freundlich zum Lächeln.'],
 ['Weihnachtsfreude verschenken','Schenke jemandem etwas, das nichts kostet: ein liebes Wort, Hilfe oder gemeinsame Zeit.']
 ];
 // 1–18: genau ein Klassen-Tier pro Datum. 19–23: Landschaft. 24: grosses Weihnachtstürchen.
 const ANIMALS=['Chamäleon','Elefant','Eidechse','Honigdachs','Antilope','Doktorfisch','Libelle','Leopard','Maki','Mandrill','Nektarvogel','Nilpferd','Nashorn','Okapi','Rochen','Seepferdchen','Gorilla','Flamingo'];
 const ANIMAL_DATES=Array.from({length:18},(_,i)=>i+1);
 // Prozent-Koordinaten auf dem hochgeladenen Weihnachts-Klassenbild (1585 × 992).
 const COORDS=[
 [92,77],  // 1 Chamäleon – grün rechts
 [40,74],  // 2 Elefant
 [86,83],  // 3 Eidechse – braun unter dem Leoparden
 [58,76],  // 4 Honigdachs
 [69,67],  // 5 Antilope
 [27,92],  // 6 Doktorfisch
 [27,17],  // 7 Libelle
 [77,75],  // 8 Leopard
 [87,41],  // 9 Maki
 [8,69],   // 10 Mandrill
 [47,20],  // 11 Nektarvogel
 [20,53],  // 12 Nilpferd
 [87,58],  // 13 Nashorn
 [14,36],  // 14 Okapi
 [57,94],  // 15 Rochen
 [15,92],  // 16 Seepferdchen
 [23,71],  // 17 Gorilla
 [74,20]   // 18 Flamingo
 ];
 const LANDSCAPE={
  19:[4,92],  // Geschenk links
  20:[93,94], // Geschenk rechts
  21:[9,15],  // Himmel links
  22:[92,16], // Himmel rechts
  23:[49,89]  // Wasser
 };
 const SPECIAL_24={x:50,y:53,name:'Hakuna Matata'};
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
 // The class picture is still being located. Using only verified existing asset as fallback.
 const HERO='assets/klassenbild-weihnachten.webp';
 const FALLBACK='assets/baobab.jpg';
 function nowSwiss(date=new Date()){
   const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Zurich',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date).filter(x=>x.type!=='literal').map(x=>[x.type,Number(x.value)]));
   return parts;
 }
 function unlocked(n,date=new Date()){
   if(!Number.isInteger(n)||n<1||n>24)return false;
   const p=nowSwiss(date);
   // 1. Dezember einmalig erst ab 08:20, danach alle Tage ab 00:00 (Europe/Zurich).
   if(p.year>2026)return true;
   if(p.year<2026||p.month<12)return false;
   if(p.month>12)return true;
   if(p.day<n)return false;
   if(n!==1||p.day>1)return true;
   return p.hour>8||(p.hour===8&&p.minute>=20);
 }
 function mount(host){
   if(!host)return;
   let openDay=0,photo=null,preview=false,secretClicks=0,secretClickStart=0;
   host.innerHTML='<section class="ls-advent"><header class="ls-advent-head"><h2>🎄 24 kleine Taten, die Freude machen</h2><p>Jeden Tag wartet eine kleine Überraschung auf dich. Du musst nichts abgeben: Eine gute Tat ist schon genug.</p></header><div class="ls-advent-board"><img id="ls-advent-landscape" alt="Weihnachtliche Safari mit den Klassentieren" src="'+HERO+'" draggable="false"><div class="ls-advent-doors" id="ls-advent-doors"></div></div><div class="ls-advent-actions"><button id="ls-advent-photo-toggle" type="button" aria-pressed="false">🖼️ Bild ohne Türchen anschauen</button></div><p class="ls-advent-notice" id="ls-advent-notice">Die Türchen öffnen sich nach dem Adventsdatum.</p><section id="ls-advent-challenge" class="ls-advent-challenge" hidden></section></section>';
   const scene=host.querySelector('#ls-advent-landscape');scene.onerror=()=>{if(!scene.dataset.fallback){scene.dataset.fallback='1';scene.src=FALLBACK;scene.alt='Safari-Landschaft. Das Weihnachts-Klassenbild wird noch ergänzt.';}};
   const doors=host.querySelector('#ls-advent-doors'), challenge=host.querySelector('#ls-advent-challenge');
   const pictureSwitch=host.querySelector('#ls-advent-photo-toggle');
   pictureSwitch.onclick=()=>{
     const hidden=host.classList.toggle('ls-advent-photo-only');
     pictureSwitch.textContent=hidden?'🎁 Türchen wieder anzeigen':'🖼️ Bild ohne Türchen anschauen';
     pictureSwitch.setAttribute('aria-pressed',String(hidden));
   };
   const introTitle=host.querySelector('.ls-advent-head h2');
   // Five clicks on heading, then verified Flamingo session and preview code.
   async function requestPreview(){
     let token='';try{token=sessionStorage.getItem('lernsafari-admin-token-v2')||'';}catch(_){}
     if(!token)return;
     const backend=String(window.LERNSAFARI_BACKEND_URL||'').replace(new RegExp('/+$'),'');
     if(!backend.startsWith('https://'))return;
     try{
       const result=await fetch(backend+'/admin-session',{headers:{'X-Safari-Admin':token},cache:'no-store'});
       if(!result.ok)return;
     }catch(_){return;}
     const code=window.prompt('Flamingo-Vorschau: Geheimcode eingeben');
     if(code===null)return;
     if(code.trim()!=='6208'){window.alert('Der Vorschau-Code stimmt nicht.');return;}
     preview=true;refresh();
     host.querySelector('.ls-advent-notice').textContent='🦩 Flamingo-Vorschau aktiv: Alle Türchen ansehen, ohne sie für Kinder freizuschalten.';
     if(!host.querySelector('#ls-advent-preview-exit')){
       const exit=document.createElement('button');exit.id='ls-advent-preview-exit';exit.type='button';
       exit.textContent='Vorschau beenden';exit.className='ls-advent-preview-exit';
       exit.onclick=()=>{preview=false;openDay=0;challenge.hidden=true;exit.remove();refresh();};
       host.querySelector('.ls-advent-head').append(exit);
     }
   }
   introTitle.addEventListener('click',()=>{
     const stamp=Date.now();
     if(stamp-secretClickStart>7000)secretClicks=0;
     secretClickStart=stamp;
     if(++secretClicks>=5){secretClicks=0;requestPreview();}
   });
   const positions={};ANIMAL_DATES.forEach((day,i)=>positions[day]={x:COORDS[i][0],y:COORDS[i][1],name:ANIMALS[i]});for(const [d,p] of Object.entries(LANDSCAPE))positions[+d]={x:p[0],y:p[1],name:'Landschaft'};positions[24]=SPECIAL_24;
   function isTodayDoor(n,date=new Date()){
     const p=nowSwiss(date);
     return p.year===2026&&p.month===12&&p.day===n&&unlocked(n,date);
   }
   function refresh(){
      if(!host.isConnected)return;
      doors.innerHTML=Array.from({length:24},(_,i)=>{const n=i+1,p=positions[n],ok=preview||unlocked(n);return '<button type="button" class="ls-advent-door '+(ok?'is-open':'is-locked')+(n>=19&&n<=23?' is-landscape':'')+(n===24?' is-special':'')+(isTodayDoor(n)?' is-today':'')+'" style="left:'+p.x+'%;top:'+p.y+'%" data-day="'+n+'" aria-label="Türchen '+n+(ok?' öffnen':' ist noch verschlossen')+'" title="'+n+'. Dezember – '+esc(p.name)+'" '+(ok?'':'disabled')+'><span>'+n+'</span>'+(ok?'':'<span class="ls-advent-lock" aria-hidden="true">🔒</span>')+'</button>'}).join('');
      const p=nowSwiss();
      const currentDay=p.year===2026&&p.month===12?p.day:0;
      const todayOpen=currentDay>=1&&currentDay<=24&&unlocked(currentDay);
      const text=p.year<2026||(p.year===2026&&(p.month<12||(p.month===12&&p.day===1&&!unlocked(1))))
        ?'Das Türchen Nummer 1 öffnet sich bald.'
        :todayOpen?'Heute kannst du das Türchen '+currentDay+' öffnen.'
        :p.year===2026&&p.month===12&&p.day>24?'Alle 24 Türchen sind jetzt geöffnet.':'Entdecke die Advents-Challenges!';
      host.querySelector('#ls-advent-notice').textContent=preview?'🦩 Flamingo-Vorschau aktiv: Du kannst alle Türchen anschauen.':text;
      if(openDay&&!preview&&!unlocked(openDay)){challenge.hidden=true;openDay=0;}
   }
   function show(n){
      if(!preview&&!unlocked(n))return;
      openDay=n;photo=null;const [title,desc]=ITEMS[n-1];
      challenge.hidden=false;
      challenge.innerHTML='<div class="ls-advent-challenge-top"><div><small>Türchen '+n+' · Dezember 2026</small><h3>'+esc(title)+'</h3></div><button type="button" id="ls-advent-close" aria-label="Türchen schliessen">✕</button></div><p class="ls-advent-task">'+esc(desc)+'</p><p class="ls-advent-voluntary">🌟 Du darfst die Challenge einfach machen. Du musst nichts schreiben oder hochladen.</p><div class="ls-advent-answer"><label for="ls-advent-text">Wenn du möchtest, kannst du etwas dazu schreiben:</label><textarea maxlength="1000" rows="4" id="ls-advent-text" placeholder="Meine Gedanken zur Challenge …"></textarea><label for="ls-advent-file">Oder ein Bild hochladen (freiwillig):</label><input id="ls-advent-file" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif"><div id="ls-advent-preview" aria-live="polite"></div><button type="button" id="ls-advent-send" disabled>Mit Herrn Arnold teilen</button><p class="ls-advent-info" role="status">Das Teilen wird erst aktiviert, wenn die geschützte Übermittlung an Herrn Arnold eingerichtet ist. Deine Eingabe wird bis dahin nicht verschickt.</p></div>';
      if(preview&&!unlocked(n)){
        const info=challenge.querySelector('.ls-advent-info');
        info.textContent='Nur Vorschau: Dieses Türchen ist für Kinder noch gesperrt. Es können keine Beiträge geteilt werden.';
        challenge.querySelector('#ls-advent-send').dataset.previewOnly='1';
      }
      challenge.querySelector('#ls-advent-close').onclick=()=>{challenge.hidden=true;openDay=0};
      challenge.querySelector('#ls-advent-file').onchange=e=>{photo=e.target.files?.[0]||null;const preview=challenge.querySelector('#ls-advent-preview');preview.textContent=photo?'Gewähltes Bild: '+photo.name:'';if(photo&&photo.size>8*1024*1024)preview.textContent='Bitte wähle ein Bild unter 8 MB.';};
      challenge.scrollIntoView({block:'nearest',behavior:'smooth'});
   }
   doors.addEventListener('click',e=>{const b=e.target.closest('[data-day]');if(b)show(Number(b.dataset.day));});
   refresh();const interval=setInterval(refresh,10000);const onVisible=()=>{if(!document.hidden)refresh()};document.addEventListener('visibilitychange',onVisible);
   const observer=new MutationObserver(()=>{if(!host.isConnected){clearInterval(interval);document.removeEventListener('visibilitychange',onVisible);observer.disconnect();}});observer.observe(document.body,{childList:true,subtree:true});
 }
 root.LernSafariAdvent={mount,unlocked,nowSwiss,days:ITEMS,landscapeDays:[19,20,21,22,23]};
})(window);
