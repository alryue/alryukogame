'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const G=require('../game');
function room(mode='solo',num=2){const r=G.createRoom('TEST01',mode,'테스터1');for(let i=2;i<=num;i++)G.addPlayer(r,'테스터'+i);r.settings.nakRate=0;return r;}
function safeCard(r,id){return r.draft.offers[id].find(x=>G.BY_ID[x].tier!=='secret');}
function chooseAll(r){for(const teamId of r.teamOrder){if(r.status!=='draft')break;const t=r.teams[teamId];const p=r.players.find(p=>p.teamId===teamId);G.chooseAugment(r,p,safeCard(r,teamId));}}
function running(num=2,mode='solo'){const r=room(mode,num);G.begin(r,r.players[0]);chooseAll(r);assert.equal(r.status,'playing');return r;}
function addRoll(r,name='도',steps=1){const id=88;r.turn.queue.push({id,name,steps});r.turn.throwsRemaining=0;return id;}
test('증강 70개 분류가 정확하며 ID는 중복되지 않음',()=>{assert.equal(G.AUGMENTS.length,70);assert.equal(G.AUGMENTS.filter(a=>a.tier==='silver').length,30);assert.equal(G.AUGMENTS.filter(a=>a.tier==='gold').length,25);assert.equal(G.AUGMENTS.filter(a=>a.tier==='prismatic').length,15);assert.equal(new Set(G.AUGMENTS.map(a=>a.id)).size,70);});
test('개인전 최대 10명, 11번째 입장 금지',()=>{const r=room('solo',10);assert.equal(r.players.length,10);assert.throws(()=>G.addPlayer(r,'열한번째'),/최대 10명/);G.begin(r,r.players[0]);assert.equal(r.teamOrder.length,10);assert.equal(r.draft.stage,1);});
test('팀전은 2명씩 최대 5개 팀, 불완전 팀 시작 금지',()=>{const r=room('team',10);const counts=Array.from({length:5},(_,i)=>r.players.filter(p=>p.teamIndex===i).length);assert.deepEqual(counts,[2,2,2,2,2]);G.begin(r,r.players[0]);assert.equal(r.teamOrder.length,5);for(const t of Object.values(r.teams))assert.equal(t.members.length,2);});
test('팀전 3명만 있으면 시작할 수 없음',()=>{const r=room('team',3);assert.throws(()=>G.begin(r,r.players[0]),/정확히 2명/);});
test('팀 변경은 각 팀 정원 제한을 준수',()=>{const r=room('team',4);assert.throws(()=>G.chooseTeam(r,r.players[2],0),/가득 찼어요/);G.chooseTeam(r,r.players[2],2);assert.equal(r.players[2].teamIndex,2);});
test('방장만 시작할 수 있고 증강은 자신의 팀 것만 선택',()=>{const r=room();assert.throws(()=>G.begin(r,r.players[1]),/방장만/);G.begin(r,r.players[0]);assert.throws(()=>G.chooseAugment(r,r.players[0],'xxx'),/제시된 카드/);chooseAll(r);assert.throws(()=>G.chooseAugment(r,r.players[0],'s01'),/현재 증강/);});
test('무단 순서에 윷을 던지거나 말을 이동할 수 없음',()=>{const r=running();assert.throws(()=>G.roll(r,r.players[1]),/내 차례/);addRoll(r);assert.throws(()=>G.move(r,r.players[1],0,88),/내 차례/);G.move(r,r.players[0],0,88);assert.equal(r.turn.playerId,r.players[1].id);});
test('정해진 결과로 말을 출발시킨 다음 완료 여부 판정',()=>{const r=running(),t=r.teams[r.players[0].teamId];t.augments=[];addRoll(r,'개',2);G.move(r,r.players[0],0,88);assert.equal(t.pieces[0].node,'P2');assert.equal(r.cursor,1);});
test('윷/모는 추가 던지기, 프리즘 양자 윷은 첫 결과 윷 확정',()=>{const r=running(),t=r.teams[r.players[0].teamId];t.augments=['p01'];G.roll(r,r.players[0]);assert.equal(r.turn.lastResult,'윷');assert.equal(r.turn.queue[0].steps,4);assert.equal(r.turn.throwsRemaining,1);});
test('일반 말 잡기 판정과 보너스 던지기',()=>{const r=running(),att=r.teams[r.players[0].teamId],opp=r.teams[r.players[1].teamId];att.augments=[];opp.augments=[];att.pieces[0]={node:'P1',route:'outer',idx:0};opp.pieces[0]={node:'P2',route:'outer',idx:1};addRoll(r);G.move(r,r.players[0],0,88);assert.equal(att.pieces[0].node,'P2');assert.equal(opp.pieces[0].node,null);assert.equal(att.captures,1);assert.equal(r.turn.throwsRemaining,1);});
test('수호 결계는 첫 잡기 공격을 방어하고 공격자는 제자리',()=>{const r=running(),att=r.teams[r.players[0].teamId],opp=r.teams[r.players[1].teamId];att.augments=[];opp.augments=['s05'];att.pieces[0]={node:'P1',route:'outer',idx:0};opp.pieces[0]={node:'P2',route:'outer',idx:1};addRoll(r);G.move(r,r.players[0],0,88);assert.equal(att.pieces[0].node,'P1');assert.equal(opp.pieces[0].node,'P2');assert.equal(r.cursor,1);});
test('오목 프리즘: 연속 발자국 5개를 만들면 대기말 즉시 골인',()=>{const r=running(),t=r.teams[r.players[0].teamId];t.augments=['p03'];t.footprints=['P1','P2','P3','P4'];t.pieces[0]={node:'P4',route:'outer',idx:3};addRoll(r);G.move(r,r.players[0],0,88);assert.equal(t.pieces[0].node,'P5');assert.equal(t.pieces[1].node,'done');assert.equal(t.once.omok5,true);});
test('바둑 프리즘: 자신의 영역에 들어오는 적 공격을 첫 번 막음',()=>{const r=running(),att=r.teams[r.players[0].teamId],opp=r.teams[r.players[1].teamId];att.augments=[];opp.augments=['p04'];r.territory.P2=opp.id;att.pieces[0]={node:'P1',route:'outer',idx:0};addRoll(r);G.move(r,r.players[0],0,88);assert.equal(att.pieces[0].node,null);assert.equal(opp.once.trapRound,1);});
test('각 진영은 말 4개 골인 시 즉시 우승',()=>{const r=running(),t=r.teams[r.players[0].teamId];t.augments=[];for(let i=0;i<3;i++)t.pieces[i].node='done';t.pieces[3]={node:'P20',route:'outer',idx:19};addRoll(r);G.move(r,r.players[0],3,88);assert.equal(r.status,'finished');assert.equal(r.winner,t.id);});
test('서버에서 내려주는 증강 선택지는 자기 진영 것만 보임',()=>{const r=room();G.begin(r,r.players[0]);const s=G.publicState(r,r.players[0]);assert.deepEqual(s.draft.offers,r.draft.offers[r.players[0].teamId]);assert.equal(s.draft.offers.length,3);});
test('대기실 나가기를 누르면 방장이 자동 인계됨',()=>{const r=room('solo',2),host=r.players[0];G.leaveLobby(r,host);assert.equal(r.players.length,1);assert.equal(r.hostId,r.players[0].id);});
test('접속자가 모두 기다리지 않는 증강은 방장이 자동 선택 가능',()=>{const r=room('team',4);G.begin(r,r.players[0]);G.autoDraft(r,r.players[0],{});assert.equal(r.status,'playing');assert.equal(r.teamOrder.every(id=>r.teams[id].augments.length===1),true);});
test('방장이 연결 끊긴 참가자의 차례를 15초 뒤 넘길 수 있음',()=>{const r=running(),host=r.players[0];r.turn.startedAt-=20000;G.skipTurn(r,host,{});assert.equal(r.cursor,1);});
test('접속한 플레이어의 차례는 방장이 강제로 넘길 수 없음',()=>{const r=running(),host=r.players[0];r.turn.startedAt-=20000;assert.throws(()=>G.skipTurn(r,host,{[host.id]:true}),/접속 중/);});

