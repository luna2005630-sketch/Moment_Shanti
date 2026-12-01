import type {
  AdditionalSymptom,
  ConditionMood,
  DailyCondition,
  DailyLogDocument,
} from '../types/yoga';

const DAILY_LOGS_STORAGE_KEY = 'moment_shanti_daily_logs_v1';

export const MOOD_OPTIONS: Array<{
  value: ConditionMood;
  emoji: string;
  label: string;
}> = [
  { value: '매우 좋음', emoji: '😍', label: '매우 좋음' },
  { value: '좋음', emoji: '😊', label: '좋음' },
  { value: '보통', emoji: '😐', label: '보통' },
  { value: '좋지 않음', emoji: '😞', label: '좋지 않음' },
  { value: '매우 좋지 않음', emoji: '😫', label: '매우 좋지 않음' },
];

export const ADDITIONAL_SYMPTOM_OPTIONS: AdditionalSymptom[] = [
  '수면 부족',
  '피로감',
  '스트레스',
  '감기 기운',
  '관절 통증',
  '어지러움',
  '기타',
];

export const WORKOUT_DURATION_OPTIONS = [10, 15, 20, 25, 30, 35, 40, 45, 50];

/**
 * Firestore `users/{userId}/dailyLogs/{kstDate}` 문서 ID 생성 규칙
 */
export function buildDailyLogDocId(userId: string, kstDate: string): string {
  return `${userId}_${kstDate}`;
}

/**
 * 위험 증상 여부 및 안전 안내 메시지 평가
 * - 어지러움, 관절 통증, 감기 기운, 심한 근육통(8 이상), 매우 좋지 않음 상태 시 운동 중단 및 상담 권고
 */
export function evaluateSafetyRisk(condition: DailyCondition): {
  isRisky: boolean;
  reasons: string[];
  guidanceTitle: string;
  guidanceBody: string;
} {
  const reasons: string[] = [];

  if (condition.symptoms.includes('어지러움')) {
    reasons.push('어지러움');
  }
  if (condition.symptoms.includes('관절 통증')) {
    reasons.push('관절 통증');
  }
  if (condition.symptoms.includes('감기 기운')) {
    reasons.push('감기 기운');
  }
  if (condition.muscleSoreness >= 8) {
    reasons.push(`높은 근육통(${condition.muscleSoreness}단계)`);
  }
  if (condition.mood === '매우 좋지 않음') {
    reasons.push('컨디션 매우 좋지 않음');
  }

  if (reasons.length === 0) {
    return {
      isRisky: false,
      reasons: [],
      guidanceTitle: '',
      guidanceBody: '',
    };
  }

  return {
    isRisky: true,
    reasons,
    guidanceTitle: '오늘은 요가 수련을 잠시 멈추고 쉬어가는 것을 권장해요',
    guidanceBody: `${reasons.join(', ')} 증상이 확인되었습니다. 무리한 동작은 통증이나 컨디션 저하를 키울 수 있으니 오늘은 운동을 중단하고 충분히 휴식을 취해 주세요. 증상이 계속되거나 악화된다면 의료진 등 전문가와 상담하시길 권해드려요.`,
  };
}

export function loadAllDailyLogs(): Record<string, DailyLogDocument> {
  try {
    const raw = window.localStorage.getItem(DAILY_LOGS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, DailyLogDocument>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveAllDailyLogs(logs: Record<string, DailyLogDocument>): void {
  try {
    window.localStorage.setItem(DAILY_LOGS_STORAGE_KEY, JSON.stringify(logs));
  } catch {
    // Ignore storage quota errors
  }
}

export function getUserDailyLogs(
  logs: Record<string, DailyLogDocument>,
  userId: string
): DailyLogDocument[] {
  return Object.values(logs)
    .filter((doc) => doc.userId === userId)
    .sort((a, b) => a.kstDate.localeCompare(b.kstDate));
}
