'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../game');
function running(mode='total'){
 const r=G.createRoom('NEW047','solo','진행자');G.addPlayer(r,'참가자');
 G.updateSettings(r,r.players[0],{draftSeconds:45,rerolls:1,nakRate:0,chaosMode:mode});G.begin(r,r.players[0]);
 for(const id of r.teamOrder){const p=r.players.find(x=>x.teamId===id);G.chooseAugment(r,p,r.draft.offers[id].find(x=>G.BY_ID[x].tier!=='secret'));}
 assert.equal(r.status,'playing');return r;
}
function hit(r,id,steps=2){return G.triggerRareEvent(r,{id:123,name:'개',steps},id);}
test('기존 16종과 공용 5종, 일반 모드는 기존 8종과 공용 5종',()=>{
 assert.equal(G.RARE_EVENTS.length,21);
 const normal=running('normal');normal.round=2;
 assert.equal(G.eligibleRareEvents(normal,{steps:2}).length,13);
 assert.equal(hit(normal,'cloudbridge'),null);
 const chaos=running('chaos');assert.equal(G.eligibleRareEvents(chaos,{steps:2}).length,21);
});
test('완전 혼돈에서는 강한 보너스 및 전원 대상 5종을 제외한다',()=>{
 const r=running();
 const all=G.eligibleRareEvents(r,{steps:3}).map(x=>x.id);
 for(const id of ['goblin','festival','meteor','rainbow','sharing']){
  assert.equal(all.includes(id),false,id);
  assert.equal(hit(r,id,3),null,id);
 }
 for(const id of ['cloudbridge','scale','mirror','lotus','draw','footprint','split','promise'])assert.ok(all.includes(id),id);
});
test('완전 혼돈에선 같은 이벤트는 한 라운드에 한 번만, 한 차례 최대 두 번',()=>{
 const r=running();
 assert.ok(hit(r,'wind'));
 assert.equal(hit(r,'wind'),null);
 assert.ok(hit(r,'moon'));
 assert.equal(hit(r,'pouch'),null);
 r.turnSerial++;
 assert.ok(hit(r,'pouch'));
});
test('혼돈 모드는 같은 이벤트를 다시 뽑을 수 있지만 3회 한도가 유지됨',()=>{
 const r=running('chaos');for(let i=0;i<3;i++)assert.ok(hit(r,'goblin'));
 assert.equal(hit(r,'goblin'),null);
});
test('구름다리는 짧은 이동을 보완하고 긴 이동을 조정한다',()=>{
 const r=running();const item={steps:2};assert.ok(G.triggerRareEvent(r,item,'cloudbridge'));assert.equal(item.steps,3);
 r.round++;r.turnSerial++;const two={steps:5};assert.ok(G.triggerRareEvent(r,two,'cloudbridge'));assert.equal(two.steps,4);
});
test('운명의 저울은 뒤처진 팀과 선두 팀에게 다른 효과를 준다',()=>{
 const r=running(),t=r.teams[r.turn.teamId],other=r.teams[r.teamOrder[1]];
 other.pieces[0]={node:'P5',route:'mo',idx:4};const losing={steps:2};
 assert.ok(G.triggerRareEvent(r,losing,'scale'));assert.equal(losing.steps,4);
 t.pieces[0]={node:'P10',route:'north',idx:9};r.round++;r.turnSerial++;
 const leading={steps:2};assert.ok(G.triggerRareEvent(r,leading,'scale'));assert.equal(leading.steps,1);
});
test('숫자 뒤집기는 1↔3 / 2↔4 / 5→3, 반반 제비는 최소 1칸',()=>{
 for(const [n,expected] of [[1,3],[2,4],[3,1],[4,2],[5,3]]){
  const r=running();const item={steps:n};assert.ok(G.triggerRareEvent(r,item,'mirror'));assert.equal(item.steps,expected);
 }
 const r=running();const item={steps:1};assert.ok(G.triggerRareEvent(r,item,'draw'));assert.ok([1,3].includes(item.steps));
});
test('먹물 발자국은 말이 있으면 표식, 없으면 1칸 보너스',()=>{
 const r=running(),t=r.teams[r.turn.teamId];
 const item={steps:2};assert.ok(G.triggerRareEvent(r,item,'footprint'));assert.equal(item.steps,3);
 t.pieces[0]={node:'P4',idx:3,route:'outer'};
 r.round++;r.turnSerial++;const item2={steps:2};assert.ok(G.triggerRareEvent(r,item2,'footprint'));
 assert.equal(r.powerMarks.P4.kind,'ghost');assert.equal(item2.steps,2);
});
test('둘로 나눈 윷은 총 이동 칸 수를 유지하면서 두 결과로 분리한다',()=>{
 const r=running(),item={name:'걸',id:10,steps:3};r.turn.queue=[item];r.turn.rollSeq=10;
 assert.ok(G.triggerRareEvent(r,item,'split'));assert.equal(item.steps,2);
 assert.equal(r.turn.queue.length,2);assert.deepEqual(r.turn.queue.map(x=>x.steps),[2,1]);
 assert.equal(r.turn.queue[1].id,11);
 const one=running();assert.equal(hit(one,'split',1),null);
});
test('내일의 약속은 1칸을 다음 차례 추가 던지기로 교환하며 과중첩되지 않는다',()=>{
 const r=running(),t=r.teams[r.turn.teamId],item={steps:4};
 assert.ok(G.triggerRareEvent(r,item,'promise'));assert.equal(item.steps,3);assert.equal(t.pendingBonus,1);
 r.round++;r.turnSerial++;assert.equal(hit(r,'promise',3),null);
});
test('수호 연꽃은 다음 공격 한 번만 막으며 라운드가 바뀌면 만료된다',()=>{
 const r=running(),defender=r.teams[r.players[0].teamId],attacker=r.teams[r.players[1].teamId];
 defender.augments=[];attacker.augments=[];
 assert.ok(hit(r,'lotus'));assert.equal(defender.rareWardCharges,1);
 defender.pieces[0]={node:'P2',route:'outer',idx:1};attacker.pieces[0]={node:'P1',route:'outer',idx:0};
 r.cursor=1;r.turn={playerId:r.players[1].id,teamId:attacker.id,queue:[{id:77,name:'도',steps:1}],throwsRemaining:1,flags:{},rollNames:[],startedAt:Date.now()};r.turnSerial++;
 G.move(r,r.players[1],0,77);
 assert.equal(defender.pieces[0].node,'P2');assert.equal(attacker.pieces[0].node,'P1');assert.equal(defender.rareWardCharges,0);
 r.turn.queue=[{id:78,name:'도',steps:1}];G.move(r,r.players[1],0,78);
 assert.equal(attacker.pieces[0].node,'P2');assert.equal(defender.pieces[0].node,null);
 const r2=running(),def=r2.teams[r2.players[0].teamId];assert.ok(hit(r2,'lotus'));r2.round=2;r2.turnSerial++;
 assert.notEqual(def.rareWardRound,r2.round);
});

test('수호 연꽃은 전술 포획(바둑 포위)에도 한 번 적용된다',()=>{
 const r=running(),defender=r.teams[r.players[0].teamId],attacker=r.teams[r.players[1].teamId];
 defender.augments=[];attacker.augments=['g07'];
 assert.ok(hit(r,'lotus'));defender.pieces[0]={node:'P3',route:'outer',idx:2};attacker.pieces[0]={node:'P1',route:'outer',idx:0};
 r.cursor=1;r.turn={playerId:r.players[1].id,teamId:attacker.id,queue:[{id:66,name:'도',steps:1}],throwsRemaining:1,flags:{},rollNames:[],startedAt:Date.now()};r.turnSerial++;
 G.move(r,r.players[1],0,66);
 assert.equal(defender.pieces[0].node,'P3');assert.equal(defender.rareWardCharges,0);
});
