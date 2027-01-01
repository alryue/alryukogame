'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../game');
function lobby(){const r=G.createRoom('CHA046','solo','진행자');G.addPlayer(r,'참가자');r.settings.nakRate=0;return r;}
function start(mode){const r=lobby();G.updateSettings(r,r.players[0],{draftSeconds:45,rerolls:1,nakRate:0,chaosMode:mode});G.begin(r,r.players[0]);for(const id of r.teamOrder){const p=r.players.find(x=>x.teamId===id);G.chooseAugment(r,p,r.draft.offers[id].find(x=>G.BY_ID[x].tier!=='secret'));}assert.equal(r.status,'playing');return r;}

test('세 모드의 확률, 이벤트 횟수, 시작 라운드가 명시적으로 구분됨',()=>{
 assert.deepEqual(G.CHAOS_PRESETS.normal,{name:'일반',rareRate:.005,rareMaxPerRound:1,rareStartRound:2,secretChance:.20});
 assert.deepEqual(G.CHAOS_PRESETS.chaos,{name:'혼돈',rareRate:.25,rareMaxPerRound:3,rareStartRound:1,secretChance:.40});
 assert.deepEqual(G.CHAOS_PRESETS.total,{name:'완전 혼돈',rareRate:.75,rareMaxPerRound:8,rareStartRound:1,secretChance:.70});
});
test('방장만 혼돈 모드를 설정할 수 있고 잘못된 모드는 거부됨',()=>{
 const r=lobby(),p=r.players[0];
 assert.throws(()=>G.updateSettings(r,r.players[1],{draftSeconds:30,rerolls:1,nakRate:2,chaosMode:'total'}),/방장/);
 assert.throws(()=>G.updateSettings(r,p,{draftSeconds:30,rerolls:1,nakRate:2,chaosMode:'illegal'}),/모드/);
 G.updateSettings(r,p,{draftSeconds:30,rerolls:2,nakRate:3,chaosMode:'total'});
 assert.equal(G.publicState(r,p).settings.chaosMode,'total');
 G.begin(r,p);
 assert.throws(()=>G.updateSettings(r,p,{draftSeconds:30,rerolls:2,nakRate:3,chaosMode:'normal'}),/대기실/);
});
test('일반은 1라운드에 이벤트가 발생하지 않고 2라운드부터 1회로 제한됨',()=>{
 const r=start('normal');
 assert.equal(G.triggerRareEvent(r,{steps:2},'pouch'),null);
 r.round=2;
 assert.ok(G.triggerRareEvent(r,{steps:2},'pouch'));
 assert.equal(G.triggerRareEvent(r,{steps:2},'pouch'),null);
});
test('혼돈: 1라운드부터 이벤트 3회까지 허용',()=>{
 const r=start('chaos');
 for(let i=0;i<3;i++)assert.ok(G.triggerRareEvent(r,{steps:2},'goblin'));
 assert.equal(G.triggerRareEvent(r,{steps:2},'goblin'),null);
 r.round=2;assert.ok(G.triggerRareEvent(r,{steps:2},'moon'));
});
test('완전 혼돈: 이벤트별 중복 금지, 한 차례 2회, 라운드 8회 한도',()=>{
 const r=start('total');
 const ids=['pouch','wind','moon','cloudbridge','scale','mirror','lotus','draw'];
 for(let i=0;i<ids.length;i++){
  if(i%2===0)r.turnSerial++;
  const ev=G.triggerRareEvent(r,{steps:2},ids[i]);assert.ok(ev,ids[i]);assert.equal(ev.round,1);
 }
 r.turnSerial++;
 assert.equal(G.triggerRareEvent(r,{steps:2},'footprint'),null);
 r.round=2;r.turnSerial++;
 assert.ok(G.triggerRareEvent(r,{steps:2},'moon'));
 assert.equal(r.rareEvents[0].round,2);
});
test('비밀 증강 확률도 모드에 따라 증가하고 일반 3개 슬롯 중 최대 1장만 대체',()=>{
 const orig=Math.random;Math.random=()=>.6;
 try{
  const normal=G.sampleOffer({augments:[]},1,[],null,'solo',G.CHAOS_PRESETS.normal.secretChance);
  const total=G.sampleOffer({augments:[]},1,[],null,'solo',G.CHAOS_PRESETS.total.secretChance);
  assert.equal(normal.filter(id=>G.BY_ID[id].tier==='secret').length,0);
  assert.equal(total.filter(id=>G.BY_ID[id].tier==='secret').length,1);
 }finally{Math.random=orig;}
});
test('완전 혼돈에서 비밀 증강도 제한 시간 자동 선택에서 제외',()=>{
 const r=lobby();G.updateSettings(r,r.players[0],{draftSeconds:45,rerolls:1,nakRate:0,chaosMode:'total'});G.begin(r,r.players[0]);
 const t=r.players[0].teamId;r.draft.offers[t]=['x01','s01','s02'];r.draft.expiresAt=Date.now()-1;G.resolveDraftTimeout(r,Date.now());
 assert.equal(r.teams[t].augments.length,1);assert.notEqual(G.BY_ID[r.teams[t].augments[0]].tier,'secret');
});
