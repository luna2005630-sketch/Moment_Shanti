import type {
  AttendanceRecord,
  DailyCondition,
  PoseFeedbackReport,
  PracticeRecord,
  ScreenId,
  UserProfile,
  YogaPose,
  YogaRoutine,
} from '../types/yoga';

export const APP_IMAGES = {
  splash: '/src/assets/images/splash_healing_yoga_1795693037203.jpg',
  homeMorning: '/src/assets/images/home_routine_morning_1795693037737.jpg',
  poseStretch: '/src/assets/images/pose_gentle_stretch_1795693038140.jpg',
  poseChild: '/src/assets/images/pose_child_relax_1795693038684.jpg',
  poseTree: '/src/assets/images/pose_tree_balance_1795693039925.jpg',
} as const;

export const SLOGAN = '나를 위한 순간, 평온을 만나다.';
export const BRAND_NAME = '모먼트샨티';
export const BRAND_SUB = 'Moment Shanti';

/**
 * 데모 전용 기본 사용자 프로필
 * - 추후 Firebase Authentication 및 Firestore 연동 시 실제 회원 문서로 대체됩니다.
 */
export const DEMO_USER: UserProfile = {
  id: 'demo-user-01',
  loginId: 'shanti_user',
  name: '서연',
  email: 'seoyeon@momentshanti.kr',
  experienceLevel: '초보자',
  medicalConditions: ['없음'],
  painAreas: ['목·어깨', '허리·골반'],
  focusAreas: ['목·어깨', '허리·골반'],
  goals: ['힐링', '체형 관리'],
  flexibilityLevel: '보통',
  weeklyFrequency: '주 3~4회',
  preferredIntensity: '부드러운 이완',
  availableEquipment: ['요가 매트'],
  ageGroup: '30대',
  precautions: '오른쪽 어깨가 뻐근할 때는 무리하지 않기',
  healthConsentAgreed: true,
  healthConsentAt: '2026-11-26',
  preferredMinutes: 15,
  weeklyTargetDays: 4,
  voiceGuideEnabled: true,
  reminderEnabled: true,
  reminderTime: '21:00',
  dataSource: 'demo',
};

export const INITIAL_REGISTERED_ACCOUNTS = [
  {
    loginId: 'shanti_user',
    password: 'shanti1234!',
    profile: DEMO_USER,
  },
];

/**
 * 데모 전용 오늘의 컨디션 초기값 (입력 전 기본 안내용)
 */
export const DEMO_INITIAL_CONDITION: DailyCondition = {
  date: '2026-11-26',
  muscleSoreness: 3,
  availableMinutes: 15,
  mood: '보통',
  symptoms: [],
  soreArea: '목·어깨',
  updatedAt: '입력 전 기본값',
  dataSource: 'demo',
};

/**
 * 요가 동작 라이브러리 (콘텐츠 마스터 데이터)
 */
