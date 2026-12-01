import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { VERIFIED_YOGA_POSES } from '../src/data/yogaPoseDb.ts';
import { getVerifiedPoseCriteria } from '../src/data/yogaPoseCriteria.ts';
import type {
  AiRoutineRecommendation,
  DailyCondition,
  PoseJointAngleMetrics,
  RecommendedPoseStep,
  UserProfile,
  YogaRoutinePhase,
} from '../src/types/yoga.ts';

export interface ServiceResult {
  status: number;
  payload: unknown;
}

function checkSafetyPause(user: UserProfile, condition: DailyCondition) {
  const reasons: string[] = [];
  if (condition.symptoms?.includes('어지러움')) reasons.push('어지러움');
  if (condition.symptoms?.includes('관절 통증')) reasons.push('관절 통증');
  if (condition.symptoms?.includes('감기 기운')) reasons.push('감기 기운');
  if (Number(condition.muscleSoreness) >= 8) {
    reasons.push(`높은 근육통(${condition.muscleSoreness}단계)`);
  }
  if (condition.mood === '매우 좋지 않음') {
    reasons.push('컨디션 매우 좋지 않음');
  }
  if (
    user.medicalConditions?.includes('최근 수술·회복 중') &&
    Number(condition.muscleSoreness) >= 5
  ) {
    reasons.push('수술 후 회복 중 통증');
  }
  return reasons;
}

function isRetryableGeminiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /503|502|504|500|429|404|NOT_FOUND|not found|not supported|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|timeout|fetch failed|ECONNRESET|ETIMEDOUT/i.test(
    msg
  );
}

