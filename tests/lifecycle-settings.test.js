'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const G=require('../game.js');
function room(mode='solo',players=3){const r=G.createRoom('TEST42',mode,'호스트');while(r.players.length<players)G.addPlayer(r,'테스터'+r.players.length);return r;}
function playing(mode='solo',players=3){const r=room(mode,players);G.begin(r,r.players[0]);r.draft.expiresAt=Date.now()-1;G.resolveDraftTimeout(r,Date.now());assert.equal(r.status,'playing');return r;}
test('host stops an active draft; every player receives public stopped state',()=>{
 const r=room('solo',2),host=r.players[0],other=r.players[1];G.begin(r,host);G.stopGame(r,host);
 assert.equal(r.status,'stopped');assert.equal(r.turn,null);assert.equal(r.draft,null);assert.equal(G.publicState(r,other).stopInfo.by,host.name);
});
test('a non-host cannot terminate or reset a match',()=>{
 const r=playing('solo',3);assert.throws(()=>G.stopGame(r,r.players[1]),/방장/);assert.throws(()=>G.resetGame(r,r.players[1]),/방장/);
});
test('host resets same room to lobby, preserving code, tokens, settings',()=>{
 const r=playing('solo',3),host=r.players[0],code=r.code,token=host.token;
 const previousSettings={draftSeconds:60,rerolls:2,nakRate:3,chaosMode:'total'};r.settings=previousSettings;
 G.stopGame(r,host);G.resetGame(r,host);
 assert.equal(r.status,'lobby');assert.equal(r.code,code);assert.equal(host.token,token);assert.deepEqual(r.settings,previousSettings);
 assert.equal(r.round,1);assert.equal(r.players.length,3);assert.equal(r.turn,null);assert.deepEqual(r.teams,{});
 G.begin(r,host);assert.equal(r.status,'draft');
});
test('leaving during an active team turn hands it to remaining teammate, no team elimination',()=>{
 const r=playing('team',4),host=r.players[0],friend=r.players[1];assert.equal(r.turn.playerId,host.id);
 const turns=r.turnSerial;G.leaveGame(r,host);
 assert.equal(host.left,true);assert.equal(r.status,'playing');assert.equal(r.turn.playerId,friend.id);assert.equal(r.turnSerial,turns);
 assert.equal(r.teams[friend.teamId].eliminated,false);assert.equal(r.hostId,friend.id);
 assert.throws(()=>G.auth(r,host.token),/만료/);
});
test('when a solo player leaves, their team forfeits and another player continues',()=>{
 const r=playing('solo',3),leaver=r.players[0];G.leaveGame(r,leaver);
 assert.equal(r.teams[leaver.teamId].eliminated,true);
 assert.equal(r.status,'playing');assert.notEqual(r.turn.playerId,leaver.id);
});
test('the last remaining member of a team forfeits, while other teams continue',()=>{
 const r=playing('team',4),p0=r.players[0],p1=r.players[1];
 G.leaveGame(r,p0);G.leaveGame(r,p1);
 assert.equal(r.teams[p0.teamId].eliminated,true);
 assert.equal(r.status,'finished');assert.equal(r.winner,r.players[2].teamId);
});
test('disconnected player turn skips after 30 s, not before',()=>{
 const r=playing('solo',3),oldPlayer=r.turn.playerId;
 const t=Date.now();assert.equal(G.handleDisconnectedTurn(r,{},t),true);
 assert.equal(G.handleDisconnectedTurn(r,{},t+29500),false);
 assert.equal(r.turn.playerId,oldPlayer);
 assert.equal(G.handleDisconnectedTurn(r,{},t+31000),true);
 assert.notEqual(r.turn.playerId,oldPlayer);
});
test('connected teammate inherits disconnected turn after 30 s',()=>{
 const r=playing('team',4),oldPlayer=r.players[0],partner=r.players[1];
 const t=Date.now();const online={[partner.id]:true};G.handleDisconnectedTurn(r,online,t);G.handleDisconnectedTurn(r,online,t+31000);
 assert.equal(r.turn.playerId,partner.id);assert.equal(r.turn.offlineSince,null);
});
test('disconnect timeout is cancelled by reconnection',()=>{
 const r=playing('solo',3),p=r.players[0],t=Date.now();
 G.handleDisconnectedTurn(r,{},t);G.handleDisconnectedTurn(r,{[p.id]:true},t+10000);
 assert.equal(r.turn.offlineSince,null);G.handleDisconnectedTurn(r,{},t+11000);
 assert.equal(G.handleDisconnectedTurn(r,{},t+39000),false);
 assert.equal(r.turn.playerId,p.id);
});
test('reset discards users who intentionally left and preserves other tokens',()=>{
 const r=playing('solo',3),host=r.players[0],left=r.players[1],remain=r.players[2],token=remain.token;
 G.leaveGame(r,left);G.resetGame(r,host);
 assert.equal(r.players.length,2);assert.equal(r.players.some(p=>p.id===left.id),false);
 assert.equal(G.auth(r,token).id,remain.id);
});
test('all new settings buttons and frontend files are included',()=>{
 const root=path.join(__dirname,'..');const html=fs.readFileSync(path.join(root,'public/index.html'),'utf8');
 for(const id of ['settingsOverlay','settingsFloatingBtn','settingsStopGameBtn','settingsResetGameBtn','settingsLeaveGameBtn','stoppedOverlay','prefBgm','prefSfx','prefReducedMotion','prefShowPath','prefBigText'])assert.match(html,new RegExp(`id="${id}"`));
 for(const f of ['public/settings-v044.css','public/app.js','public/effects.js','public/index.html'])assert.ok(fs.existsSync(path.join(root,f)));
});
