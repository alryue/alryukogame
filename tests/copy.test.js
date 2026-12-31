const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const base=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(base,'public','index.html'),'utf8');
test('홈 문구를 지정한 문장으로 표시하고 이전 문구를 제거함',()=>{
  assert.match(html,/윷을 던져<br><span>운명을 뒤집어라<\/span>/);
  assert.doesNotMatch(html,/운명을 증강하라/);
});
test('화면 안내는 현재 말 이동 절차와 증강 선택 규칙을 설명함',()=>{
  assert.match(html,/말 선택 → 경로 확인 → 이동 확정/);
  assert.match(html,/비밀 증강은 제외돼요/);
  assert.match(html,/증강마다 적용 조건과 사용 횟수가 달라요/);
});
test('Render에 필요한 홈페이지 파일과 게임 코드가 존재함',()=>{
  for(const file of ['server.js','game.js','augments.js','public/index.html','public/app.js','public/app.css','public/assets/augment-atlas.webp']){
    assert.ok(fs.statSync(path.join(base,file)).isFile(),file);
  }
});
