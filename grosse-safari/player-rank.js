function gsTeamRank(teams,own){
 const t=Array.isArray(teams)?teams[own]:null;
 if(!t)return null;
 return 1+teams.filter(o=>o&&(o.stars>t.stars||(o.stars===t.stars&&o.coins>t.coins))).length;
}