export const YOGA_POSES: YogaPose[] = [
  {
    id: 'pose-seated-side',
    koreanName: '앉은 옆구리 늘리기',
    sanskritName: 'Parsva Sukhasana',
    durationSec: 60,
    difficulty: '경험 없음',
    targetArea: '목·어깨',
    imageUrl: APP_IMAGES.poseStretch,
    summary: '굳어 있던 목과 어깨 옆선, 갈비뼈 사이를 부드럽게 열어 호흡을 편안하게 만들어주는 동작입니다.',
    breathingGuide: '들이마시며 팔을 하늘로 길게 올리고, 내쉬는 숨에 천천히 옆으로 기울입니다.',
    steps: [
      '두 다리를 편안하게 교차해 앉고, 엉덩이 양쪽이 매트에 고르게 닿도록 합니다.',
      '왼손 끝을 매트 옆 바닥에 가볍게 짚어 몸의 중심을 지지합니다.',
      '숨을 깊이 마시며 오른팔을 귀 옆으로 부드럽게 들어 올립니다.',
      '내쉬며 상체를 왼쪽으로 기울이고, 오른 엉덩이가 뜨지 않게 지그시 눌러줍니다.',
      '어깨가 귀에 가까워지지 않도록 낮춘 상태에서 5번 고르게 호흡합니다.',
    ],
    beginnerTip: '가부좌가 불편하다면 엉덩이 아래에 얇은 쿠션이나 접은 담요를 깔아 무릎 높이를 낮춰보세요.',
    videoPreviewDurationSec: 45,
  },
  {
    id: 'pose-child-rest',
    koreanName: '아기 자세 휴식',
    sanskritName: 'Balasana',
    durationSec: 90,
    difficulty: '경험 없음',
    targetArea: '허리·골반',
    imageUrl: APP_IMAGES.poseChild,
    summary: '허리와 등 근육의 긴장을 온전히 내려놓고 마음을 고요하게 가라앉히는 대표적인 회복 자세입니다.',
    breathingGuide: '숨을 마실 때 등 뒤가 넓어지는 느낌을 받고, 내쉴 때 이마와 어깨의 힘을 바닥에 내려놓습니다.',
    steps: [
      '무릎을 매트 너비만큼 편안하게 벌리고 발끝은 뒤로 모아 엉덩이를 뒤꿈치에 둡니다.',
      '숨을 내쉬며 상체를 천천히 앞으로 숙여 이마를 매트에 가볍게 대어줍니다.',
      '양팔은 앞으로 길게 뻗거나, 어깨가 편한 위치에 살짝 굽혀 내려놓습니다.',
      '눈을 감고 복부가 허벅지 사이에서 부드럽게 부풀어 오르는 감각에 집중합니다.',
    ],
    beginnerTip: '이마가 바닥에 닿기 어렵거나 목이 불편하면 양손을 포개어 이마 아래에 받쳐주세요.',
    videoPreviewDurationSec: 60,
  },
  {
    id: 'pose-tree-balance',
    koreanName: '나무 자세 균형',
    sanskritName: 'Vrksasana',
    durationSec: 60,
    difficulty: '초보자',
    targetArea: '다리·부종',
    imageUrl: APP_IMAGES.poseTree,
    summary: '하체의 붓기를 완화하고 흔들리는 마음을 한 점에 모아 집중력과 균형 감각을 길러줍니다.',
    breathingGuide: '흔들림이 느껴질 때마다 내쉬는 숨과 함께 발바닥이 바닥을 부드럽게 누르는 감각을 느껴보세요.',
    steps: [
      '두 발을 골반 너비로 두고 바르게 선 뒤, 시선은 정면 한 곳에 편안하게 고정합니다.',
      '체중을 왼발로 천천히 옮기고 오른발을 들어 종아리 안쪽이나 발목 옆에 가볍게 댑니다.',
      '무릎 관절을 직접 누르지 않도록 주의하며 골반이 정면을 향하게 유지합니다.',
      '양손을 가슴 앞에서 합장하고, 안정감이 느껴지면 5~6회 고르게 호흡합니다.',
    ],
    beginnerTip: '균형 잡기가 처음이라면 발끝을 바닥에 살짝 댄 채 뒤꿈치만 복숭아뼈에 대어도 충분한 효과가 있습니다.',
    videoPreviewDurationSec: 50,
  },
];

/**
 * AI 맞춤형 요가 루틴 목록
 */
export const YOGA_ROUTINES: YogaRoutine[] = [
  {
    id: 'routine-neck-shoulder',
    title: '뭉친 목과 어깨를 푸는 오후의 쉼표',
    subtitle: '상체 긴장 완화 · 깊은 호흡 회복',
    focusArea: '목·어깨',
    recommendedForMood: ['보통', '좋지 않음'],
    totalMinutes: 15,
    level: '경험 없음',
    coverImageUrl: APP_IMAGES.homeMorning,
    description:
      '책상 앞에 오래 앉아 뻐근해진 목선과 승모근을 무리 없이 풀어주고, 굳었던 호흡을 부드럽게 되돌려주는 15분 맞춤 루틴입니다.',
    poseIds: ['pose-seated-side', 'pose-child-rest', 'pose-tree-balance'],
  },
  {
    id: 'routine-lower-back',
    title: '허리와 골반을 감싸는 따뜻한 이완',
    subtitle: '하부 요추 휴식 · 숙면 준비',
    focusArea: '허리·골반',
    recommendedForMood: ['좋지 않음', '보통'],
    totalMinutes: 15,
    level: '경험 없음',
    coverImageUrl: APP_IMAGES.poseChild,
    description:
      '하루 종일 쌓인 허리의 피로를 바닥에 내려놓고, 골반 주변의 순환을 도와 깊은 휴식으로 이어지는 루틴입니다.',
    poseIds: ['pose-child-rest', 'pose-seated-side', 'pose-tree-balance'],
  },
  {
    id: 'routine-leg-circulation',
    title: '가벼운 다리와 맑은 균형을 위한 흐름',
    subtitle: '하체 순환 · 바른 중심 찾기',
    focusArea: '다리·부종',
    recommendedForMood: ['매우 좋음', '좋음'],
    totalMinutes: 25,
    level: '초보자',
    coverImageUrl: APP_IMAGES.poseTree,
    description:
      '서 있거나 걸으며 무거워진 다리의 붓기를 덜어내고, 바른 정렬과 균형 감각을 깨워주는 전신 흐름입니다.',
    poseIds: ['pose-tree-balance', 'pose-seated-side', 'pose-child-rest'],
  },
  {
    id: 'routine-full-body-flow',
    title: '온몸의 순환을 깨우는 부드러운 전신 흐름',
    subtitle: '전신 순환 · 호흡과 에너지 균형',
    focusArea: '전신 순환',
    recommendedForMood: ['매우 좋음', '좋음', '보통'],
    totalMinutes: 20,
    level: '초보자',
    coverImageUrl: APP_IMAGES.homeMorning,
    description:
      '머리부터 발끝까지 굳어 있던 근육을 호흡과 함께 고르게 깨우고, 편안한 이완으로 마무리하는 전신 순환 루틴입니다.',
    poseIds: ['pose-easy-breath', 'pose-cat-cow', 'pose-savasana'],
  },
];

