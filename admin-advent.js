/* Flamingo: private Advent replies, loaded only when opened by admin. */
'use strict';
(function(root){
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function mount({host,call}){
  if(!host)return {refresh:()=>{}};
  host.innerHTML='<section class="ls-advent-admin"><p>Nur du als Herr Arnold kannst die freiwillig geteilten Adventsbeiträge sehen. Für die Beiträge gilt keine Bewertungspflicht.</p><button type="button" class="pd-secondary" id="ls-advent-admin-load">Beiträge anzeigen / aktualisieren</button><div id="ls-advent-admin-results" role="status">Noch keine Beiträge geladen.</div></section>';
  const view=host.querySelector('#ls-advent-admin-results');const button=host.querySelector('#ls-advent-admin-load');let imageUrl=null;
  async function showPicture(user,day,target){
    if(imageUrl){URL.revokeObjectURL(imageUrl);imageUrl=null;}
    const adminToken=sessionStorage.getItem('lernsafari-admin-token-v2')||'';
    const base=String(root.LERNSAFARI_BACKEND_URL||'').replace(/\/+$/,'');
    if(!adminToken||!/^https:\/\//.test(base)){target.textContent='Bitte erneut als Flamingo anmelden.';return;}
    target.textContent='Bild wird geladen …';
    try{
      const response=await fetch(base+'/admin-advent-image?user_id='+encodeURIComponent(user)+'&day='+encodeURIComponent(day),{headers:{'X-Safari-Admin':adminToken},cache:'no-store'});
      if(!response.ok)throw Error('Bild konnte nicht geladen werden ('+response.status+')');
      const blob=await response.blob();imageUrl=URL.createObjectURL(blob);
      target.innerHTML='<img src="'+imageUrl+'" alt="Privat geteiltes Adventbild" class="ls-advent-admin-image">';
    }catch(e){target.textContent=e.message;}
  }
  async function refresh(){
    button.disabled=true;view.textContent='Beiträge werden geladen …';
    try{
      const data=await call('/admin-advent-shares',{admin:true});
      if(!data?.available||!Array.isArray(data.items))throw Error('Advent-Einsendungen sind im Worker noch nicht aktiviert.');
      if(!data.items.length){view.textContent='Noch keine Adventbeiträge erhalten.';return;}
      view.innerHTML='<p>'+data.items.length+' freiwillige Beiträge</p>'+data.items.map((x,i)=>'<article class="ls-advent-admin-item" data-index="'+i+'"><header><strong>'+esc(x.username)+' · Türchen '+Number(x.day)+'</strong><small>'+esc(String(x.submitted_at||'').slice(0,16).replace('T',' '))+'</small></header><p>'+esc(x.body||'(Nur ein Bild geteilt)')+'</p>'+(x.hasImage?'<button type="button" data-show-image="'+i+'" class="pd-secondary">Privates Bild ansehen</button><div class="ls-advent-admin-image-slot"></div>':'')+'<button type="button" data-remove="'+i+'" class="pd-secondary">Beitrag löschen</button></article>').join('');
      view.onclick=async e=>{
        const picture=e.target.closest('[data-show-image]');const remove=e.target.closest('[data-remove]');
        if(picture){const item=data.items[Number(picture.dataset.showImage)];const box=picture.closest('article').querySelector('.ls-advent-admin-image-slot');await showPicture(item.user_id,item.day,box);}
        if(remove){const item=data.items[Number(remove.dataset.remove)];if(!confirm('Beitrag von '+item.username+' (Türchen '+item.day+') wirklich löschen?'))return;try{await call('/admin-advent-shares',{admin:true,method:'DELETE',body:{user_id:item.user_id,day:item.day}});await refresh();}catch(e){view.insertAdjacentHTML('afterbegin','<p>'+esc(e.message)+'</p>')}}
      };
    }catch(e){view.textContent='Noch nicht verfügbar: '+e.message;}finally{button.disabled=false;}
  }
  button.onclick=refresh;
  return {refresh};
 }
 root.LernSafariAdventAdmin={mount};
})(window);
