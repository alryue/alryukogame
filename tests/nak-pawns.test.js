'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const G=require('../game');
function playing(mode='solo'){
 const r=G.createRoom('NAK001',mode,'플레이어1');for(let i=2;i<=(mode==='team'?4:2);i++)G.addPlayer(r,'플레이어'+i);
 G.begin(r,r.players[0]);for(const id of r.teamOrder){const p=r.players.find(x=>x.teamId===id);G.chooseAugment(r,p,r.draft.offers[id].find(x=>G.BY_ID[x].tier!=='secret'));}
 for(const t of Object.values(r.teams))t.augments=[];return r;
}
test('낙 기본 확률 2%, 방장은 끔/3/5 선택 가능하고 다른 값은 거부',()=>{
 const r=G.createRoom('NAK002','solo','플레이어1');G.addPlayer(r,'플레이어2');
 assert.equal(G.publicState(r,r.players[0]).settings.nakRate,2);
 for(const nakRate of G.NAK_RATE_OPTIONS){G.updateSettings(r,r.players[0],{draftSeconds:30,rerolls:1,nakRate});assert.equal(r.settings.nakRate,nakRate);}
 assert.throws(()=>G.updateSettings(r,r.players[0],{draftSeconds:30,rerolls:1,nakRate:7}),/낙 확률/);
 assert.throws(()=>G.updateSettings(r,r.players[1],{draftSeconds:30,rerolls:1,nakRate:0}),/방장만/);
});
test('낙은 0칸, 큐에 결과를 넣지 않고 던지기만 소모하며 다음 차례 진행',()=>{
 const r=playing();r.settings.nakRate=5;const first=r.players[0];const before=r.teams[first.teamId].pieces.map(x=>x.node);
 const result=G.roll(r,first,{forceNak:true});assert.deepEqual(result,{name:'낙',steps:0,nak:true});
 assert.equal(r.lastRoll.name,'낙');assert.equal(r.lastRoll.steps,0);assert.equal(r.lastRoll.playerName,first.name);
 assert.equal(r.rollSerial,1);assert.equal(r.cursor,1);assert.equal(r.turn.playerId,r.players[1].id);
 assert.deepEqual(r.teams[first.teamId].pieces.map(x=>x.node),before);
 assert.equal(G.publicState(r,first).lastRoll.name,'낙');
});
test('낙은 이미 쌓인 이동 가능한 결과를 지우지 않음',()=>{
 const r=playing();r.settings.nakRate=5;r.turn.queue=[{id:99,name:'도',steps:1}];r.turn.throwsRemaining=1;
 G.roll(r,r.players[0],{forceNak:true});assert.deepEqual(r.turn.queue,[{id:99,name:'도',steps:1}]);assert.equal(r.cursor,0);
 G.move(r,r.players[0],0,99);assert.equal(r.teams[r.players[0].teamId].pieces[0].node,'P1');
});
test('결과 보장 증강(양자 윷 또는 지정 결과)은 낙을 무시',()=>{
 const r=playing();r.settings.nakRate=5;const t=r.teams[r.players[0].teamId];t.augments=['p01'];
 G.roll(r,r.players[0],{forceNak:true});assert.equal(r.turn.lastResult,'윷');assert.equal(r.turn.queue[0].name,'윷');
 const r2=playing();r2.settings.nakRate=5;const t2=r2.teams[r2.players[0].teamId];t2.nextForcedRoll='모';
 G.roll(r2,r2.players[0],{forceNak:true});assert.equal(r2.turn.lastResult,'모');
});
test('개인전 카드에서는 팀전 전용 3종 제외, 팀전에서는 등장 가능',()=>{
 const t={augments:[]};const only=[...G.TEAM_ONLY_AUGMENTS];assert.deepEqual(only.sort(),['n05','n13','n20']);
 for(let i=0;i<600;i++){const offer=G.sampleOffer(t,13,[],null,'solo');assert.ok(offer.every(id=>!G.TEAM_ONLY_AUGMENTS.has(id)));}
 for(const id of only){const eligible=G.AUGMENTS.find(x=>x.id===id);assert.ok(eligible);}
});
test('서버가 말별 정확한 이동 예상 위치와 업힌 그룹을 내 플레이어에게만 내려줌',()=>{
 const r=playing();r.settings.nakRate=0;r.turn.queue=[{id:77,name:'개',steps:2}];
 const mine=G.publicState(r,r.players[0]).moveOptions[77];assert.equal(mine.length,4);assert.equal(mine[0].node,'P2');
 assert.deepEqual(mine[0].path,['P1','P2']);assert.equal(mine[1].source,null);
 assert.equal(Object.keys(G.publicState(r,r.players[1]).moveOptions).length,0);
});