/**
 * 데모 전용 2026년 11월 출석 및 운동 완료 기록 (shanti_user 테스트용 샘플 데이터)
 */
export const DEMO_ATTENDANCE_RECORDS: AttendanceRecord[] = [
  {
    date: '2026-11-03',
    routineTitle: '잠들기 전 10분 호흡 명상',
    durationMinutes: 10,
    moodAfter: '마음이 한결 가벼워졌어요',
    workoutCompleted: true,
    dataSource: 'demo',
  },
  {
    date: '2026-11-06',
    routineTitle: '뭉친 목과 어깨를 푸는 오후의 쉼표',
    durationMinutes: 15,
    moodAfter: '어깨가 가뿐해요',
    workoutCompleted: true,
    dataSource: 'demo',
  },
  {
    date: '2026-11-10',
    routineTitle: '오늘의 컨디션 체크 출석',
    durationMinutes: 0,
    moodAfter: '컨디션만 기록하고 편안히 쉬었어요',
    workoutCompleted: false,
    dataSource: 'demo',
  },
  {
    date: '2026-11-14',
    routineTitle: '가벼운 다리와 맑은 균형을 위한 흐름',
    durationMinutes: 25,
    moodAfter: '몸이 개운하게 깨어났어요',
    workoutCompleted: true,
    dataSource: 'demo',
  },
  {
    date: '2026-11-18',
    routineTitle: '뭉친 목과 어깨를 푸는 오후의 쉼표',
    durationMinutes: 15,
    moodAfter: '호흡이 깊어졌어요',
    workoutCompleted: true,
    dataSource: 'demo',
  },
  {
    date: '2026-11-22',
    routineTitle: '오늘의 컨디션 체크 출석',
    durationMinutes: 0,
    moodAfter: '가벼운 휴식을 선택했어요',
    workoutCompleted: false,
    dataSource: 'demo',
  },
  {
    date: '2026-11-24',
    routineTitle: '잠들기 전 10분 호흡 명상',
    durationMinutes: 12,
    moodAfter: '숙면할 준비가 되었어요',
    workoutCompleted: true,
    dataSource: 'demo',
  },
];

/**
 * 데모 전용 수련 및 AI 자세 분석 기록 (샘플 데이터)
 */
export const DEMO_PRACTICE_RECORDS: PracticeRecord[] = [
  {
    id: 'demo-rec-1',
    dateLabel: '11월 24일 (화)',
    isoDate: '2026-11-24',
    routineTitle: '잠들기 전 10분 호흡 명상',
    poseName: '아기 자세 휴식',
    durationMinutes: 12,
    type: '루틴',
    summaryNote: '호흡을 길게 내쉬며 등과 어깨 긴장을 내려놓았어요.',
    dataSource: 'demo',
  },
  {
    id: 'demo-rec-2',
    dateLabel: '11월 22일 (일)',
    isoDate: '2026-11-22',
    routineTitle: '뭉친 목과 어깨를 푸는 오후의 쉼표',
    poseName: '앉은 옆구리 늘리기',
    durationMinutes: 15,
    type: '자세 분석',
    summaryNote: '어깨 높이가 한결 고르게 맞춰졌어요. 다음엔 호흡을 조금 더 길게 유지해보세요.',
    score: 88,
    dataSource: 'demo',
  },
  {
    id: 'demo-rec-3',
    dateLabel: '11월 18일 (수)',
    isoDate: '2026-11-18',
    routineTitle: '가벼운 다리와 맑은 균형을 위한 흐름',
    poseName: '나무 자세 균형',
    durationMinutes: 25,
    type: '자세 분석',
    summaryNote: '왼쪽 지지 다리의 중심이 안정적이었어요.',
    score: 84,
    dataSource: 'demo',
  },
];

