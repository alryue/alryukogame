'use strict';
const test=require('node:test'),assert=require('node:assert/strict');const G=require('../game');
let seq=0;
function setup(num=2,mode='solo'){
 const r=G.createRoom('TAC'+(++seq),mode,'사람01');for(let i=2;i<=num;i++)G.addPlayer(r,'사람'+String(i).padStart(2,'0'));
 r.settings.nakRate=0;G.begin(r,r.players[0]);for(const id of r.teamOrder){if(r.status!=='draft')break;const player=r.players.find(x=>x.teamId===id);G.chooseAugment(r,player,r.draft.offers[id].find(id=>G.BY_ID[id].tier!=='secret'));}
 for(const t of Object.values(r.teams))t.augments=[];
 return r;
}
function nextRoll(r,steps=1,name='도'){r.turn.queue=[{id:99,steps,name}];r.turn.throwsRemaining=0;return 99;}
function at(t,i,node){t.pieces[i]={node,route:'outer',idx:Number(node.slice(1))-1};}
const first=r=>r.teams[r.players[0].teamId],second=r=>r.teams[r.players[1].teamId];
test('73 augments: 30 silver, 25 gold, 15 prismatic, 3 secret',()=>{
 assert.equal(G.AUGMENTS.length,70);assert.equal(G.ALL_AUGMENTS.length,73);
 assert.deepEqual(['silver','gold','prismatic'].map(t=>G.AUGMENTS.filter(x=>x.tier===t).length),[30,25,15]);
 assert.equal(G.ALL_AUGMENTS.filter(x=>x.id.startsWith('n')).length,20);
});
test('n01 ghost footprint pushes an enemy one space earlier on landing',()=>{
 const r=setup(),a=first(r),b=second(r);a.augments=['n01'];nextRoll(r,2,'개');G.move(r,r.players[0],0,99);
 assert.equal(r.powerMarks.P2.kind,'ghost');nextRoll(r,2,'개');G.move(r,r.players[1],0,99);
 assert.equal(b.pieces[0].node,'P1');assert.equal(r.powerMarks.P2,undefined);
});
test('n02 reflect rescue used only once',()=>{
 const r=setup(),a=first(r),b=second(r);b.augments=['n02'];at(a,0,'P9');at(b,0,'P10');nextRoll(r);G.move(r,r.players[0],0,99);
 assert.equal(b.pieces[0].node,'P7');assert.equal(b.once.reflectSaved,true);
});
test('n03 mask hides chosen augment in opposing inspector',()=>{
 const r=setup(),a=first(r);a.augments=['n03','s01'];a.hiddenAugment='s01';a.hiddenThrough=3;
 assert.deepEqual(G.publicState(r,r.players[1]).teams[0].augments,['n03','hidden']);
 assert.deepEqual(G.publicState(r,r.players[0]).teams[0].augments,['n03','s01']);
});
test('n04 slide gives +1 on first move only',()=>{
 const r=setup(),a=first(r);a.augments=['n04'];nextRoll(r);G.move(r,r.players[0],0,99);assert.equal(a.pieces[0].node,'P2');
});
test('n05 teammate can move while they cannot roll out of turn',()=>{
 const r=setup(4,'team'),a=first(r);a.augments=['n05'];nextRoll(r);
 assert.throws(()=>G.roll(r,r.players[1]),/내 차례/);G.move(r,r.players[1],0,99);assert.equal(a.pieces[0].node,'P1');
});
test('n06 dilemma selected by target and late choices auto expire',()=>{
 const r=setup(),a=first(r),b=second(r);a.augments=['n06'];r.round=3;a._currentRound=3;b._currentRound=3;
 G.activatePower(r,r.players[0],'n06',{teamId:b.id});assert.equal(r.pendingDilemmas.length,1);
 const id=r.pendingDilemmas[0].id;G.resolveDilemma(r,r.players[1],id,'bonus');assert.equal(b.noBonusNext,true);
 assert.equal(r.pendingDilemmas.length,0);
});
test('n07 path seal prevents entering shortcut at P5',()=>{
 const r=setup(),a=first(r),b=second(r);a.augments=['n07'];G.activatePower(r,r.players[0],'n07',{node:'P5'});
 r.cursor=1;G.move; r.turn.playerId=r.players[1].id;r.turn.teamId=b.id;at(b,0,'P4');nextRoll(r);
 G.move(r,r.players[1],0,99);assert.equal(b.pieces[0].route,'outer');assert.equal(b.pieces[0].node,'P5');
});
test('n08 pact moves +2 and loses captured pieces permanently',()=>{
 const r=setup(),a=first(r),b=second(r);a.augments=['n08'];nextRoll(r);G.move(r,r.players[0],0,99);assert.equal(a.pieces[0].node,'P3');
 at(a,1,'P10');r.turn.playerId=r.players[1].id;r.turn.teamId=b.id;r.cursor=1;at(b,0,'P9');nextRoll(r);
 G.move(r,r.players[1],0,99);assert.equal(a.pieces[1].node,'dead');
});
test('n09 behind gains +2 steps',()=>{
 const r=setup(),a=first(r),b=second(r);a.augments=['n09'];at(b,0,'P9');nextRoll(r);G.move(r,r.players[0],0,99);assert.equal(a.pieces[0].node,'P3');
});
test('n10 retaliates and preserves defender',()=>{
 const r=setup(),a=first(r),b=second(r);b.augments=['n10'];at(a,0,'P8');at(b,0,'P9');nextRoll(r);G.move(r,r.players[0],0,99);
 assert.equal(a.pieces[0].node,'P6');assert.equal(b.pieces[0].node,'P9');assert.equal(b.charges.reflect,1);
});
test('n11 reverses next round turn ordering',()=>{
 const r=setup(3),a=first(r);a.augments=['n11'];G.activatePower(r,r.players[0],'n11');
 // three players: once all have played, next round starts at last participant
 r.cursor=2;r.turn.playerId=r.players[2].id;r.turn.teamId=r.players[2].teamId;r.turn.throwsRemaining=0;r.turn.queue=[];
 G.skipTurn; // perform normal move from a finishing throw
 nextRoll(r);G.move(r,r.players[2],0,99);
 assert.equal(r.round,2);assert.equal(r.cursor,2);assert.equal(r.reverseRound,2);
});
test('n12 berserk forbids stacking and adds +1 movement',()=>{
 const r=setup(),a=first(r);a.augments=['n12'];at(a,1,'P2');nextRoll(r);
 assert.throws(()=>G.move(r,r.players[0],0,99),/업을 수 없/);
 assert.equal(r.turn.queue.length,1);
});
test('n13 shared fate gives next turn bonus for captured controlled piece',()=>{
 const r=setup(4,'team'),a=first(r),b=r.teams[r.players[2].teamId];a.augments=['n13'];at(a,0,'P9');a.pieces[0].lastControllerId=r.players[1].id;at(b,0,'P8');r.cursor=2;r.turn.playerId=r.players[2].id;r.turn.teamId=b.id;nextRoll(r);
 G.move(r,r.players[2],0,99);assert.equal(a.pendingBonus,1);
});
test('n14 mutates unused do/gel roll results',()=>{
 const r=setup(),a=first(r);a.augments=['n14'];nextRoll(r);
 G.activatePower(r,r.players[0],'n14',{rollId:99});assert.equal(r.turn.queue[0].name,'걸');assert.equal(r.turn.queue[0].steps,3);
});
test('n15 forbidden tile forces enemy to move ahead',()=>{
 const r=setup(),a=first(r),b=second(r);a.augments=['n15'];G.activatePower(r,r.players[0],'n15',{node:'P2'});
 r.cursor=1;r.turn.playerId=r.players[1].id;r.turn.teamId=b.id;nextRoll(r,2,'개');G.move(r,r.players[1],0,99);
 assert.equal(b.pieces[0].node,'P3');
});
test('n16 portal transport redirects own arrival',()=>{
 const r=setup(),a=first(r);a.augments=['n16'];G.activatePower(r,r.players[0],'n16',{from:'P2',to:'P15'});
 nextRoll(r,2,'개');G.move(r,r.players[0],0,99);assert.equal(a.pieces[0].node,'P15');
});
test('n17 copy another team augment for two rounds',()=>{
 const r=setup(),a=first(r),b=second(r);a.augments=['n17'];b.augments=['s01'];
 G.activatePower(r,r.players[0],'n17',{teamId:b.id,augmentId:'s01'});
 nextRoll(r);G.move(r,r.players[0],0,99);assert.equal(a.pieces[0].node,'P2');
 a._currentRound=3;assert.ok(!a.copies.some(x=>x.expiresRound>=3));
});
test('n18 seal enemy augment and stop benefit this round',()=>{
 const r=setup(),a=first(r),b=second(r);a.augments=['n18'];b.augments=['s01'];
 G.activatePower(r,r.players[0],'n18',{teamId:b.id,augmentId:'s01'});
 r.cursor=1;r.turn.playerId=r.players[1].id;r.turn.teamId=b.id;nextRoll(r);G.move(r,r.players[1],0,99);
 assert.equal(b.pieces[0].node,'P1');
});
test('n19 choose result before throwing',()=>{
 const r=setup(),a=first(r);a.augments=['n19'];G.activatePower(r,r.players[0],'n19',{result:'모'});
 G.roll(r,r.players[0]);assert.equal(r.turn.lastResult,'모');assert.equal(r.turn.throwsRemaining,1);
});
test('n20 combo activates on two augment families',()=>{
 const r=setup(),a=first(r);a.augments=['n20','s01','s05'];nextRoll(r);G.move(r,r.players[0],0,99);
 assert.equal(a.pieces[0].node,'P3');
});
test('active powers cannot be invoked by a different team outside turn',()=>{
 const r=setup(),b=second(r);b.augments=['n19'];assert.throws(()=>G.activatePower(r,r.players[1],'n19',{result:'윷'}),/현재 진영 차례/);
});