test('방장만 대기실에서 증강 선택 시간과 새로고침 횟수를 지정 가능',()=>{
 const r=room(),[host,guest]=r.players;
 assert.deepEqual(r.settings,{draftSeconds:45,rerolls:1,nakRate:0,chaosMode:'normal'});
 assert.throws(()=>G.updateSettings(r,guest,{draftSeconds:30,rerolls:3}),/방장만/);
 assert.throws(()=>G.updateSettings(r,host,{draftSeconds:18,rerolls:3}),/선택 시간/);
 assert.throws(()=>G.updateSettings(r,host,{draftSeconds:30,rerolls:99}),/새로고침/);
 G.updateSettings(r,host,{draftSeconds:90,rerolls:5,nakRate:0});
 assert.deepEqual(G.publicState(r,host).settings,{draftSeconds:90,rerolls:5,nakRate:0,chaosMode:'normal'});
 G.begin(r,host);
 assert.equal(r.draft.expiresAt-r.draft.startedAt,90000);
 assert.equal(r.draft.rerollsLeft[host.teamId],5);
 assert.throws(()=>G.updateSettings(r,host,{draftSeconds:15,rerolls:0}),/대기실/);
});

test('새로고침은 같은 등급을 유지하면서 서로 다른 카드 3장을 제공',()=>{
 const r=room();G.updateSettings(r,r.players[0],{draftSeconds:30,rerolls:2});G.begin(r,r.players[0]);
 const p=r.players[0],id=p.teamId,first=r.draft.offers[id].slice(),tiers=first.map(x=>G.BY_ID[x].tier);
 G.rerollAugments(r,p);
 const second=r.draft.offers[id].slice();
 assert.equal(r.draft.rerollsLeft[id],1);
 second.forEach((x,i)=>{const freshTier=G.BY_ID[x].tier;if(tiers[i]!=='secret'&&freshTier!=='secret')assert.equal(freshTier,tiers[i]);});
 assert.equal(new Set([...first,...second]).size,6);
 G.rerollAugments(r,p);
 assert.equal(r.draft.rerollsLeft[id],0);
 assert.equal(new Set([...first,...second,...r.draft.offers[id]]).size,9);
 assert.throws(()=>G.rerollAugments(r,p),/모두 사용/);
 G.chooseAugment(r,p,safeCard(r,id));
 assert.throws(()=>G.rerollAugments(r,p),/증강 선택을 마친/);
});