/**
 * 데모 전용 AI 자세 피드백 리포트 기본 샘플
 */
export const DEMO_FEEDBACK_REPORT: PoseFeedbackReport = {
  id: 'demo-feedback-01',
  poseId: 'pose-seated-side',
  poseName: '앉은 옆구리 늘리기',
  routineTitle: '뭉친 목과 어깨를 푸는 오후의 쉼표',
  durationMinutes: 15,
  completedAt: '방금 전 (데모 분석 예시)',
  overallBalanceText: '안정적인 호흡과 편안한 상체 정렬',
  overallScore: 89,
  metrics: [
    {
      label: '양쪽 어깨 균형',
      score: 92,
      statusText: '매우 편안함',
      advice: '귀와 어깨 사이의 거리가 잘 유지되어 불필요한 긴장이 적었어요.',
    },
    {
      label: '척추 측면 곡선',
      score: 86,
      statusText: '좋은 흐름',
      advice: '상체가 앞으로 쏠리지 않고 옆으로 부드럽게 열렸어요. 조금 더 깊게 늘려도 좋아요.',
    },
    {
      label: '호흡 안정 리듬',
      score: 90,
      statusText: '차분함',
      advice: '내쉬는 숨에 맞춰 천천히 내려가는 템포가 아주 안정적이었어요.',
    },
  ],
  warmComment:
    '무리하게 깊이 내려가지 않고 지금 내 몸이 허락하는 만큼만 편안하게 늘려주신 점이 참 좋아요. 오른쪽 골반이 바닥을 안정적으로 지켜주어 옆구리 이완 효과가 잘 전달되었습니다.',
  nextSuggestion: '이어서 1분간 아기 자세로 머물며 풀린 어깨를 가만히 느껴보세요.',
  dataSource: 'demo',
};

/**
 * 전체 13개 화면 빠른 이동용 메타 정보 (프로필/데모 탐색기에서 활용)
 */
export const ALL_SCREENS_INDEX: Array<{
  num: string;
  id: ScreenId | 'conditionModal';
  title: string;
  desc: string;
}> = [
  { num: '01', id: 'splash', title: '앱 실행 첫 화면', desc: '브랜드 슬로건 및 시작 선택' },
  { num: '02', id: 'signup', title: '3단계 회원가입 화면', desc: '기본정보 · 요가경험 · 목표' },
  { num: '03', id: 'login', title: '로그인 및 계정 찾기', desc: '로그인, 데모 체험, 계정 찾기' },
  { num: '04', id: 'home', title: '홈 화면', desc: '오늘의 추천 루틴과 주간 흐름' },
  { num: '05', id: 'conditionModal', title: '오늘의 컨디션 입력 팝업', desc: '기분·부위·시간 맞춤 설정' },
  { num: '06', id: 'calendar', title: '출석 달력', desc: '월간 수련 스탬프 및 일별 요약' },
  { num: '07', id: 'routine', title: 'AI 맞춤형 요가 루틴 추천', desc: '컨디션 기반 시퀀스 제안' },
  { num: '08', id: 'poseDetail', title: '요가 동작 사진 및 영상 소개', desc: '동작 단계, 호흡법, 시뮬레이션' },
  { num: '09', id: 'cameraGuide', title: '카메라 설치 가이드', desc: '초보자를 위한 거치·조명 안내' },
  { num: '10', id: 'poseCamera', title: '스켈레톤 기반 요가 촬영', desc: '자세 관절 오버레이 및 타이머' },
  { num: '11', id: 'feedback', title: 'AI 자세 피드백 화면', desc: '부드러운 정렬 분석과 코칭' },
  { num: '12', id: 'records', title: '나의 기록들 화면', desc: '루틴 및 자세 분석 히스토리' },
  { num: '13', id: 'profile', title: '프로필 및 설정 화면', desc: '수련 목표, 알림, 데모 안내' },
];
