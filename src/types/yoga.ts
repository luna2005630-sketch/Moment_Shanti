export type ScreenId =
  | 'splash'
  | 'signup'
  | 'login'
  | 'home'
  | 'calendar'
  | 'routine'
  | 'poseDetail'
  | 'cameraGuide'
  | 'poseCamera'
  | 'feedback'
  | 'records'
  | 'profile';

export type YogaExperienceLevel =
  | '경험 없음'
  | '초보자'
  | '중급자'
  | '상급자'
  | '코치';

export type ConditionMood =
  | '매우 좋음'
  | '좋음'
  | '보통'
  | '좋지 않음'
  | '매우 좋지 않음';

export type AdditionalSymptom =
  | '수면 부족'
  | '피로감'
  | '스트레스'
  | '감기 기운'
  | '관절 통증'
  | '어지러움'
  | '기타';

export type BodyFocusArea = '목·어깨' | '허리·골반' | '다리·부종' | '전신 순환';

export type YogaGoal =
  | '힐링'
  | '체력 증진'
  | '다이어트'
  | '대회 준비'
  | '유연성 향상'
  | '체형 관리';

export type YogaStyleType =
  | '하타 요가'
  | '인 요가'
  | '빈야사 요가'
  | '아쉬탕가 기반 요가'
  | '회복·호흡 중심 요가';

export type YogaRoutinePhase =
  | '준비 운동'
  | '본 운동'
  | '호흡'
  | '휴식'
  | '마무리 운동';

export interface VerifiedYogaPose {
  id: string;
  koreanName: string;
  sanskritName: string;
  defaultPhase: YogaRoutinePhase;
  yogaStyles: YogaStyleType[];
  difficulty: '경험 없음' | '초보자' | '중급자';
  intensityLevel: 1 | 2 | 3;
  targetArea: BodyFocusArea;
  imageUrl: string;
  videoUrl: string;
  defaultDurationSec: number;
  minDurationSec: number;
  maxDurationSec: number;
  summary: string;
  steps: string[];
  breathingGuide: string;
  cautions: string[];
  contraindications: string[];
  easierAlternativeId: string;
  easierAlternativeName: string;
  easierAlternativeGuide: string;
}

export interface RecommendedPoseStep {
  order: number;
  phase: YogaRoutinePhase;
  pose: VerifiedYogaPose;
  durationSec: number;
  aiCoachingTip: string;
}

export interface AiRoutineRecommendation {
  id: string;
  generatedAt: string;
  yogaType: YogaStyleType | string;
  title: string;
  reason: string;
  safetyNote: string;
  safetyPaused: boolean;
  totalMinutes: number;
  difficultyLabel: string;
  poseCount: number;
  steps: RecommendedPoseStep[];
}

export interface UserProfile {
  id: string;
  loginId: string;
  name: string;
  email: string;
  experienceLevel: YogaExperienceLevel;
  medicalConditions: string[];
  medicalNote?: string;
  painAreas: string[];
  focusAreas: BodyFocusArea[];
  goals: string[];
  flexibilityLevel: string;
  weeklyFrequency: string;
  preferredIntensity: string;
  availableEquipment: string[];
  ageGroup: string;
  precautions?: string;
  healthConsentAgreed: boolean;
  healthConsentAt?: string;
  preferredMinutes: 10 | 15 | 25;
  weeklyTargetDays: number;
  voiceGuideEnabled: boolean;
  reminderEnabled: boolean;
  reminderTime: string;
  fontSizePreference?: 'normal' | 'large' | 'xlarge';
  cameraEnabled?: boolean;
  saveVideoEnabled?: boolean;
  /** 'demo' indicates pre-seeded sample account before Firebase Auth integration */
  dataSource: 'demo' | 'session';
}

export interface RegisteredAccount {
  loginId: string;
  password: string;
  profile: UserProfile;
}

export interface DailyCondition {
  /** Asia/Seoul 기준 YYYY-MM-DD */
  date: string;
  muscleSoreness: number; // 0 ~ 10 단계
  availableMinutes: number; // 10 ~ 50분 (5분 단위)
  mood: ConditionMood;
  symptoms: AdditionalSymptom[];
  otherSymptomNote?: string;
  soreArea: BodyFocusArea;
  updatedAt: string;
  dataSource: 'demo' | 'session';
}

/**
 * 향후 Firestore `users/{userId}/dailyLogs/{kstDate}` 문서와 1:1 매핑되는 구조
 */
export interface DailyLogDocument {
  /** Firestore 문서 ID 규칙: `${userId}_${kstDate}` */
  docId: string;
  userId: string;
  /** 대한민국 표준시(Asia/Seoul) 날짜 YYYY-MM-DD */
  kstDate: string;
  attended: boolean;
  attendedAt: string;
  workoutCompleted: boolean;
  workoutTitle?: string;
  workoutMinutes?: number;
  condition: DailyCondition;
  dataSource: 'demo' | 'session';
}