test('팀전에서 증강 새로고침은 팀 공용, 선택은 서로 공유',()=>{
 const r=room('team',4);G.updateSettings(r,r.players[0],{draftSeconds:15,rerolls:1});G.begin(r,r.players[0]);
 const [a,b]=r.players,id=a.teamId;
 assert.equal(a.teamId,b.teamId);
 G.rerollAugments(r,b);
 assert.equal(r.draft.rerollsLeft[id],0);
 assert.deepEqual(G.publicState(r,a).draft.offers,G.publicState(r,b).draft.offers);
 assert.throws(()=>G.rerollAugments(r,a),/모두 사용/);
 G.chooseAugment(r,a,safeCard(r,id));
 assert.equal(G.publicState(r,b).draft.minePicked,true);
});

test('제한시간 종료 시 미선택자만 자동 선택하고 게임이 진행됨',()=>{
 const r=room('solo',4);G.begin(r,r.players[0]);
 const first=r.players[0],id=first.teamId;
 G.chooseAugment(r,first,safeCard(r,id));
 assert.equal(G.resolveDraftTimeout(r,r.draft.expiresAt-1),false);
 assert.equal(G.resolveDraftTimeout(r,r.draft.expiresAt),true);
 assert.equal(r.status,'playing');
 assert.equal(r.teamOrder.every(teamId=>r.teams[teamId].augments.length===1),true);
 assert.equal(r.teams[id].augments.length,1);
 assert.equal(G.resolveDraftTimeout(r,Date.now()+100000),false);
 assert.ok(r.logs.some(ev=>ev.msg.includes('자동 선택 완료')));
});

test('시간이 끝난 증강을 사용자가 늦게 선택해도 자동 완료',()=>{
 const r=room();G.begin(r,r.players[0]);r.draft.expiresAt=Date.now()-500;
 const card=safeCard(r,r.players[0].teamId);
 assert.throws(()=>G.chooseAugment(r,r.players[0],card),/시간이 종료/);
 assert.equal(r.status,'playing');
});

test('새로고침 0회인 방은 전체 선택 시간 동안 새로고침 불가',()=>{
 const r=room();G.updateSettings(r,r.players[0],{draftSeconds:120,rerolls:0});G.begin(r,r.players[0]);
 assert.equal(G.publicState(r,r.players[0]).draft.rerollsLeft,0);
 assert.throws(()=>G.rerollAugments(r,r.players[0]),/모두 사용/);
});

