# KOZIX STUDIOS 홈페이지

Firebase Hosting + Firestore (무료 Spark 요금제, 서버 코드 없음)

## 처음 설정
Firebase 콘솔(kozix-studio)에서 Authentication(Google, 이메일/비밀번호), Firestore, Realtime Database를 켭니다. 배포 후 관리자로 가입하고, 관리자 탭의 "이전 DB에서 가져오기"를 누릅니다.

## 배포
    npm install -g firebase-tools
    firebase login
    firebase deploy

`firestore.rules`까지 배포해야 관리자 기능이 작동합니다.

## 관리자
`smartbotsurpport@gmail.com` (바꾸려면 `firestore.rules`와 `site/app.js` 두 곳 수정)

처음 한 번은 이 계정으로 로그인해서 가입하세요.
