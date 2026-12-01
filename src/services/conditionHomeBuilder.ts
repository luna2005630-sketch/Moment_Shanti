import { VERIFIED_YOGA_POSES, getVerifiedPoseById } from '../data/yogaPoseDb';
import type {
  AiRoutineRecommendation,
  BodyFocusArea,
  DailyCondition,
  UserProfile,
  VerifiedYogaPose,
  YogaExperienceLevel,
  YogaStyleType,
} from '../types/yoga';

export interface HomeRoutinePresentation {
  focusLabel: string;
  yogaStyle: string;
  title: string;
  ment: string;
  durationMinutes: number;
  levelLabel: YogaExperienceLevel | string;
  estimatedPoseCount: number;
  coverImageUrl: string;
  previewPoses: VerifiedYogaPose[];
}

function inferYogaStyle(
  user: UserProfile,
  condition: DailyCondition
): YogaStyleType {
  const hasFatigue =
    condition.symptoms.includes('피로감') ||
    condition.symptoms.includes('수면 부족') ||
    condition.symptoms.includes('스트레스');

  if (condition.muscleSoreness >= 5 || condition.mood === '좋지 않음' || hasFatigue) {
    return '회복·호흡 중심 요가';
  }
  if (user.goals.includes('유연성 향상')) {
    return '인 요가';
  }
  if (
    user.goals.includes('다이어트') &&
    (condition.mood === '매우 좋음' || condition.mood === '좋음')
  ) {
    return '빈야사 요가';
  }
  if (
    user.goals.includes('체력 증진') &&
    user.experienceLevel !== '경험 없음' &&
    condition.muscleSoreness <= 3
  ) {
    return '아쉬탕가 기반 요가';
  }
  return '하타 요가';
}

function getPreviewPosesForArea(
  area: BodyFocusArea,
  condition: DailyCondition,
  user: UserProfile
): VerifiedYogaPose[] {
  const isGentleDay =
    condition.muscleSoreness >= 5 ||
    condition.mood === '좋지 않음' ||
    condition.symptoms.includes('피로감') ||
    condition.symptoms.includes('수면 부족') ||
    user.preferredIntensity === '아주 편안한 이완';

  const isEnergetic =
    !isGentleDay &&
    ((condition.mood === '매우 좋음' || condition.mood === '좋음') &&
      condition.muscleSoreness <= 3 &&
      (user.goals.includes('체력 증진') ||
        user.goals.includes('다이어트') ||
        user.preferredIntensity === '땀이 나는 활력' ||
        user.preferredIntensity === '적당한 운동감'));

  const idsByArea: Record<BodyFocusArea, string[]> = {
    '전신 순환': isGentleDay
      ? ['pose-alternate-nostril', 'pose-sphinx', 'pose-supine-twist']
      : isEnergetic
      ? ['pose-upward-salute', 'pose-warrior-one', 'pose-chair-flow']
      : ['pose-upward-salute', 'pose-downward-dog', 'pose-savasana'],
    '목·어깨': isGentleDay
      ? ['pose-eagle-arms', 'pose-thread-needle', 'pose-child-rest']
      : ['pose-seated-side', 'pose-puppy-stretch', 'pose-cobra-gentle'],
    '허리·골반': isGentleDay
      ? ['pose-sphinx', 'pose-figure-four', 'pose-supine-twist']
      : ['pose-cat-cow', 'pose-bridge', 'pose-seated-forward'],
    '다리·부종': isGentleDay
      ? ['pose-legs-up-wall', 'pose-figure-four', 'pose-butterfly-yin']
      : ['pose-low-lunge', 'pose-warrior-two', 'pose-legs-up-wall'],
  };

  const resolved = (idsByArea[area] || idsByArea['전신 순환'])
    .map((id) => getVerifiedPoseById(id))
    .filter((p): p is VerifiedYogaPose => Boolean(p));

  return resolved.length > 0 ? resolved : VERIFIED_YOGA_POSES.slice(0, 3);
}

function getTitleForCondition(
  area: BodyFocusArea,
  condition: DailyCondition
): string {
  const isGentleDay =
    condition.muscleSoreness >= 5 ||
    condition.mood === '좋지 않음' ||
    condition.symptoms.includes('피로감') ||
    condition.symptoms.includes('수면 부족');
  const isHighEnergy =
    (condition.mood === '매우 좋음' || condition.mood === '좋음') &&
    condition.muscleSoreness <= 3;

  switch (area) {
    case '전신 순환':
      if (isGentleDay) return '굳은 몸을 부드럽게 깨우는 전신 순환 회복 요가';
      if (isHighEnergy) return '온몸의 흐름과 활력을 깨우는 전신 순환 요가';
      return '온몸의 순환을 고르게 여는 편안한 전신 요가';
    case '목·어깨':
      if (isGentleDay) return '지친 목과 어깨를 쉬게 해주는 호흡 이완 요가';
      return '뭉친 목과 어깨를 부드럽게 푸는 상체 이완 요가';
    case '허리·골반':
      if (isGentleDay) return '허리와 골반의 긴장을 내려놓는 따뜻한 회복 요가';
      return '허리와 골반의 균형을 되찾는 깊은 이완 요가';
    case '다리·부종':
      if (isGentleDay) return '무거운 다리를 편안하게 비워내는 하체 순환 요가';
      return '가벼운 다리와 바른 중심을 세우는 순환 밸런스 요가';
    default:
      return '오늘의 컨디션에 맞춘 나만의 홈요가';
  }
}