test('개인전: 이전에 선택한 증강은 모든 다음 드래프트와 새로고침 선택지에서 제외',()=>{
 const r=room('solo',2);
 G.updateSettings(r,r.players[0],{draftSeconds:45,rerolls:5});
 G.begin(r,r.players[0]);
 const me=r.players[0],team=r.teams[me.teamId];
 const collected=[];
 for(const step of [1,4,7,10,13]){
   if(r.status!=='draft'){
     // 몇 차례 플레이를 간단히 넘기며 진입
     let loops=0;
     while(r.status==='playing'&&loops++<60){const current=r.players[r.cursor];
       r.turn.throwsRemaining=0;r.turn.queue.push({id:1234,name:'빽도',steps:-1});
       const index=r.teams[current.teamId].pieces.findIndex(pc=>pc.node!=='done'&&pc.node!=='dead');
       if(index<0)throw Error('no movable pieces in fixture');
       G.move(r,current,index,1234);
       if(r.status==='finished')throw Error('unexpected finish');
     }
   }
   assert.equal(r.status,'draft');
   assert.ok(r.draft.offers[team.id].every(x=>!collected.includes(x)));
   for(let k=0;k<5;k++){
     G.rerollAugments(r,me);
     assert.ok(r.draft.offers[team.id].every(x=>!collected.includes(x)));
     assert.equal(new Set(r.draft.offers[team.id]).size,r.draft.offers[team.id].length);
   }
   const picked=safeCard(r,team.id);
   G.chooseAugment(r,me,picked);collected.push(picked);
   for(const other of r.players.filter(p=>p.id!==me.id))G.chooseAugment(r,other,safeCard(r,other.teamId));
   assert.equal(r.status,'playing');
 }
 assert.equal(new Set(collected).size,5);
 assert.deepEqual(team.augments,collected);
});

test('팀전: 다른 팀원이 뽑은 카드는 같은 팀원에게 다시 나오지 않음',()=>{
 const r=room('team',4);G.begin(r,r.players[0]);
 const [alice,bob]=r.players,team= r.teams[alice.teamId];
 const chosen=safeCard(r,team.id);
 G.chooseAugment(r,alice,chosen);
 assert.deepEqual(team.augments,[chosen]);
 // 이미 소유한 카드를 억지로 제시하더라도 서버에서 중복 선택을 막음
 delete r.draft.picked[team.id];r.draft.offers[team.id]=[chosen,'s01','s02'];
 assert.throws(()=>G.chooseAugment(r,bob,chosen),/중복/);
});

test('기존 8종 돌발 이벤트는 일반 모드에서도 모두 정상 발동하고 모든 이용자에게 공개됨',()=>{
 assert.equal(G.RARE_EVENT_CHANCE,0.005);
 assert.equal(G.RARE_EVENTS.length,21);
 for(const ev of G.RARE_EVENTS.filter(e=>!e.chaosOnly)){
   const r=running(2),p=r.players[0],t=r.teams[p.teamId];
   r.round=2; t.augments=[]; const item={id:29,name:'개',steps:2};
   const before=r.turn.throwsRemaining;
   const hit=G.triggerRareEvent(r,item,ev.id);
   assert.equal(hit.eventId,ev.id);
   assert.equal(r.lastRareRound,2);
   assert.equal(r.rareEvents.length,1);
   assert.ok(G.publicState(r,r.players[1]).rareEvent?.id===hit.id);
   assert.ok(r.logs.some(l=>l.msg.includes(ev.name)));
   if(ev.id==='goblin')assert.equal(item.steps,4);
   if(ev.id==='pouch')assert.equal(r.turn.throwsRemaining,before+1);
   if(ev.id==='wind')assert.equal(item.steps,1);
   if(ev.id==='moon')assert.equal(t.pendingBonus,1);
   if(ev.id==='festival')assert.ok(r.teamOrder.every(id=>r.teams[id].pendingBonus===1));
   if(ev.id==='meteor')assert.equal(item.steps,5);
   if(ev.id==='rainbow'){assert.equal(item.steps,3);assert.equal(r.turn.throwsRemaining,before+1);}
   if(ev.id==='sharing')assert.equal(r.teams[r.players[1].teamId].pendingBonus,1);
   assert.equal(G.triggerRareEvent(r,{name:'도',steps:1},ev.id),null,'a room must never get 2 events in one round');
 }
});

test('돌발 이벤트는 1라운드와 비이동 상태에서 잘못 발동하지 않음',()=>{
 const r=running();
 assert.equal(G.triggerRareEvent(r,{steps:3},'meteor'),null);
 r.round=2;
 assert.equal(G.triggerRareEvent(r,{steps:-1},'meteor'),null);
 assert.equal(G.triggerRareEvent(r,{steps:-1},'moon').eventId,'moon');
});
