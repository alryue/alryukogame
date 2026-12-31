'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const G=require('../game');
function make(num=3,mode='solo'){
 const r=G.createRoom('SECRET1',mode,'참가자1');for(let i=2;i<=num;i++)G.addPlayer(r,`참가자${i}`);
 r.settings.nakRate=0;G.begin(r,r.players[0]);return r;
}
function forceOffer(r,teamId,card){r.draft.offers[teamId]=[card,'s01','s02'].filter((x,i,a)=>a.indexOf(x)===i);}
function pickNormal(r){for(const id of r.teamOrder){if(r.status!=='draft')break;const t=r.teams[id];if(t.eliminated||r.draft.picked[id])continue;const choice=r.draft.offers[id].find(x=>G.BY_ID[x].tier!=='secret');G.chooseAugment(r,r.players.find(p=>p.teamId===id),choice);}}
test('73 cards: standard 70 + mystery 3, distinct IDs',()=>{
 assert.equal(G.AUGMENTS.length,70);assert.equal(G.SECRET_AUGMENTS.length,3);assert.equal(G.ALL_AUGMENTS.length,73);
 assert.equal(new Set(G.ALL_AUGMENTS.map(a=>a.id)).size,73);
 assert.equal(G.SECRET_OFFER_CHANCE,.20);
});
test('secret appears in about 20% of 3-card offers, never more than one',()=>{
 const t={augments:[]};let hits=0;for(let i=0;i<7000;i++){
  const arr=G.sampleOffer(t,1);assert.equal(arr.length,3);
  const secrets=arr.filter(id=>G.BY_ID[id].tier==='secret').length;
  assert.ok(secrets<=1);if(secrets)hits++;
 }
 assert.ok(hits>1250&&hits<1550,`observed ${hits}/7000`);
});
test('already chosen secret cannot appear again; 3 secrets exhausted',()=>{
 const t={augments:['x01','x02','x03']};
 for(let i=0;i<200;i++)assert.ok(G.sampleOffer(t,13).every(x=>G.BY_ID[x].tier!=='secret'));
});
test('secret outcomes: x01 25/75, x02 45/55, x03 10/60/30',()=>{
 for(const [id,cuts] of [['x01',[25,100]],['x02',[45,100]],['x03',[10,70,100]]]){
  const tally={jackpot:0,curse:0,eliminated:0};
  for(let i=0;i<100;i++)tally[G.chooseSecretOutcome(id,i)]++;
  if(id==='x01')assert.deepEqual([tally.jackpot,tally.curse,tally.eliminated],[25,75,0]);
  if(id==='x02')assert.deepEqual([tally.jackpot,tally.curse,tally.eliminated],[45,55,0]);
  if(id==='x03')assert.deepEqual([tally.jackpot,tally.curse,tally.eliminated],[10,60,30]);
 }
});
test('x01 jackpot grants 3 finished and curse is permanent movement penalty',()=>{
 const r=make(3),t=r.teams[r.players[0].teamId];
 let ev=G.applySecretAugment(r,t,'x01',0);assert.equal(ev.result,'jackpot');assert.equal(t.pieces.filter(p=>p.node==='done').length,3);
 const r2=make(3),t2=r2.teams[r2.players[0].teamId];
 ev=G.applySecretAugment(r2,t2,'x01',99);assert.equal(ev.result,'curse');assert.equal(t2.secretModifier,-2);
 pickNormal(r2);assert.equal(r2.status,'playing');t2.augments=[];
 r2.turn.queue=[{id:88,name:'모',steps:5}];
 assert.equal(G.previewMove(r2,r2.players[0],0,88).steps,3);
});
test('x02 jackpot and worst outcome adjust every forward move',()=>{
 const r=make(3),t=r.teams[r.players[0].teamId];G.applySecretAugment(r,t,'x02',0);assert.equal(t.secretModifier,3);
 pickNormal(r);t.augments=[];r.turn.queue=[{id:88,name:'도',steps:1}];assert.equal(G.previewMove(r,r.players[0],0,88).steps>=4,true);
 const r2=make(3),t2=r2.teams[r2.players[0].teamId];G.applySecretAugment(r2,t2,'x02',99);pickNormal(r2);t2.augments=[];r2.turn.queue=[{id:88,name:'도',steps:1}];assert.equal(G.previewMove(r2,r2.players[0],0,88).steps,1);
});
test('x03 elimination removes team from active turns & next draft, preserves spectating',()=>{
 const r=make(4),p=r.players[1],t=r.teams[p.teamId];
 const outcome=G.applySecretAugment(r,t,'x03',99);
 assert.equal(outcome.result,'eliminated');assert.equal(t.eliminated,true);assert.equal(r.status,'draft');
 assert.ok(!G.survivingTeams(r).includes(t.id));
 pickNormal(r);
 assert.equal(r.status,'playing');assert.notEqual(r.turn.teamId,t.id);
 for(let i=0;i<11;i++){if(r.status==='draft')pickNormal(r);r.turn.throwsRemaining=0;r.turn.queue=[{id:88,name:'빽도',steps:-1}];const user=r.players.find(x=>x.id===r.turn.playerId);G.move(r,user,0,88);assert.notEqual(r.turn?.teamId,t.id);}
 assert.equal(G.publicState(r,p).teams.find(x=>x.id===t.id).eliminated,true);
});
test('x03 immediate win and final surviving-team win',()=>{
 const r=make(3),t=r.teams[r.players[1].teamId];
 G.applySecretAugment(r,t,'x03',0);assert.equal(r.status,'finished');assert.equal(r.winner,t.id);
 const r2=make(2),t2=r2.teams[r2.players[0].teamId];
 G.applySecretAugment(r2,t2,'x03',99);assert.equal(r2.status,'finished');assert.equal(r2.winner,r2.players[1].teamId);
});
test('forced secret selection belongs to one team and is shown to all, automatic selection skips secrets',()=>{
 const r=make(3),p=r.players[0],t=r.teams[p.teamId];forceOffer(r,t.id,'x03');
 assert.throws(()=>G.chooseAugment(r,p,'x03',true),/직접 선택/);
 const d=r.draft;d.expiresAt=Date.now()-1000;
 G.resolveDraftTimeout(r,Date.now());assert.equal(r.status,'playing');assert.equal(t.augments.length,1);assert.equal(G.BY_ID[t.augments[0]].tier!=='secret',true);
 const r2=make(3),p2=r2.players[0],t2=r2.teams[p2.teamId];forceOffer(r2,t2.id,'x01');G.chooseAugment(r2,p2,'x01');
 const other=G.publicState(r2,r2.players[1]);assert.equal(other.secretHistory.length,1);assert.equal(other.teams.find(x=>x.id===t2.id).secretHistory.length,1);
});
test('team knockout eliminates both players with no individual turn',()=>{
 const r=make(6,'team'),p=r.players[0],t=r.teams[p.teamId];G.applySecretAugment(r,t,'x03',99);
 assert.equal(t.members.length,2);
 pickNormal(r);assert.equal(r.status,'playing');
 for(let i=0;i<20;i++){
   if(r.status==='draft')pickNormal(r);
   assert.ok(!t.members.includes(r.turn.playerId));
   r.turn.throwsRemaining=0;r.turn.queue=[{id:88,name:'빽도',steps:-1}];const mover=r.players.find(x=>x.id===r.turn.playerId);G.move(r,mover,0,88);
 }
});
