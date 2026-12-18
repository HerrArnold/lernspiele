/* Digital minigames are settled only by the authenticated payout endpoint. */
function gsIsDigital(g,round){return String(g.title||'').startsWith('Mathe-Safari (4 Runden)')?round>=1&&round<=4:[2,4,6,9,11].includes(round);}
function gsPayoutGuard(s,next,stable,g={}){
 const same=s.round===next.round;
 const ledger={...(s.digitalPayouts||{})};
 if(s.miniPaid&&s.miniResult&&!ledger[String(s.round)])ledger[String(s.round)]=s.miniResult;
 const settled=ledger[String(next.round)];
 if(next.phase==='minigame'&&settled&&!next.miniPaid)throw Error('Dieses Minispiel wurde bereits abgerechnet.');
 if(s.phase==='minigame'&&gsIsDigital(g,s.round)&&!s.miniPaid){
  if(!same||next.phase!=='minigame'||next.miniPaid||next.teams.some((t,i)=>t.coins!==s.teams[i].coins))throw Error('Digitales Minispiel muss serverseitig abgerechnet werden.');
 }
 if(next.phase==='minigame'&&gsIsDigital(g,next.round)&&next.miniPaid&&!settled&&(!same||!s.miniPaid))throw Error('Digitales Minispiel muss serverseitig abgerechnet werden.');
 if(same&&s.miniPaid&&s.phase==='minigame'&&next.phase==='minigame'){
  if(!next.miniPaid||next.teams.some((t,i)=>t.coins!==s.teams[i].coins))throw Error('Minispiel bereits abgerechnet.');
 }
 if(next.phase==='minigame'&&next.miniPaid&&!s.miniPaid&&!stable)throw Error('Auszahlung benötigt bestätigten Speicherpunkt.');
 if(settled&&next.miniPaid)next.miniResult=settled;
 else if(same&&s.miniResult)next.miniResult=s.miniResult;
 if(Object.keys(ledger).length)next.digitalPayouts=ledger;
}
function gsDigitalResults(d){
 const scores=d.teams.map(t=>t.score),pay=({4:[9,7,5,3],5:[9,7,6,5,3],6:[9,8,7,5,4,3],7:[9,8,7,6,5,4,3],8:[9,8,7,6,6,5,4,3]})[scores.length];
 const ranks=scores.map(v=>1+scores.filter(x=>x>v).length);
 const gains=ranks.map(r=>Math.ceil(pay.slice(r-1,r-1+ranks.filter(x=>x===r).length).reduce((a,b)=>a+b,0)/ranks.filter(x=>x===r).length));
 return {scores,ranks,gains};
}
