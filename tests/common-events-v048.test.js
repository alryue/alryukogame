'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../game');
const ALL_IDS=['allBreeze','allMist','allWard','allToken','allReverse'];
function room(mode='normal'){
 const r=G.createRoom('TEAM48','solo','첫선수');G.addPlayer(r,'둘선수');
 G.updateSettings(r,r.players[0],{draftSeconds:45,rerolls:1,nakRate:0,chaosMode:mode});
 G.begin(r,r.players[0]);
 for(const id of r.teamOrder){const p=r.players.find(x=>x.teamId===id);G.chooseAugment(r,p,r.draft.offers[id].find(x=>G.BY_ID[x].tier!=='secret'));}
 for(const team of Object.values(r.teams))team.augments=[];
 assert.equal(r.status,'playing');
 if(mode==='normal')r.round=2;
 return r;
}
function fire(r,id){return G.triggerRareEvent(r,{id:888,name:'개',steps:2},id);}
test('5개 공용 이벤트는 일반·혼돈·완전 혼돈 모드의 추첨 후보에 모두 포함된다',()=>{
 assert.equal(G.RARE_EVENTS.length,21);
 for(const mode of ['normal','chaos','total']){
  const r=room(mode),eligible=G.eligibleRareEvents(r,{steps:2}).map(e=>e.id);
  for(const id of ALL_IDS)assert.ok(eligible.includes(id),`${mode}/${id}`);
  const event=fire(r,'allBreeze');assert.equal(event.scope,'all');assert.equal(event.teamName,'모든 진영');
  assert.equal(G.publicState(r,r.players[1]).rareEvent.scope,'all');
  assert.ok(r.logs[0].msg.includes('모든 진영'));
 }
});
test('사방의 순풍: 전원에게 +1칸을 한 번씩만 지급하고 실제 이동 후 소진',()=>{
 const r=room(),t=r.teams[r.players[0].teamId],other=r.teams[r.players[1].teamId];
 fire(r,'allBreeze');assert.equal(t.sharedStepBias,1);assert.equal(other.sharedStepBias,1);
 r.turn.queue=[{id:92,name:'개',steps:2}];r.turn.throwsRemaining=1;
 assert.equal(G.previewMove(r,r.players[0],0,92).steps,3);
 G.move(r,r.players[0],0,92);
 assert.equal(t.pieces[0].node,'P3');assert.equal(t.sharedStepBias,0);
 assert.equal(other.sharedStepBias,1);
});
test('함께 걷는 안개: 전원 다음 이동 -1칸, 이동은 1칸 미만으로 줄지 않는다',()=>{
 const r=room(),t=r.teams[r.players[0].teamId];fire(r,'allMist');
 assert.ok(r.teamOrder.every(id=>r.teams[id].sharedStepBias===-1));
 r.turn.queue=[{id:10,name:'도',steps:1}];r.turn.throwsRemaining=1;
 assert.equal(G.previewMove(r,r.players[0],0,10).steps,1);
 G.move(r,r.players[0],0,10);assert.equal(t.pieces[0].node,'P1');assert.equal(t.sharedStepBias,0);
});
test('순풍/안개가 같은 라운드에 함께 생겨도 이동 보너스가 무한 중첩되지 않는다',()=>{
 const r=room('chaos');fire(r,'allBreeze');fire(r,'allMist');
 assert.ok(r.teamOrder.every(id=>(r.teams[id].sharedStepBias||0)===0));
 r.turnSerial++;fire(r,'allBreeze');assert.ok(r.teamOrder.every(id=>r.teams[id].sharedStepBias===1));
 assert.equal(fire(r,'allBreeze'),null);
});
test('열두 수호신의 가호: 전원 방어막 1회, 공격을 막으면 소진',()=>{
 const r=room(),def=r.teams[r.players[0].teamId],atk=r.teams[r.players[1].teamId];
 fire(r,'allWard');assert.ok(r.teamOrder.every(id=>r.teams[id].sharedWardCharges===1));
 assert.equal(def.sharedWardUntil,r.round+1);
 def.pieces[0]={node:'P2',route:'outer',idx:1};atk.pieces[0]={node:'P1',route:'outer',idx:0};
 r.turn={playerId:r.players[1].id,teamId:atk.id,queue:[{id:5,name:'도',steps:1}],throwsRemaining:1,flags:{},rollNames:[],startedAt:Date.now()};
 G.move(r,r.players[1],0,5);assert.equal(atk.pieces[0].node,'P1');assert.equal(def.pieces[0].node,'P2');assert.equal(def.sharedWardCharges,0);
 r.turn.queue=[{id:6,name:'도',steps:1}];G.move(r,r.players[1],0,6);assert.equal(atk.pieces[0].node,'P2');assert.equal(def.pieces[0].node,null);
});
test('나눔의 윷가락: 전원에게 다음 차례에 1칸 결과, 재추첨으로 중복 누적되지 않는다',()=>{
 const r=room('chaos');fire(r,'allToken');
 assert.ok(r.teamOrder.every(id=>r.teams[id].pendingSharedToken));
 r.turnSerial++;assert.equal(fire(r,'allToken'),null);
 G.roll(r,r.players[0],{forceNak:true});
 assert.equal(r.turn.playerId,r.players[1].id);
 assert.deepEqual(r.turn.queue.map(x=>[x.name,x.steps]),[['나눔의 한 칸',1]]);
 assert.equal(r.teams[r.players[1].teamId].pendingSharedToken,false);
 // 현재 차례의 보너스 결과와 함께 정상 윷 결과를 사용해도 고유 roll ID가 유지된다.
 G.roll(r,r.players[1],{forceNak:false});assert.ok(new Set(r.turn.queue.map(x=>x.id)).size===r.turn.queue.length);
});
test('뒤집힌 장단: 다음 라운드 진행 순서가 역전되며 모든 진영에 공개',()=>{
 const r=room('chaos');assert.ok(fire(r,'allReverse'));assert.equal(r.reverseNextRound,true);
 assert.equal(fire(r,'allReverse'),null);
 G.roll(r,r.players[0],{forceNak:true});assert.equal(r.turn.playerId,r.players[1].id);
 G.roll(r,r.players[1],{forceNak:true});
 assert.equal(r.round,2);assert.equal(r.turn.playerId,r.players[1].id);
 assert.equal(r.reverseRound,2);
});
test('완전 혼돈에서는 공용 이벤트도 같은 라운드 중복 방지와 차례당 2회 제한을 따른다',()=>{
 const r=room('total');assert.ok(fire(r,'allBreeze'));assert.equal(fire(r,'allBreeze'),null);
 assert.ok(fire(r,'allWard'));assert.equal(fire(r,'allToken'),null);
});
test('공용 이벤트는 생존 진영만 대상으로 하고 탈락 진영에는 적용되지 않는다',()=>{
 const r=room('chaos');r.teams[r.players[1].teamId].eliminated=true;
 assert.ok(fire(r,'allBreeze'));
 assert.equal(r.teams[r.players[0].teamId].sharedStepBias,1);
 assert.equal(r.teams[r.players[1].teamId].sharedStepBias,undefined);
});