export interface YogaPose {
  id: string;
  koreanName: string;
  sanskritName: string;
  durationSec: number;
  difficulty: YogaExperienceLevel;
  targetArea: BodyFocusArea;
  imageUrl: string;
  videoUrl?: string;
  summary: string;
  breathingGuide: string;
  steps: string[];
  cautions?: string[];
  beginnerTip: string;
  videoPreviewDurationSec: number;
}

export interface YogaRoutine {
  id: string;
  title: string;
  subtitle: string;
  focusArea: BodyFocusArea;
  recommendedForMood: ConditionMood[];
  totalMinutes: number;
  level: YogaExperienceLevel;
  coverImageUrl: string;
  description: string;
  poseIds: string[];
}

export interface AttendanceRecord {
  date: string; // YYYY-MM-DD (Asia/Seoul)
  routineTitle: string;
  durationMinutes: number;
  moodAfter: string;
  workoutCompleted?: boolean;
  dataSource: 'demo' | 'session';
}

export type PoseFramingType = 'standing' | 'seated_front' | 'floor_side';

export type YogaSessionMode = 'camera' | 'no-camera';

export interface PoseLandmarkPoint {
  x: number;
  y: number;
  z: number;
  visibility: number;
}

export interface PoseLandmarkFrame {
  timestampMs: number;
  landmarks: PoseLandmarkPoint[];
  avgVisibility: number;
  fullBodyInFrame: boolean;
}

export interface PoseJointAngleMetrics {
  detectedPoseFrames: number;
  leftKneeDeg: number | null;
  rightKneeDeg: number | null;
  leftHipDeg: number | null;
  rightHipDeg: number | null;
  leftElbowDeg: number | null;
  rightElbowDeg: number | null;
  shoulderTiltPct: number | null;
  hipTiltPct: number | null;
  trunkLeanDeg: number | null;
  movementStabilityScore: number | null;
  swayVariancePct: number | null;
  kinematicNotes: string[];
}

export interface PosePostureAnalysis {
  accuracyScore: number | null;
  accuracyLabel: string;
  goodPoints: string[];
  riskOrCorrections: string[];
  improvementMethods: string[];
  cautions: string[];
  confidenceAndLimitations: string;
  criteriaSource: string;
  coachingAdvice: string;
}

export interface RecordedPoseSessionItem {
  sessionId?: string;
  order: number;
  poseId: string;
  poseName: string;
  sanskritName?: string;
  referenceImageUrl?: string;
  targetDurationSec: number;
  actualDurationSec: number;
  completed: boolean;
  skipped: boolean;
  mode: YogaSessionMode;
  videoBlobUrl?: string;
  videoStorageKey?: string;
  videoMimeType?: string;
  videoSizeBytes?: number;
  snapshotDataUrls?: string[];
  landmarkFrames: PoseLandmarkFrame[];
  avgConfidence: number | null;
  fullBodyRatio: number | null;
  kinematics?: PoseJointAngleMetrics;
  postureAnalysis?: PosePostureAnalysis;
  recordedAt: string;
}

export interface PostureMetric {
  label: string;
  score: number; // 0-100
  statusText: string;
  advice: string;
}

export interface PoseFeedbackReport {
  id: string;
  sessionId?: string;
  isoDate?: string;
  poseId: string;
  poseName: string;
  routineTitle: string;
  durationMinutes: number;
  actualDurationSec?: number;
  completedAt: string;
  overallBalanceText: string;
  overallScore: number | null;
  metrics: PostureMetric[];
  warmComment: string;
  nextSuggestion: string;
  overallGoodPoints?: string[];
  overallRiskPoints?: string[];
  analysisConfidenceSummary?: string;
  measurementLimitations?: string;
  analysisStatus?: 'idle' | 'analyzing' | 'completed' | 'insufficient' | 'error';
  analysisError?: string;
  mode?: YogaSessionMode;
  recordedItems?: RecordedPoseSessionItem[];
  measuredFramesTotal?: number;
  avgLandmarkConfidence?: number | null;
  fullBodyFramingRatio?: number | null;
  dataSource: 'demo' | 'session';
}

export interface PracticeRecord {
  id: string;
  sessionId?: string;
  dateLabel: string;
  isoDate: string;
  completedTimeLabel?: string;
  routineTitle: string;
  poseName: string;
  durationMinutes: number;
  actualDurationSec?: number;
  type: '루틴' | '자세 분석';
  summaryNote: string;
  goodPointsSummary?: string;
  improvementSummary?: string;
  poseCount?: number;
  score?: number;
  recordedItems?: RecordedPoseSessionItem[];
  feedbackReport?: PoseFeedbackReport;
  dataSource: 'demo' | 'session';
}
