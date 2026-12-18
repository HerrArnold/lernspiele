import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../../grosse-safari/player-rank.js',import.meta.url),'utf8');
const rank=new Function(source+';return gsTeamRank;')();
test('playerboard rank orders stars, then coins, and shares ties',()=>{const teams=[{stars:2,coins:1},{stars:1,coins:90},{stars:2,coins:1},{stars:1,coins:100},{stars:3,coins:0}];assert.deepEqual(teams.map((_,i)=>rank(teams,i)),[2,5,2,4,1]);assert.equal(rank(undefined,0),null);assert.equal(rank(teams,99),null);});
test('playerboard displays rank instead of board position',()=>{const ui=readFileSync(new URL('../../grosse-safari-lobby.js',import.meta.url),'utf8');assert.match(ui,/synced\?\.rank\?\?g\.rank/);assert(!ui.includes("t?.node||'Start','Position'"));});
