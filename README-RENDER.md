# 증강 윷놀이 v0.4.5 — Render 배포

이 ZIP을 **완전히 압축 해제**한 뒤, `server.js`와 `public` 폴더가 저장소 루트에 함께 있는 상태로 업로드하세요.

## GitHub Desktop 업데이트 순서
1. GitHub Desktop에서 Render에 연결된 저장소(예: `alryue/alryukogame`)를 선택합니다.
2. **Repository → Show in Explorer**로 저장소 폴더를 엽니다.
3. 기존 게임 파일을 새 ZIP 압축 해제본으로 덮어씌웁니다. `.git` 폴더는 삭제하지 마세요.
4. 변경 목록에서 반드시 `public/index.html`, `public/app.js`, `augments.js`, `server.js`, `game.js`가 보이는지 확인합니다.
5. Summary에 `Polish Korean text v0.4.5`를 입력하고 **Commit to main → Push origin**을 누릅니다.
6. Render가 연결된 `main` 브랜치의 최신 커밋을 배포하면 실제 게임 주소에서 접속해 확인합니다.

## Render Web Service 설정
- Runtime: **Node** (Python X)
- Root Directory: 비워두기 (서버 파일이 저장소 최상위에 있을 때)
- Build Command: `npm install --omit=dev`
- Start Command: `npm start`
- Health Check: `/api/health`
- PORT: Render가 자동 부여; HOST: 기본 `0.0.0.0`

## v0.4.5 추가 기능
- ⚙ 설정 패널: 효과음/음량, 배경음악/음량, 움직임 줄이기, 이동 경로 표시, 큰 글씨
- 게임 중 나가기: 개인전 기권, 팀전에서는 남은 팀원이 이어서 진행
- 방장 중단: 모든 사용자에게 중단 화면 표시
- 방장 재시작: 현재 방 코드/남은 플레이어를 유지하고 대기실로 돌아가기
- 접속 끊긴 플레이어: 약 30초 후 자동 턴 넘기기 (온라인 팀원이 있으면 턴 인계)

## 주의 사항
- 설정 중 음향/화면 관련 항목은 **사용자 브라우저에만** 적용되며 로컬 저장됩니다.
- Render 무료 인스턴스의 디스크는 영구 저장소가 아닙니다. 인스턴스가 재시작/재배포되면 `rooms.json`으로 저장된 방 기록이 유실될 수 있습니다. 중요한 방 기록 보존에는 별도 DB가 필요합니다.
- 기존 진행 중인 방을 배포 중 끊을 수 있으므로 **게임 중이 아닐 때 업데이트**하세요.
- 실제 10명 동시 장시간 플레이와 Render 실서비스 검증은 별도로 필요합니다.
