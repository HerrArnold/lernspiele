/* Optional Advent submissions. Enabled after private Cloudflare Worker and R2 setup. */
'use strict';
(function(root){
 let available=false,checked=false;
 const ready=()=>available;
 async function checkBackend(){
   if(checked||!document.querySelector('.ls-advent-challenge #ls-advent-send'))return;
   checked=true;
   const base=String(root.LERNSAFARI_BACKEND_URL||'').replace(/\/+$/,'');
   if(!base.startsWith('https://'))return;
   try{const response=await fetch(base+'/advent-status',{cache:'no-store'});if(!response.ok)return;const state=await response.json();available=state.available===true;if(available)unlockButtons();}
   catch(_){} 
 }
 async function shrink(file){
  if(!file)return null;
  if(file.size>8*1024*1024)throw Error('Bild zu gross (maximal 8 MB auswählen).');
  const url=URL.createObjectURL(file);
  try{
   const img=new Image();img.src=url;await img.decode();
   const scale=Math.min(1,900/Math.max(img.naturalWidth,img.naturalHeight));
   const canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
   canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
   let blob;
   for(const q of [.70,.55,.42,.30,.20]){blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',q));if(blob&&blob.size<=150000)break;}
   if(!blob||blob.size>150000)throw Error('Foto konnte nicht genügend verkleinert werden.');
   const bytes=new Uint8Array(await blob.arrayBuffer());let binary='';
   for(let i=0;i<bytes.length;i+=30000)binary+=String.fromCharCode(...bytes.subarray(i,i+30000));
   return {mime:'image/jpeg',base64:btoa(binary)};
  }finally{URL.revokeObjectURL(url);}
 }
 function unlockButtons(){
   if(!ready())return;
   document.querySelectorAll('.ls-advent-challenge #ls-advent-send').forEach(b=>{
     const day=Number(b.closest('.ls-advent-challenge')?.querySelector('.ls-advent-challenge-top small')?.textContent.match(/Türchen\s+(\d+)/)?.[1]);
     const allowed=Number.isInteger(day)&&root.LernSafariAdvent?.unlocked(day)===true&&b.dataset.previewOnly!=='1';
     b.disabled=!allowed;
     if(allowed)b.title='Freiwillig und privat mit Herrn Arnold teilen';
   });
   document.querySelectorAll('.ls-advent-challenge .ls-advent-info').forEach(x=>{
     if(x.textContent.includes('erst aktiviert'))x.textContent='Nur Herr Arnold kann deinen freiwilligen Beitrag sehen. Du kannst ihn später aktualisieren.';
   });
 }
 async function submit(button){
   const host=button.closest('.ls-advent-challenge'),text=host.querySelector('#ls-advent-text')?.value.trim()||'';
   const file=host.querySelector('#ls-advent-file')?.files?.[0];
   const day=Number(host.querySelector('.ls-advent-challenge-top small')?.textContent.match(/Türchen\s+(\d+)/)?.[1]);
   const status=host.querySelector('.ls-advent-info');
   if(!root.LernSafariAdvent?.unlocked(day)||button.dataset.previewOnly==='1'){
     status.textContent='Dieses Türchen ist nur in der Flamingo-Vorschau geöffnet. Eine Einsendung ist nicht möglich.';
     return;
   }
   if(!text&&!file){status.textContent='Schreibe etwas oder füge ein Bild hinzu.';return;}
   const token=localStorage.getItem('lernsafari-token-v1')||'';
   const base=String(root.LERNSAFARI_BACKEND_URL||'').replace(new RegExp('/+$'),'');
   if(!token||!base.startsWith('https://')){status.textContent='Bitte melde dich mit deinem Tierkonto an.';return;}
   button.disabled=true;status.textContent='Dein Beitrag wird vorbereitet …';
   try{
     const image=await shrink(file);
     const response=await fetch(base+'/advent-share',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({day,text,image}),cache:'no-store'});
     const answer=await response.json().catch(()=>({}));
     if(!response.ok||!answer.ok)throw Error(answer.error||'Senden fehlgeschlagen.');
     status.textContent='✓ Privat an Herrn Arnold geschickt.';
     button.textContent='Beitrag aktualisieren';
   }catch(e){status.textContent='Nicht versendet: '+e.message;}
   finally{button.disabled=false;}
 }
 document.addEventListener('click',e=>{if(!ready())return;const button=e.target.closest('.ls-advent-challenge #ls-advent-send');if(button){e.preventDefault();submit(button);}});
 document.addEventListener('DOMContentLoaded',()=>{
   const observer=new MutationObserver(()=>{unlockButtons();checkBackend();});
   observer.observe(document.body,{childList:true,subtree:true});
   unlockButtons();
   checkBackend();
 });
})(window);