function formatGeminiErrorMessage(
  err: unknown,
  contextLabel: string
): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/PERMISSION_DENIED|API_KEY_INVALID|API key not valid|403|400/i.test(raw)) {
    return {
      status: 403,
      message:
        'Gemini API 키 권한을 확인할 수 없습니다. 서버 환경 변수(GEMINI_API_KEY) 설정을 확인해 주세요.',
    };
  }
  if (/503|UNAVAILABLE|high demand/i.test(raw)) {
    return {
      status: 503,
      message:
        'AI 분석 서버에 일시적으로 요청이 몰리고 있습니다. 잠시 후 다시 시도해 주세요.',
    };
  }
  if (/429|RESOURCE_EXHAUSTED/i.test(raw)) {
    return {
      status: 429,
      message:
        'AI 요청 한도를 잠시 초과했습니다. 잠시 후 다시 시도해 주세요.',
    };
  }
  return {
    status: 500,
    message: `${contextLabel} 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.`,
  };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function handleRoutineRecommend(
  body: unknown,
  callerUid: string
): Promise<ServiceResult> {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return {
        status: 500,
        payload: {
          error:
            '서버에 GEMINI_API_KEY가 설정되어 있지 않습니다. 서버 환경 변수 설정을 확인해 주세요.',
        },
      };
    }

    const {
      user,
      condition,
      excludedPoseIds = [],
      previousPoseIds = [],
      preferEasier = false,
    } = (body ?? {}) as {
      user?: UserProfile;
      condition?: DailyCondition;
      excludedPoseIds?: string[];
      previousPoseIds?: string[];
      preferEasier?: boolean;
    };

    if (!user || !condition) {
      return {
        status: 400,
        payload: { error: '사용자 프로필과 오늘의 컨디션 정보가 필요합니다.' },
      };
    }

    if (user.id && user.id !== callerUid) {
      return {
        status: 403,
        payload: { error: '본인 계정으로만 맞춤형 루틴을 요청할 수 있습니다.' },
      };
    }

    const safeExcludedIds = Array.isArray(excludedPoseIds)
      ? excludedPoseIds.filter((id): id is string => typeof id === 'string').slice(0, 24)
      : [];
    const safePreviousIds = Array.isArray(previousPoseIds)
      ? previousPoseIds.filter((id): id is string => typeof id === 'string').slice(0, 24)
      : [];

    const safetyReasons = checkSafetyPause(user, condition);
    if (safetyReasons.length > 0) {
      const restPose =
        VERIFIED_YOGA_POSES.find((p) => p.id === 'pose-savasana') ??
        VERIFIED_YOGA_POSES[0];
      const safetyResult: AiRoutineRecommendation = {
        id: `routine-safety-${Date.now()}`,
        generatedAt: new Date().toISOString(),
        yogaType: '안전 우선 휴식 권장',
        title: '오늘은 요가 수련을 쉬고 회복에 집중해요',
        reason: `${safetyReasons.join(', ')} 상태가 확인되어 운동 목적보다 안전을 최우선으로 고려해 오늘의 적극적인 요가 루틴을 중단했습니다. 증상이 지속되면 의료진 또는 전문가와 상담하시기 바랍니다.`,
        safetyNote:
          '어지러움, 급성 관절 통증, 감기 기운 또는 심한 근육통이 있을 때는 스트레칭이나 동작 수행을 멈추고 충분한 수분 섭취와 안정을 취하는 것이 가장 안전합니다.',
        safetyPaused: true,
        totalMinutes: 0,
        difficultyLabel: '휴식 권장',
        poseCount: 0,
        steps: [
          {
            order: 1,
            phase: '휴식',
            pose: restPose,
            durationSec: 120,
            aiCoachingTip:
              '운동은 건너뛰고 편안히 누워 눈을 감고 깊게 쉬는 것만으로도 충분합니다.',
          },
        ],
      };
      return { status: 200, payload: safetyResult };
    }

    const targetMinutes = Math.min(
      50,
      Math.max(10, Number(condition.availableMinutes) || 15)
    );
    const targetSeconds = targetMinutes * 60;
    const focusArea = condition.soreArea || '전신 순환';

    const desiredPoseCount =
      targetMinutes <= 15
        ? '5개'
        : targetMinutes <= 25
        ? '6개'
        : targetMinutes <= 35
        ? '7개'
        : '8~9개';

    const isGentleCondition =
      Boolean(preferEasier) ||
      Number(condition.muscleSoreness) >= 5 ||
      condition.mood === '좋지 않음' ||
      condition.symptoms?.includes('피로감') ||
      condition.symptoms?.includes('수면 부족') ||
      user.preferredIntensity === '아주 편안한 이완';

    const availablePoses = VERIFIED_YOGA_POSES.filter(
      (p) => !safeExcludedIds.includes(p.id)
    );

    const scoredPoses = (
      availablePoses.length >= 5 ? availablePoses : VERIFIED_YOGA_POSES
    )
      .map((p) => {
        let score = 0;
        if (p.targetArea === focusArea) score += 5;
        if (isGentleCondition && p.intensityLevel === 1) score += 3;
        if (
          !isGentleCondition &&
          (user.goals || []).some((g) => g === '체력 증진' || g === '다이어트') &&
          p.intensityLevel >= 2
        ) {
          score += 3;
        }
        if (
          (user.goals || []).includes('유연성 향상') &&
          p.yogaStyles.includes('인 요가')
        ) {
          score += 2;
        }
        if (
          (user.goals || []).includes('체형 관리') &&
          p.yogaStyles.includes('하타 요가')
        ) {
          score += 2;
        }
        if (safePreviousIds.includes(p.id)) {
          score -= 3;
        }
        return { pose: p, score };
      })
      .sort((a, b) => b.score - a.score);

    const phasesNeeded: YogaRoutinePhase[] = [
      '준비 운동',
      '본 운동',
      '호흡',
      '휴식',
      '마무리 운동',
    ];
    const selectedPoseMap = new Map<string, (typeof VERIFIED_YOGA_POSES)[number]>();
    for (const phase of phasesNeeded) {
      const match = scoredPoses.find(
        ({ pose }) =>
          pose.defaultPhase === phase && !selectedPoseMap.has(pose.id)
      );
      if (match) selectedPoseMap.set(match.pose.id, match.pose);
    }
    for (const { pose } of scoredPoses) {
      if (selectedPoseMap.size >= 15) break;
      selectedPoseMap.set(pose.id, pose);
    }

    const poseCatalogForPrompt = Array.from(selectedPoseMap.values()).map((p) => ({
      id: p.id,
      koreanName: p.koreanName,
      defaultPhase: p.defaultPhase,
      yogaStyles: p.yogaStyles,
      difficulty: p.difficulty,
      intensityLevel: p.intensityLevel,
      targetArea: p.targetArea,
      minDurationSec: p.minDurationSec,
      maxDurationSec: p.maxDurationSec,
      contraindications: p.contraindications,
      wasInPreviousRoutine: safePreviousIds.includes(p.id),
    }));

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: 30000,
      },
    });

    const systemInstruction = `당신은 '모먼트샨티(Moment Shanti)'의 전문 홈요가 AI 코치입니다.
반드시 아래 안전, 다양성, 맞춤 구성 원칙을 지키면서 검증된 요가 자세 목록(poseCatalog) 안에서만 루틴을 구성하세요.

1. 안전 최우선:
- 사용자의 지병/부상(${(user.medicalConditions || []).join(', ') || '없음'}, ${user.medicalNote || ''}), 평소 통증 부위(${(user.painAreas || []).join(', ') || '없음'}), 주의사항(${user.precautions || '없음'}), 오늘 근육통(${condition.muscleSoreness}/10), 오늘의 기분(${condition.mood}), 추가 증상(${(condition.symptoms || []).join(', ') || '없음'})을 최우선으로 고려해 금기(contraindications)에 해당하는 동작이나 무리한 강도를 피하세요.
- 전용 장비가 필요한 플라잉 요가는 절대 포함하거나 추천하지 마세요.
- ${preferEasier ? '사용자가 더 쉬운 동작을 원하므로 intensityLevel 1 위주의 부드러운 동작만 고르세요.' : isGentleCondition ? '오늘 근육통이 있거나 피로/이완 선호가 높으므로 intensityLevel 1~2의 부드러운 회복 동작 중심으로 고르세요.' : '사용자 수준과 컨디션에 알맞은 난이도와 강도를 선택하세요.'}

2. 컨디션·프로필 변화에 따른 새로운 동작 조합 (중요):
- 항상 똑같은 기본 자세들만 반복하지 마세요! poseCatalog에는 다양한 자세가 있습니다.
- 사용자가 오늘 특히 풀고 싶은 부위('${focusArea}'), 기분('${condition.mood}'), 근육통('${condition.muscleSoreness}단계'), 증상('${(condition.symptoms || []).join(', ') || '없음'}'), 운동 목적('${(user.goals || []).join(', ')}'), 유연성('${user.flexibilityLevel}'), 선호 강도('${user.preferredIntensity}'), 보유 도구('${(user.availableEquipment || []).join(', ')}')를 종합적으로 반영해 매번 새로운 조합을 짜세요.
- wasInPreviousRoutine: true 인 동작은 가급적 피하고, 같은 단계(준비·본 운동·호흡·휴식·마무리) 내 다른 적합한 동작을 우선 선택해 컨디션이 바뀔 때마다 루틴이 뚜렷하게 달라지도록 구성하세요.
- 추천 이유(reason)에는 오늘 입력한 기분('${condition.mood}'), 근육통('${condition.muscleSoreness}단계'), 집중 부위('${focusArea}'), 희망 시간('${targetMinutes}분'), 회원 프로필(목적/경력/유연성)을 구체적으로 연결해 설명하세요.

3. 요가 유형 결정 기준 (안전에 위배되지 않는 범위에서 적용):
- 요가 경력이 '경험 없음' 또는 '초보자'인 경우 기본은 '하타 요가'
- 운동 목적에 '유연성 향상'이 우선이면 '인 요가'
- 운동 목적에 '다이어트'가 포함되고 컨디션이 양호하면 수준에 맞는 '빈야사 요가'
- 운동 목적에 '체력 증진'이 포함되고 컨디션이 양호하면 수준에 맞는 '아쉬탕가 기반 요가'
- 피로감, 스트레스, 수면 부족이나 근육통이 높으면 '회복·호흡 중심 요가' 또는 '인 요가' 우선

4. 루틴 구성 및 시간 계산:
- 반드시 '준비 운동', '본 운동', '호흡', '휴식', '마무리 운동' 5단계 흐름이 모두 포함되도록 구성하세요.
- 희망 시간 ${targetMinutes}분(약 ${targetSeconds}초)에 맞춰 총 동작 개수를 **${desiredPoseCount}**로 구성하고, 각 동작의 durationSec 합계가 ${targetMinutes}분에 근접하도록 조절하세요.
- 반드시 poseCatalog에 존재하는 정확한 poseId만 사용하세요. 존재하지 않는 ID나 출처/URL은 절대 생성하지 마세요.
- 모든 응답은 따뜻하고 이해하기 쉬운 한국어로 작성하세요.`;

    const promptPayload = {
      userProfile: {
        experienceLevel: user.experienceLevel,
        goals: user.goals,
        medicalConditions: user.medicalConditions,
        medicalNote: user.medicalNote,
        painAreas: user.painAreas,
        flexibilityLevel: user.flexibilityLevel,
        weeklyFrequency: user.weeklyFrequency,
        preferredIntensity: user.preferredIntensity,
        availableEquipment: user.availableEquipment,
        ageGroup: user.ageGroup,
        precautions: user.precautions,
      },
      todayCondition: {
        muscleSoreness: condition.muscleSoreness,
        availableMinutes: targetMinutes,
        mood: condition.mood,
        symptoms: condition.symptoms,
        otherSymptomNote: condition.otherSymptomNote,
        soreArea: focusArea,
      },
      preferEasier: Boolean(preferEasier),
      excludedPoseIds: safeExcludedIds,
      previousPoseIds: safePreviousIds,
      poseCatalog: poseCatalogForPrompt,
    };

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        yogaType: {
          type: Type.STRING,
          description:
            '하타 요가, 인 요가, 빈야사 요가, 아쉬탕가 기반 요가, 회복·호흡 중심 요가 중 하나',
        },
        title: {
          type: Type.STRING,
          description: '사용자의 오늘 상태와 집중 부위에 어울리는 따뜻한 한국어 루틴 제목',
        },
        reason: {
          type: Type.STRING,
          description:
            '사용자 프로필과 오늘 컨디션(기분, 근육통, 집중 부위, 증상, 운동 시간)을 연결한 명확하고 따뜻한 추천 이유 (2~3문장)',
        },
        safetyNote: {
          type: Type.STRING,
          description: '사용자의 지병·통증·근육통을 고려한 안전 안내 1~2문장',
        },
        difficultyLabel: {
          type: Type.STRING,
          description: '예: 입문 · 편안한 강도, 초급 · 적당한 강도 등',
        },
        steps: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              poseId: {
                type: Type.STRING,
                description: 'poseCatalog 내 존재하는 정확한 id',
              },
              phase: {
                type: Type.STRING,
                description: '준비 운동, 본 운동, 호흡, 휴식, 마무리 운동 중 하나',
              },
              durationSec: {
                type: Type.INTEGER,
                description: '해당 동작 유지 시간(초)',
              },
              aiCoachingTip: {
                type: Type.STRING,
                description: '오늘 사용자에게 맞춘 한 줄 코칭 팁',
              },
            },
            required: ['poseId', 'phase', 'durationSec', 'aiCoachingTip'],
          },
        },
      },
      required: [
        'yogaType',
        'title',
        'reason',
        'safetyNote',
        'difficultyLabel',
        'steps',
      ],
    };

      const attempts: Array<{
        model: string;
        useLowThinking: boolean;
        delayBeforeMs: number;
        timeoutMs: number;
      }> = [
        { model: 'gemini-4-hydrogen', useLowThinking: true, delayBeforeMs: 0, timeoutMs: 15000 },
        { model: 'gemini-3.1-flash-lite', useLowThinking: false, delayBeforeMs: 250, timeoutMs: 18000 },
        { model: 'gemini-2.5-flash', useLowThinking: false, delayBeforeMs: 400, timeoutMs: 22000 },
      ];

    let rawText = '';
    let lastErr: unknown = null;

    for (const attempt of attempts) {
      if (attempt.delayBeforeMs > 0) {
        await sleep(attempt.delayBeforeMs);
      }
      try {
        const response = await Promise.race([
          ai.models.generateContent({
            model: attempt.model,
            contents: JSON.stringify(promptPayload),
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema,
              ...(attempt.useLowThinking
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
            },
          }),
          new Promise<never>((_, reject) =>
            setTimeout(
              () => reject(new Error(`Request timeout (${attempt.model})`)),
              attempt.timeoutMs
            )
          ),
        ]);
        const candidateText = (response.text ?? '').trim();
        if (candidateText) {
          rawText = candidateText;
          break;
        }
        lastErr = new Error('Empty AI response');
      } catch (err) {
        lastErr = err;
        if (!isRetryableGeminiError(err)) {
          break;
        }
      }
    }

    if (!rawText) {
      if (lastErr) {
        const formatted = formatGeminiErrorMessage(lastErr, '맞춤 루틴 생성');
        console.error('Gemini routine recommendation error:', lastErr);
        return {
          status: formatted.status,
          payload: { error: formatted.message },
        };
      }
      return {
        status: 502,
        payload: {
          error: 'AI 추천 응답을 받지 못했습니다. 잠시 후 다시 시도해 주세요.',
        },
      };
    }

    const cleanedJson = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    const parsed = JSON.parse(cleanedJson) as {
      yogaType: string;
      title: string;
      reason: string;
      safetyNote: string;
      difficultyLabel: string;
      steps: Array<{
        poseId: string;
        phase: YogaRoutinePhase;
        durationSec: number;
        aiCoachingTip: string;
      }>;
    };

    const validPhases: YogaRoutinePhase[] = [
      '준비 운동',
      '본 운동',
      '호흡',
      '휴식',
      '마무리 운동',
    ];

    const hydratedSteps: RecommendedPoseStep[] = [];
    for (const item of parsed.steps || []) {
      const matchedPose = VERIFIED_YOGA_POSES.find((p) => p.id === item.poseId);
      if (!matchedPose) continue;
      if (safeExcludedIds.includes(matchedPose.id)) continue;

      const safePhase = validPhases.includes(item.phase)
        ? item.phase
        : matchedPose.defaultPhase;
      const clampedSec = Math.min(
        matchedPose.maxDurationSec,
        Math.max(
          matchedPose.minDurationSec,
          Number(item.durationSec) || matchedPose.defaultDurationSec
        )
      );

      hydratedSteps.push({
        order: hydratedSteps.length + 1,
        phase: safePhase,
        pose: matchedPose,
        durationSec: clampedSec,
        aiCoachingTip: item.aiCoachingTip || matchedPose.breathingGuide,
      });
    }

    if (hydratedSteps.length === 0) {
      return {
        status: 502,
        payload: {
          error: '검증된 요가 동작 매칭에 실패했습니다. 다시 요청해 주세요.',
        },
      };
    }

    const totalSec = hydratedSteps.reduce((acc, s) => acc + s.durationSec, 0);
    const result: AiRoutineRecommendation = {
      id: `routine-${Date.now()}`,
      generatedAt: new Date().toISOString(),
      yogaType: (parsed.yogaType || '하타 요가').replace(
        /플라잉\s*요가/gi,
        '하타 요가'
      ),
      title: parsed.title,
      reason: parsed.reason,
      safetyNote: parsed.safetyNote,
      safetyPaused: false,
      totalMinutes: Math.max(10, Math.round(totalSec / 60)),
      difficultyLabel: parsed.difficultyLabel,
      poseCount: hydratedSteps.length,
      steps: hydratedSteps,
    };

    return { status: 200, payload: result };
  } catch (error) {
    const formatted = formatGeminiErrorMessage(error, '맞춤 루틴 생성');
    console.error('Gemini routine recommendation error:', error);
    return {
      status: formatted.status,
      payload: { error: formatted.message },
    };
  }
}

