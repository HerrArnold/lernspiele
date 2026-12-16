/* Read original artwork without executing the offline game. */
(()=>{'use strict';
const names=['Rafikis Zauberstab','Rafikis Schutzblatt','Rafikis Kuddelmuddel-Zauber','Rafikis Zauberschlüssel','Pumbaas Turbo-Made','Timons Würfel-Wahnsinn','Pumbaas Goldkäfer','Timons Münz-Angel','Mufasas Sternensegen','Mufasas Sternenreise'];
const prices=[4,3,5,2,3,6,2,3,3,8];
const descriptions=['Nach dem echten Würfelwurf bis zu 2 Schritte hinzufügen oder abziehen (mindestens 1 Schritt).','Wehrt einen Münzverlust oder einen direkten negativen Item-Angriff ab. Maximal einmal pro Runde, zusätzlich zum aktiven Item.','Vor dem Würfeln mit einer berechtigten gegnerischen Gruppe den Standort tauschen. Keine Feldaktion beim Tausch.','An einer geschlossenen Abkürzung: kostenlos öffnen, danach für alle frei.','Vor dem Würfeln einsetzen: 2 zusätzliche Schritte.','Vor dem Würfeln einsetzen: zwei echte Würfelwürfe addieren.','Beim Landen auf einem blauen Feld: 8 statt 3 Münzen erhalten.','Vor dem Würfeln bis zu 5 Münzen von einer berechtigten gegnerischen Gruppe angeln.','Ab Runde 2: Der Stern kostet in diesem Zug nur 10 statt 15 Münzen.','Ab Runde 2 statt des Würfelns direkt zum Stern reisen; Stern separat für 15 Münzen kaufen. Danach Feldaktion und Zugende.'];
const events={'Safaris Münzfund':6,'Pumbaas Schatzfund':'Pumbaa','Wundertüte':2,'Geschenkezauber':'Rafiki','Freundschaft in der Savanne':'Timon','Mufasas Sternensegen':8,'Mufasas Sternenreise':9,'Hyänenalarm':'hyena','Nilpferds Schlammbad':'water','Pumbaas geheimer Vorrat':'Pumbaa','Regenzeit am Wasserloch':'water','Timons Safari-Duell':'Timon','Mufasas Ermutigung':8,'Gorillas Kraftakt':3,'Zazus Abkürzungsflug':9,'Rafikis Zaubergeschenk':'Rafiki','Mufasas Sternenwunder':8,'Ein Stern wartet auf euch!':8};
const part=i=>fetch(new URL('grosse-safari/world8/part'+String(i).padStart(2,'0')+'.txt',document.baseURI)).then(r=>{if(!r.ok)throw Error('Grafiken nicht verfügbar');return r.text()});
let loading=null,waterLoading=null;
const valid=x=>typeof x==='string'&&/^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(x);
function parse(s){
 const a=/const animalCatalog\s*=\s*(\[[\s\S]*?\]);/.exec(s);
 const b=/const itemArt\s*=\s*(\[[\s\S]*?\])\s*,\s*merchantArt\s*=\s*(\{[\s\S]*?\});/.exec(s);
 const h=/const eventHyena\s*=\s*'([^']+)'/.exec(s);
 if(!a||!b)throw Error('Originalgrafiken unvollständig');
 const animals=Object.fromEntries(JSON.parse(a[1]).filter(x=>valid(x.src)).map(x=>[x.name,x.src]));
 const items=JSON.parse(b[1]).map(x=>valid(x)?x:null),merchants=JSON.parse(b[2]);
 if(Object.keys(animals).length!==10||items.length!==10||items.some(x=>!x))throw Error('Originalgrafiken unvollständig');
 if(h&&valid(h[1]))merchants.hyena=h[1];
 return {animals,items,merchants};
}
function load(){if(!loading)loading=Promise.all(Array.from({length:9},(_,i)=>part(i+8))).then(p=>parse(p.join(''))).catch(e=>{loading=null;throw e});return loading}
function water(){if(!waterLoading)waterLoading=Promise.all(Array.from({length:9},(_,i)=>part(i))).then(p=>{const s=p.join('');const m=/"Grosse_Safari_Lern_Lagune\.png"\s*:\s*"([^"]+)"/.exec(s);return m&&valid(m[1])?m[1]:null}).catch(()=>null);return waterLoading}
function setImage(el,src){if(src&&valid(src))el.src=src;}
function hydrate(root){
 root.querySelectorAll('[data-gs-item-name]').forEach(e=>{e.textContent=names[+e.dataset.gsItemName]||'Item'});
 root.querySelectorAll('[data-gs-item-desc]').forEach(e=>{e.textContent=descriptions[+e.dataset.gsItemDesc]||''});
 load().then(a=>{
 if(!root.isConnected)return;
 root.querySelectorAll('[data-gs-animal]').forEach(e=>setImage(e,a.animals[e.dataset.gsAnimal]));
 root.querySelectorAll('[data-gs-item]').forEach(e=>setImage(e,a.items[+e.dataset.gsItem]));
 root.querySelectorAll('[data-gs-scene]').forEach(e=>{const title=e.dataset.gsScene,k=events[title]??(title.includes('Rafiki')&&title.includes('laden')?'Rafiki':title.includes('Basar')?'Timon':names.indexOf(title));if(k==='water')water().then(src=>setImage(e,src));else setImage(e,typeof k==='number'?a.items[k]:a.merchants[k]);});
 root.querySelectorAll('[data-gs-merchant]').forEach(e=>setImage(e,a.merchants[e.dataset.gsMerchant]));
 root.querySelectorAll('[data-gs-choice]').forEach(e=>{const label=e.dataset.gsChoice;const k=names.findIndex(n=>label.includes(n));if(k>=0&&!e.querySelector('img')){const img=document.createElement('img');img.alt='';setImage(img,a.items[k]);e.prepend(img);e.title=descriptions[k];}});
 delete root.dataset.gsArtUnavailable;
 }).catch(()=>{if(root.isConnected)root.dataset.gsArtUnavailable='true'});
}
window.GrosseSafariArt={hydrate,names,prices,descriptions};
})();