export function buildHomeRoutinePresentation(
  user: UserProfile,
  condition: DailyCondition,
  hasCheckedInToday: boolean,
  aiRoutine: AiRoutineRecommendation | null
): HomeRoutinePresentation {
  const area: BodyFocusArea = condition.soreArea || '전신 순환';
  const yogaStyle = inferYogaStyle(user, condition);
  const previewPoses = getPreviewPosesForArea(area, condition, user);

  // 아직 오늘의 컨디션을 입력하지 않은 경우 안내용 기본 카드
  if (!hasCheckedInToday) {
    const primaryGoal = user.goals?.[0] || '힐링';
    return {
      focusLabel: `${primaryGoal} 중심 맞춤 준비`,
      yogaStyle,
      title: `${user.name}님의 오늘 컨디션에 맞춰 루틴을 준비할게요`,
      ment: `오늘의 기분, 근육통, 풀고 싶은 부위와 운동 시간을 알려주시면 '${primaryGoal}' 목표와 ${user.experienceLevel} 수준에 딱 맞는 요가 루틴과 맞춤 멘트를 바로 제안해드려요.`,
      durationMinutes: condition.availableMinutes || user.preferredMinutes || 15,
      levelLabel: user.experienceLevel,
      estimatedPoseCount: Math.max(5, Math.min(8, Math.round((condition.availableMinutes || 15) / 3))),
      coverImageUrl: '/src/assets/images/home_routine_morning_1795693037737.jpg',
      previewPoses,
    };
  }

  // 이미 Gemini AI 추천이 생성된 상태라면 해당 추천 결과와 동기화
  if (aiRoutine && !aiRoutine.safetyPaused && aiRoutine.steps.length > 0) {
    const aiPreview = aiRoutine.steps.slice(0, 3).map((s) => s.pose);
    return {
      focusLabel: `${area} 케어 · ${aiRoutine.yogaType}`,
      yogaStyle: aiRoutine.yogaType,
      title: aiRoutine.title,
      ment: aiRoutine.reason,
      durationMinutes: aiRoutine.totalMinutes,
      levelLabel: aiRoutine.difficultyLabel,
      estimatedPoseCount: aiRoutine.poseCount,
      coverImageUrl:
        area === '전신 순환'
          ? '/src/assets/images/home_routine_morning_1795693037737.jpg'
          : aiPreview[0]?.imageUrl ||
            '/src/assets/images/home_routine_morning_1795693037737.jpg',
      previewPoses: aiPreview.length > 0 ? aiPreview : previewPoses,
    };
  }

  // 오늘의 컨디션 작성 직후 즉시 컨디션 + 회원가입 정보 기반 제목/멘트/미리보기 동작 생성
  const activeSymptoms: string[] = condition.symptoms.filter(
    (s) => s !== '기타'
  );
  if (condition.otherSymptomNote) {
    activeSymptoms.push(condition.otherSymptomNote);
  }
  const symptomPhrase =
    activeSymptoms.length > 0
      ? `(${activeSymptoms.join(', ')} 상태 반영)`
      : '';

  const title = getTitleForCondition(area, condition);
  const sorenessMent =
    condition.muscleSoreness >= 5
      ? `근육통 ${condition.muscleSoreness}단계를 고려해 무리 없는 이완과 호흡 위주로`
      : condition.muscleSoreness >= 1
      ? `근육통 ${condition.muscleSoreness}단계에 부담이 없도록 편안한 템포로`
      : `가벼운 몸 상태를 살려 호흡과 움직임이 자연스럽게 이어지도록`;
  const userGoalLabel = user.goals?.[0] || '힐링';

  const ment = `오늘 컨디션 '${condition.mood}'${symptomPhrase}과 집중 부위 '${area}'에 맞춰, ${userGoalLabel} 목표(${user.experienceLevel})와 ${sorenessMent} ${condition.availableMinutes}분 동안 진행하는 ${yogaStyle} 루틴을 추천해요.`;

  const estimatedPoseCount =
    condition.availableMinutes <= 15
      ? 5
      : condition.availableMinutes <= 25
      ? 6
      : condition.availableMinutes <= 35
      ? 7
      : 8;

  const coverImageUrl =
    area === '전신 순환'
      ? '/src/assets/images/home_routine_morning_1795693037737.jpg'
      : previewPoses[0]?.imageUrl ||
        '/src/assets/images/home_routine_morning_1795693037737.jpg';

  return {
    focusLabel: `${area} 케어 · ${yogaStyle}`,
    yogaStyle,
    title,
    ment,
    durationMinutes: condition.availableMinutes,
    levelLabel: user.experienceLevel,
    estimatedPoseCount,
    coverImageUrl,
    previewPoses,
  };
}
