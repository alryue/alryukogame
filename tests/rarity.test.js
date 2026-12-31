'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const G=require('../game');

const expected={1:[.94,.05,.01],4:[.63,.35,.02],7:[.23,.52,.25],10:[.12,.43,.45],13:[0,.2,.8]};
for(const [round,odds] of Object.entries(expected))test(`${round}라운드 등급 비율 보존`,()=>{
 assert.deepEqual([...G.TIER_ODDS[round]],odds);
 assert.equal(odds.reduce((x,y)=>x+y,0),1);
});
function pickAt(round,v){
 const orig=Math.random;Math.random=()=>v;
 try{return G.sampleOffer({augments:[]},round).map(id=>G.BY_ID[id].tier)}finally{Math.random=orig}
}
test('1라운드 실버/골드/프리즘 경계 확률 판정',()=>{
 assert.deepEqual(pickAt(1,.9399),['silver','silver','silver']);
 assert.deepEqual(pickAt(1,.94),['gold','gold','gold']);
 assert.deepEqual(pickAt(1,.9899),['gold','gold','gold']);
 assert.deepEqual(pickAt(1,.99),['prismatic','prismatic','prismatic']);
});
test('4라운드에도 소량 프리즘 등장',()=>{
 assert.deepEqual(pickAt(4,.98),['prismatic','prismatic','prismatic']);
 assert.deepEqual(pickAt(4,.50),['silver','silver','silver']);
 assert.deepEqual(pickAt(4,.75),['gold','gold','gold']);
});
test('1라운드 일반 실버 카드 등급은 새로고침에 유지',()=>{
 const orig=Math.random;Math.random=()=>.995;
 try{
  const res=G.sampleOffer({augments:[]},1,[],['silver','silver','silver']);
  assert.ok(res.every(id=>G.BY_ID[id].tier==='silver'));
 }finally{Math.random=orig}
});
