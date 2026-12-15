/* 앱 전체 설정 (배포하는 사람이 한 번만 채웁니다)
   ytKey: 무료 YouTube 키를 넣고 배포하면, 테스터는 키를 넣지 않아도 앱 안에서 인기·최신·쇼츠 목록을 봐요.
          Google Cloud에서 키를 이 앱 주소(https://memory-app.github.io/*)에서만 쓰도록 제한해 두세요.
          비워 두면 '내 유튜브 계정으로 보기' 버튼만 보여요(키 없이 동작).
   firebase: 테스트 서버(친구 등록·대화·공개한 기억). Firebase 콘솔 → 프로젝트 설정 → 내 앱(웹)의
          firebaseConfig 를 그대로 붙여 넣으세요. 이 값은 비밀번호가 아니라 '어느 프로젝트인지' 알려 주는 주소라
          공개돼도 괜찮아요. 데이터는 firestore.rules 의 보안 규칙이 지켜요. null 이면 서버 기능이 꺼져요. */
window.APP_CONFIG = {
  ytKey: '',
  /* 구글 지도: Google Cloud에서 받은 키(이 앱 주소에서만 쓰게 제한)와 지도 ID(Map ID, 자바스크립트·벡터).
     둘 다 비어 있으면 무료 오픈스트리트맵으로 보여요. */
  gmaps: { key: 'AIzaSyBHtMgi4aJPygXC9a9Xa7wyUHtkDMR5Njg', mapId: 'dfa9e1d44a705ac87ffd2089' },   /* eunhasu-maps 프로젝트: 이 앱 주소에서만 쓰이도록 묶여 있어요 */
  /* 테스트 서버: Firebase 무료(Spark) 프로젝트 eunhasu-test */
  firebase: {
    apiKey: 'AIzaSyDZrqNou1NoWaksr2NoBZTRi649804I9to',
    authDomain: 'eunhasu-test.firebaseapp.com',
    projectId: 'eunhasu-test',
    storageBucket: 'eunhasu-test.firebasestorage.app',
    messagingSenderId: '317625224842',
    appId: '1:317625224842:web:bf493709f451fff14fa773'
  }
  /* 예)
  firebase: {
    apiKey: '...',
    authDomain: '프로젝트.firebaseapp.com',
    projectId: '프로젝트',
    storageBucket: '프로젝트.firebasestorage.app',
    messagingSenderId: '...',
    appId: '...'
  }
  */
};
