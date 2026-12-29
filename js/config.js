/* =========================================================
   앱 설정 데이터 (한 곳에서 관리)
   - 학교, 학기, 교과목, 메뉴(콘텐츠)를 여기서 바꾸면
     앱 화면에 바로 반영됩니다. 코드는 건드리지 않아도 됩니다.
   - 나중에 교수자 관리 화면이 생기면 이 값을 화면에서 수정하게 됩니다.
   ========================================================= */
window.APP_CONFIG = {
  version: '0.6.3',
  appName: '나의 강의실',

  // 디자인 값 (시안 A 파스텔 스티커)
  theme: {
    ink: '#23264A',
    bg: '#EEF4FF',
    accent: '#FFC93C',
    mint: '#2EC4A0',
    coral: '#FF6F59',
    violet: '#8C7BFF'
  },

  // 학교: ini = 과잠 이니셜(한 글자), color = 과잠 색(학교 로고에서 뽑은 색), logo = 홈 화면 왼쪽 위 로고
  schools: [
    { id: 'gdu', name: '강동대학교', short: '강동대', ini: 'G', color: '#2466B0', logo: './icons/schools/gdu.png' },
    { id: 'ku', name: '건국대학교', short: '건국대', ini: 'K', color: '#026F3C', logo: './icons/schools/ku.png' },
    { id: 'nsu', name: '남서울대학교', short: '남서울대', ini: 'N', color: '#0D4596', logo: './icons/schools/nsu.png' },
    { id: 'hsu', name: '한신대학교', short: '한신대', ini: 'H', color: '#4A2D97', logo: './icons/schools/hsu.png' },
    // 대학생이 아닌 이용자: 학번 대신 아이디로 가입하고, 학기·수업 선택 없이 아래 course 메뉴로 바로 들어감
    { id: 'gen', name: '일반 이용자', short: '일반', ini: ' ', color: '#E0705E', general: true, course: 'health' }
  ],

  years: ['2027'],
  defaultYear: '2027',
  semesters: ['1학기', '2학기'],
  defaultSemester: '1학기',

  // 메뉴(콘텐츠) 종류
  modules: {
    lab:   { name: '가상 실험실',   desc: '주차별 실험 · 변수 조절', bg: '#A2F2DC', emoji: '🧪', icon: 'M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3M7 15h10' },
    rx:    { name: '운동처방 가이드', desc: 'FITT-VP · 대상자별 처방', bg: '#DFD7FF', emoji: '📋', icon: 'M5 4h14v17H5zM9 4V3h6v1M8 13h2l1.5-3 2 6 1.5-3h1' },
    coach: { name: '건강 코칭 센터', desc: '식사·운동 기록 · 맞춤 코칭 · 리포트', view: 'coach', bg: '#A2F2DC', emoji: '🍽️', icon: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10zM7 12h3l1.5-3 2 5 1-2H17' },
    habit: { name: '운동 실천 기록', desc: '운동 체크인 · 주간 목표', view: 'habit', bg: '#FFC93C', emoji: '👟', icon: 'M5 5h14v16H5zM3 9h18M8 3v4M16 3v4M9 15l2 2 4-4' },
    body:  { name: '체성분 분석실',  desc: '결과지 사진 · 자동 해설 · 변화', view: 'body',   bg: '#A2F2DC', emoji: '📊', icon: 'M4 20V10M10 20V4M16 20v-7M22 20H2' },
    calc:  { name: '계산기 공방',    desc: '칼로리 · METs · 1RM', view: 'calc',   bg: '#FFF2BA', emoji: '🧮', icon: 'M5 3h14v18H5zM8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01' },
    quiz:  { name: '퀴즈 아레나',    desc: '핵심 개념 · 오답노트',   bg: '#FFD4DF', emoji: '💡', icon: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4' }
  },

  // 교과목별로 보일 메뉴 (교수자가 켜고 끌 수 있게 될 예정)
  courses: [
    { id: 'phys', name: '운동생리학', mods: ['lab', 'calc', 'quiz'], quest: '이번 주 실험 1개 완료하기' },
    { id: 'anat', name: '기능해부학', mods: ['quiz'], quest: '핵심 개념 퀴즈 1세트 풀기' },
    { id: 'rx', name: '운동처방론', mods: ['rx', 'calc', 'body', 'quiz'], quest: '대상자 1명 처방 카드 만들기' },
    { id: 'diet', name: '운동과 다이어트', mods: ['coach', 'habit', 'body', 'calc', 'quiz'], quest: '' },
    { id: 'meas', name: '체육측정평가 및 통계학', mods: ['body', 'calc', 'quiz'], quest: '측정값 1회 기록하기' },
    // general: 일반 이용자용 (학생의 수업 선택 화면에는 나오지 않음). 메뉴는 like 과목과 같고 without만 뺌
    { id: 'health', name: '건강 관리', like: 'diet', without: ['quiz'], mods: [], quest: '', general: true }
  ],

  // 캐릭터 꾸미기 선택지
  avatarOptions: {
    genders: [['f', '여학생'], ['m', '남학생']],
    skins: [['#FFE3CC', '밝은 피부'], ['#FFD9B8', '보통 피부'], ['#E8B48A', '구릿빛 피부'], ['#B9825A', '갈색 피부']],
    hairStyles: {
      f: [['bob', '단발'], ['long', '긴 머리'], ['pony', '양갈래'], ['wave', '웨이브']],
      m: [['short', '짧은 머리'], ['part', '가르마'], ['side', '댄디컷'], ['curly', '컬펌']]
    },
    hairColors: [['#3A2E2A', '흑갈색'], ['#8A5A3B', '갈색']],
    eyes: [['round', '반짝눈'], ['happy', '웃는 눈'], ['dot', '동그란 눈'], ['spark', '왕눈이']],
    mouths: [['smile', '미소'], ['grin', '활짝'], ['oh', '오!'], ['calm', '새침']],
    accs: [['none', '없음'], ['cap', '캡모자'], ['glasses', '안경']],
    arts: [['2d', '2D'], ['3d', '3D'], ['pixel', '픽셀']]
  },

  // 교수자 비밀번호 확인값 (비밀번호 자체는 저장하지 않음, PBKDF2-SHA256)
  // 비밀번호를 바꾸려면 새 확인값을 만들어 아래 세 값을 바꿉니다.
  teacherKey: { salt: '46b15d4aaac875302c33c0bcc9aea851', iter: 600000, check: 'bbace99dd38f72a028a55423709ee1fd1ce9a87e91f40bee10428ddc0e99bdfd' },

  // 주간 신체활동 목표 (WHO, 2020: 성인 주 150–300분 중강도)
  weeklyGoalMin: 150,

  // 레벨 1~5가 되는 데 필요한 누적 XP
  levels: {
    student: [0, 100, 250, 450, 700],
    // 일반 이용자: 학기가 없으므로 건강 습관을 이어 간 기간에 맞춤 (js/progress.js)
    general: [0, 150, 600, 1100, 1900]
  }
};
// like가 있는 과목은 그 과목의 메뉴를 따라감
window.APP_CONFIG.courses.forEach((c, i, all) => { if (c.like) c.mods = all.find((x) => x.id === c.like).mods.filter((m) => c.without.indexOf(m) < 0); });