export async function handlePoseAnalyze(
  body: unknown,
  callerUid: string
): Promise<ServiceResult> {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return {
        status: 500,
        payload: {
          error:
            '서버에 GEMINI_API_KEY가 설정되어 있지 않습니다. 서버 환경 변수 설정을 확인해 주세요.',
        },
      };
    }

    const { user, items } = (body ?? {}) as {
      user?: Partial<UserProfile>;
      items?: Array<{
        order: number;
        poseId: string;
        poseName: string;
        targetDurationSec: number;
        actualDurationSec: number;
        snapshotDataUrls?: string[];
        kinematics?: PoseJointAngleMetrics;
      }>;
    };

    if (user?.id && user.id !== callerUid) {
      return {
        status: 403,
        payload: { error: '본인 계정으로만 자세 분석을 요청할 수 있습니다.' },
      };
    }

    if (!Array.isArray(items) || items.length === 0) {
      return {
        status: 400,
        payload: { error: '자세를 분석할 촬영 동작 데이터가 없습니다.' },
      };
    }

    const safeItems = items.slice(0, 12);

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: 30000,
      },
    });

    const systemInstruction = `당신은 '모먼트샨티(Moment Shanti)'의 전문 요가 자세 교정 AI 코치입니다.
사용자가 실제로 촬영한 요가 영상 스냅샷 이미지, MediaPipe 실측 관절 각도(무릎, 고관절, 팔꿈치, 어깨·골반 수평 편차, 상체 기울기), 움직임 안정성 점수, 자세 유지 시간, 그리고 각 동작별 검증된 자세 평가 기준(verifiedPoseCriteria)을 종합 분석하여 초보자도 바로 이해하고 따라 할 수 있는 따뜻하고 정확한 피드백을 생성하세요.

핵심 원칙 (반드시 준수):
1. 초보자 친화적 기본 피드백 vs 전문 수치 분리:
   - goodPoints, riskOrCorrections, improvementMethods, cautions, warmComment에는 "관절 각도 몇 도", "편차 몇 %", "프레임 몇 개" 같은 어려운 전문 용어나 카메라 기술 지표를 넣지 마세요. 일상적이고 직관적인 표현(예: "오른쪽 어깨가 살짝 올라갔어요", "무릎을 발목 위쪽으로 조금 더 부드럽게 맞춰보세요")으로 작성하세요.
2. 검증된 기준만 사용 & 거짓 출처 절대 금지:
   - 반드시 함께 전달된 verifiedPoseCriteria(alignmentCheckpoints, commonMistakes, safetyCautions)와 올바른 수행 방법(correctFormSteps)만 기준으로 평가하세요.
   - 확인되지 않은 논문, 연구 결과, 저자, 학회, URL을 절대 만들어내지 마세요.
3. 의학적 진단 및 부상 무보장 금지:
   - 사용자의 건강 상태나 질환을 의학적으로 진단하지 마세요.
   - "절대 다치지 않는다", "부상이 발생하지 않는다"와 같이 안전이나 무부상을 보장하는 단정적 표현을 절대 쓰지 마세요. 통증이나 불편감이 있으면 동작을 멈추고 휴식하도록 안내하세요.
4. 사실 기반 정직한 평가:
   - 촬영 이미지와 관절 각도를 목표 요가 동작과 비교해 정직하게 평가하세요.
   - 화면에 사람이 보이지 않거나 목표 동작과 전혀 다른 자세라면 자세 일치 정확도를 낮게(15~45%) 평가하고 솔직하게 안내하세요.
   - confidenceAndLimitations에는 각도·측면 가림·2D 카메라 한계 등 실제 측정 조건에 따른 신뢰도와 한계를 1~2문장으로 솔직히 적으세요.
5. 사용자 안전 반영: 통증 부위(${(user?.painAreas || []).join(', ') || '없음'}), 지병/부상(${(user?.medicalConditions || []).join(', ') || '없음'}), 주의사항(${user?.precautions || '없음'}), 요가 경력(${user?.experienceLevel || '초보자'})을 반영해 관절 부담을 줄이는 구체적 개선 방법을 제시하세요.`;

    const parts: Array<
      { text: string } | { inlineData: { mimeType: string; data: string } }
    > = [];

    const poseContexts = safeItems.map((item) => {
      const refPose = VERIFIED_YOGA_POSES.find((p) => p.id === item.poseId);
      const criteria = getVerifiedPoseCriteria(item.poseId);
      return {
        order: item.order,
        poseId: item.poseId,
        poseName: item.poseName,
        targetArea: refPose?.targetArea ?? '',
        correctFormSteps: refPose?.steps ?? [],
        breathingGuide: refPose?.breathingGuide ?? '',
        verifiedPoseCriteria: {
          category: criteria.category,
          alignmentCheckpoints: criteria.alignmentCheckpoints,
          commonMistakes: criteria.commonMistakes,
          safetyCautions: criteria.safetyCautions,
          sourceLabel: criteria.sourceLabel,
        },
        actualDurationSec: item.actualDurationSec,
        targetDurationSec: item.targetDurationSec,
        measuredKinematics: item.kinematics
          ? {
              leftKneeDeg: item.kinematics.leftKneeDeg,
              rightKneeDeg: item.kinematics.rightKneeDeg,
              leftHipDeg: item.kinematics.leftHipDeg,
              rightHipDeg: item.kinematics.rightHipDeg,
              leftElbowDeg: item.kinematics.leftElbowDeg,
              rightElbowDeg: item.kinematics.rightElbowDeg,
              shoulderTiltPct: item.kinematics.shoulderTiltPct,
              hipTiltPct: item.kinematics.hipTiltPct,
              trunkLeanDeg: item.kinematics.trunkLeanDeg,
              movementStabilityScore: item.kinematics.movementStabilityScore,
              swayVariancePct: item.kinematics.swayVariancePct,
              notes: item.kinematics.kinematicNotes,
            }
          : null,
        hasSnapshotImages: Boolean(
          item.snapshotDataUrls && item.snapshotDataUrls.length > 0
        ),
      };
    });

    parts.push({
      text: JSON.stringify({
        userSafetyProfile: {
          experienceLevel: user?.experienceLevel ?? '초보자',
          painAreas: user?.painAreas ?? [],
          medicalConditions: user?.medicalConditions ?? [],
          precautions: user?.precautions ?? '',
        },
        filmedPoses: poseContexts,
      }),
    });

    for (const item of safeItems) {
      const snaps = item.snapshotDataUrls ?? [];
      for (let idx = 0; idx < snaps.length && idx < 2; idx++) {
        const dataUrl = snaps[idx];
        if (typeof dataUrl !== 'string' || dataUrl.length > 1_200_000) {
          continue;
        }
        const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
          dataUrl
        );
        if (!match) continue;
        parts.push({
          text: `[순서 ${item.order}번 동작 '${item.poseName}' 실제 촬영 화면 ${idx + 1}]`,
        });
        parts.push({
          inlineData: {
            mimeType: match[1],
            data: match[2],
          },
        });
      }
    }

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        overallAccuracyScore: {
          type: Type.INTEGER,
          description: '전체 촬영 동작의 평균 자세 일치 정확도 (0~100 정수)',
        },
        overallBalanceText: {
          type: Type.STRING,
          description: '전체 자세 균형 및 일치도 한 줄 요약 (초보자용 쉬운 표현)',
        },
        warmComment: {
          type: Type.STRING,
          description:
            '촬영된 전체 동작을 종합한 따뜻하고 쉬운 AI 자세 코치 총평 (2~3문장, 전문 각도·진단 표현 금지)',
        },
        nextSuggestion: {
          type: Type.STRING,
          description: '다음 수련 시 이어가면 좋을 1문장 제안',
        },
        analysisConfidenceSummary: {
          type: Type.STRING,
          description: '이번 영상 분석의 전반적 신뢰 수준 요약 (쉬운 한국어 1문장)',
        },
        measurementLimitations: {
          type: Type.STRING,
          description: '단일 카메라 화면 가림·각도 등 측정 한계 및 비의료 안내 (1~2문장)',
        },
        overallGoodPoints: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '전체 수련에서 자세적으로 잘한 부분 2~3가지 (쉬운 표현)',
        },
        overallRiskPoints: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '개선하면 좋은 부분 및 안전 주의 포인트 1~3가지 (쉬운 표현)',
        },
        metrics: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              label: {
                type: Type.STRING,
                description: '예: 척추·상체 정렬, 좌우 균형, 움직임 안정성',
              },
              score: {
                type: Type.INTEGER,
                description: '0~100 정수',
              },
              statusText: {
                type: Type.STRING,
                description: '예: 안정적, 양호, 보완 필요',
              },
              advice: {
                type: Type.STRING,
                description: '해당 부위에 대한 초보자용 쉬운 1~2문장 피드백',
              },
            },
            required: ['label', 'score', 'statusText', 'advice'],
          },
        },
        poseAnalyses: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              order: { type: Type.INTEGER },
              poseId: { type: Type.STRING },
              accuracyScore: {
                type: Type.INTEGER,
                description: '추천 동작과 촬영된 자세의 일치 정확도 (0~100)',
              },
              accuracyLabel: {
                type: Type.STRING,
                description: '예: 목표 자세와 잘 맞음, 일부 정렬 보완 권장, 자세 재확인 필요',
              },
              goodPoints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '이 동작에서 잘한 부분 (쉬운 표현 1~2개)',
              },
              riskOrCorrections: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '이 동작에서 개선하면 좋은 부분 (쉬운 표현 1~2개)',
              },
              improvementMethods: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '바로 따라 할 수 있는 구체적인 개선 방법 (1~2개)',
              },
              cautions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  '수련 시 기억해야 할 주의사항 (검증 기준 기반 1~2개, 부상 무보장 금지)',
              },
              confidenceAndLimitations: {
                type: Type.STRING,
                description:
                  '이 동작의 분석 신뢰도와 촬영 각도·전신 노출 등 측정 한계 1~2문장',
              },
              coachingAdvice: {
                type: Type.STRING,
                description: '초보자가 다음 수련 때 기억할 핵심 한 줄 조언',
              },
            },
            required: [
              'order',
              'poseId',
              'accuracyScore',
              'accuracyLabel',
              'goodPoints',
              'riskOrCorrections',
              'improvementMethods',
              'cautions',
              'confidenceAndLimitations',
              'coachingAdvice',
            ],
          },
        },
      },
      required: [
        'overallAccuracyScore',
        'overallBalanceText',
        'warmComment',
        'nextSuggestion',
        'analysisConfidenceSummary',
        'measurementLimitations',
        'overallGoodPoints',
        'overallRiskPoints',
        'metrics',
        'poseAnalyses',
      ],
    };

    const attempts: Array<{
      model: string;
      useLowThinking: boolean;
      delayBeforeMs: number;
      timeoutMs: number;
    }> = [
      { model: 'gemini-4-hydrogen', useLowThinking: true, delayBeforeMs: 0, timeoutMs: 20000 },
      { model: 'gemini-3.1-flash-lite', useLowThinking: false, delayBeforeMs: 300, timeoutMs: 22000 },
      { model: 'gemini-2.5-flash', useLowThinking: false, delayBeforeMs: 400, timeoutMs: 24000 },
    ];

    let rawText = '';
    let lastErr: unknown = null;

    for (const attempt of attempts) {
      if (attempt.delayBeforeMs > 0) {
        await sleep(attempt.delayBeforeMs);
      }
      try {
        const response = await Promise.race([
          ai.models.generateContent({
            model: attempt.model,
            contents: { parts },
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema,
              ...(attempt.useLowThinking
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
            },
          }),
          new Promise<never>((_, reject) =>
            setTimeout(
              () => reject(new Error(`Request timeout (${attempt.model})`)),
              attempt.timeoutMs
            )
          ),
        ]);
        const candidateText = (response.text ?? '').trim();
        if (candidateText) {
          rawText = candidateText;
          break;
        }
        lastErr = new Error('Empty AI posture analysis response');
      } catch (err) {
        lastErr = err;
        if (!isRetryableGeminiError(err)) {
          break;
        }
      }
    }

    if (!rawText) {
      if (lastErr) {
        const formatted = formatGeminiErrorMessage(lastErr, '자세 피드백 분석');
        console.error('Gemini pose analysis error:', lastErr);
        return {
          status: formatted.status,
          payload: { error: formatted.message },
        };
      }
      return {
        status: 502,
        payload: {
          error: '자세 분석 응답을 받지 못했습니다. 잠시 후 다시 시도해 주세요.',
        },
      };
    }

    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    return { status: 200, payload: parsed };
  } catch (error) {
    const formatted = formatGeminiErrorMessage(error, '자세 피드백 분석');
    console.error('Gemini pose analysis error:', error);
    return {
      status: formatted.status,
      payload: { error: formatted.message },
    };
  }
}
