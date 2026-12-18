import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const bridge=readFileSync(new URL('../../grosse-safari/world-sync.js',import.meta.url),'utf8');
const part=readFileSync(new URL('../../grosse-safari/world8/part17.txt',import.meta.url),'utf8');
const qLine=part.match(/^const reportQA=.*;$/m)[0];
const code=bridge.slice(bridge.indexOf('// Blank-paper mode:'),bridge.indexOf('// End blank-paper mode.'));
const node=(tag,txt='',cls='')=>({tag,textContent:txt,className:cls,style:{},children:[],append(...c){this.children.push(...c)},querySelector(tag){return this.children.find(c=>c.tag===tag)},querySelectorAll(tag){return this.children.filter(c=>c.tag===tag)}});
const flatten=n=>[n.textContent,...n.children.flatMap(flatten)].join(' ');
function fixture(){
 const mini={};const ctx={mini,miniDefs:Array.from({length:12},()=>({rules:'Original'})),miniEl:node,reportText:'SECRET REPORT',button:(txt,fn)=>Object.assign(node('button',txt),{click:fn}),miniScoreInputs:(b,t,max)=>b.append(node('div',t+' '+max)),renderMiniBody(){},renderMarket(b){b.append(node('p','Vögel'),node('p','Arbeitsblatt drucken: alter Text'))},renderFeelings(b){b.append(node('p','Gefühl'))},renderMiniPrep(){},$(){return node('div')}};
 vm.createContext(ctx);vm.runInContext(qLine+'\n'+code,ctx);return ctx;
}
test('report shows ten complete questions only after teacher reveals, no answers by default',()=>{const c=fixture();let b=node('div');c.renderReport(b);assert(!flatten(b).includes('Welchen Vogel'));b.children.find(n=>n.textContent==='Fragen auf Beamer anzeigen').click();b=node('div');c.renderReport(b);const t=flatten(b);assert.match(t,/1\. Welchen Vogel/);assert.match(t,/10\. Reihenfolge/);assert.match(t,/Elster \/ Dohle \/ Kolkrabe/);assert.match(t,/5 \/ 7 \/ 9/);assert.match(t,/Fisch \/ Frosch \/ Krokodil/);assert(!t.includes('Lösung:'));assert(!t.includes('SECRET REPORT'));b.children.find(n=>n.textContent==='Lösungen nach Abgabe anzeigen').click();b=node('div');c.renderReport(b);assert.match(flatten(b),/Lösung: Elster/);});
test('beamer questions use public question renderer, never private report text',()=>{const branch=bridge.slice(bridge.indexOf("else if(m.kind==='report')"),bridge.indexOf("else if(m.kind==='feelings'"));assert.match(branch,/if\(mini.reportQuestions\)gsPaperReportQuestions\(b,mini.reportAnswers===true\)/);assert(!branch.includes('reportText'));});
test('market task gives explicit names and paper-only instructions; scoring stays unchanged',()=>{const c=fixture();const b=node('div');c.renderMarket(b);const t=flatten(b);for(const name of ['Bertha','Simba','Timon & Pumbaa','Zazu','Rafiki'])assert(t.includes(name));assert(t.includes('G = Geldfluss'));assert(t.includes('D = Dienstleistung'));assert(!t.includes('Arbeitsblatt drucken'));assert(t.includes('4 Punkte'));});
test('blank-paper instructions include missing words, feelings and listening rounds',()=>{const c=fixture();for(const round of [0,2,6,9])assert.match(c.miniDefs[round].rules,/leer(en|em) Blatt/);});
