import { getVerifiedPoseCriteria } from '../data/yogaPoseCriteria';
import type {
  PoseJointAngleMetrics,
  PoseLandmarkFrame,
  PoseLandmarkPoint,
} from '../types/yoga';
import type { FramingEvaluation } from './cameraGuidance';

function isVisible(
  pt: PoseLandmarkPoint | undefined,
  minVis = 0.45
): pt is PoseLandmarkPoint {
  return Boolean(pt && (pt.visibility ?? 0) >= minVis);
}

function calcAngleDeg(
  a: PoseLandmarkPoint | undefined,
  b: PoseLandmarkPoint | undefined,
  c: PoseLandmarkPoint | undefined
): number | null {
  if (!isVisible(a) || !isVisible(b) || !isVisible(c)) return null;
  const v1x = a.x - b.x;
  const v1y = a.y - b.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const mag1 = Math.hypot(v1x, v1y);
  const mag2 = Math.hypot(v2x, v2y);
  if (mag1 < 1e-4 || mag2 < 1e-4) return null;
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (mag1 * mag2)));
  return Math.round((Math.acos(cos) * 180) / Math.PI);
}

function avgNullable(values: Array<number | null>): number | null {
  const valid = values.filter((v): v is number => typeof v === 'number');
  if (valid.length === 0) return null;
  return Math.round(valid.reduce((sum, v) => sum + v, 0) / valid.length);
}

function avgFloatNullable(
  values: Array<number | null>,
  decimals = 1
): number | null {
  const valid = values.filter((v): v is number => typeof v === 'number');
  if (valid.length === 0) return null;
  const mean = valid.reduce((sum, v) => sum + v, 0) / valid.length;
  return Number(mean.toFixed(decimals));
}

function getCenterPoint(lm: PoseLandmarkPoint[]): { x: number; y: number } | null {
  const pts = [lm[11], lm[12], lm[23], lm[24]].filter((p) => isVisible(p));
  if (pts.length < 2) return null;
  const x = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const y = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  return { x, y };
}

/**
 * MediaPipe 33-landmark 좌표 시퀀스로부터 실제 관절 각도, 좌우 대칭 편차, 움직임 안정성을 계산합니다.
 * 가짜 수치는 생성하지 않으며, 관측된 관절점이 부족하면 null로 반환합니다.
 */
export function computePoseKinematics(
  frames: PoseLandmarkFrame[]
): PoseJointAngleMetrics {
  if (!frames || frames.length === 0) {
    return {
      detectedPoseFrames: 0,
      leftKneeDeg: null,
      rightKneeDeg: null,
      leftHipDeg: null,
      rightHipDeg: null,
      leftElbowDeg: null,
      rightElbowDeg: null,
      shoulderTiltPct: null,
      hipTiltPct: null,
      trunkLeanDeg: null,
      movementStabilityScore: null,
      swayVariancePct: null,
      kinematicNotes: [],
    };
  }

  const leftKnees: Array<number | null> = [];
  const rightKnees: Array<number | null> = [];
  const leftHips: Array<number | null> = [];
  const rightHips: Array<number | null> = [];
  const leftElbows: Array<number | null> = [];
  const rightElbows: Array<number | null> = [];
  const shoulderTilts: Array<number | null> = [];
  const hipTilts: Array<number | null> = [];
  const trunkLeans: Array<number | null> = [];
  const centers: Array<{ x: number; y: number }> = [];

  for (const frame of frames) {
    const lm = frame.landmarks;
    if (!lm || lm.length < 29) continue;

    leftKnees.push(calcAngleDeg(lm[23], lm[25], lm[27]));
    rightKnees.push(calcAngleDeg(lm[24], lm[26], lm[28]));
    leftHips.push(calcAngleDeg(lm[11], lm[23], lm[25]));
    rightHips.push(calcAngleDeg(lm[12], lm[24], lm[26]));
    leftElbows.push(calcAngleDeg(lm[11], lm[13], lm[15]));
    rightElbows.push(calcAngleDeg(lm[12], lm[14], lm[16]));

    if (isVisible(lm[11]) && isVisible(lm[12])) {
      shoulderTilts.push(Math.abs(lm[11].y - lm[12].y) * 100);
    }
    if (isVisible(lm[23]) && isVisible(lm[24])) {
      hipTilts.push(Math.abs(lm[23].y - lm[24].y) * 100);
    }

    if (
      isVisible(lm[11]) &&
      isVisible(lm[12]) &&
      isVisible(lm[23]) &&
      isVisible(lm[24])
    ) {
      const midShoulderX = (lm[11].x + lm[12].x) / 2;
      const midShoulderY = (lm[11].y + lm[12].y) / 2;
      const midHipX = (lm[23].x + lm[24].x) / 2;
      const midHipY = (lm[23].y + lm[24].y) / 2;
      const dx = midShoulderX - midHipX;
      const dy = midHipY - midShoulderY;
      const len = Math.hypot(dx, dy);
      if (len > 1e-4) {
        const angleFromVertical =
          (Math.acos(Math.max(-1, Math.min(1, dy / len))) * 180) / Math.PI;
        trunkLeans.push(Math.round(angleFromVertical));
      }
    }

    const c = getCenterPoint(lm);
    if (c) centers.push(c);
  }

  let movementStabilityScore: number | null = null;
  let swayVariancePct: number | null = null;
  if (centers.length >= 3) {
    let deltaSum = 0;
    for (let i = 1; i < centers.length; i++) {
      deltaSum += Math.hypot(
        centers[i].x - centers[i - 1].x,
        centers[i].y - centers[i - 1].y
      );
    }
    const meanDeltaPct = (deltaSum / (centers.length - 1)) * 100;
    swayVariancePct = Number(meanDeltaPct.toFixed(2));
    // 0.4% 이하의 미세한 흔들림은 매우 안정적(95+), 4% 이상은 흔들림 큼
    const normalized = Math.max(
      25,
      Math.min(100, Math.round(100 - Math.max(0, meanDeltaPct - 0.35) * 16))
    );
    movementStabilityScore = normalized;
  }

  const leftKneeDeg = avgNullable(leftKnees);
  const rightKneeDeg = avgNullable(rightKnees);
  const leftHipDeg = avgNullable(leftHips);
  const rightHipDeg = avgNullable(rightHips);
  const leftElbowDeg = avgNullable(leftElbows);
  const rightElbowDeg = avgNullable(rightElbows);
  const shoulderTiltPct = avgFloatNullable(shoulderTilts);
  const hipTiltPct = avgFloatNullable(hipTilts);
  const trunkLeanDeg = avgNullable(trunkLeans);

  const kinematicNotes: string[] = [];
  if (leftKneeDeg !== null || rightKneeDeg !== null) {
    const parts: string[] = [];
    if (leftKneeDeg !== null) parts.push(`왼 무릎 ${leftKneeDeg}°`);
    if (rightKneeDeg !== null) parts.push(`오른 무릎 ${rightKneeDeg}°`);
    kinematicNotes.push(`무릎 각도 (${parts.join(' · ')})`);
  }
  if (leftHipDeg !== null || rightHipDeg !== null) {
    const parts: string[] = [];
    if (leftHipDeg !== null) parts.push(`왼 고관절 ${leftHipDeg}°`);
    if (rightHipDeg !== null) parts.push(`오른 고관절 ${rightHipDeg}°`);
    kinematicNotes.push(`고관절 각도 (${parts.join(' · ')})`);
  }
  if (leftElbowDeg !== null || rightElbowDeg !== null) {
    const parts: string[] = [];
    if (leftElbowDeg !== null) parts.push(`왼 팔꿈치 ${leftElbowDeg}°`);
    if (rightElbowDeg !== null) parts.push(`오른 팔꿈치 ${rightElbowDeg}°`);
    kinematicNotes.push(`팔 굽힘 (${parts.join(' · ')})`);
  }
  if (shoulderTiltPct !== null) {
    kinematicNotes.push(
      `양 어깨 수평 편차 ${shoulderTiltPct}% (${
        shoulderTiltPct <= 4.5 ? '균형 양호' : '좌우 기울어짐 관찰'
      })`
    );
  }
  if (hipTiltPct !== null) {
    kinematicNotes.push(
      `양 골반 수평 편차 ${hipTiltPct}% (${
        hipTiltPct <= 4.5 ? '안정적' : '한쪽 기울어짐 관찰'
      })`
    );
  }
  if (trunkLeanDeg !== null) {
    kinematicNotes.push(`상체 기울기 ${trunkLeanDeg}°`);
  }
  if (movementStabilityScore !== null) {
    kinematicNotes.push(
      `움직임 안정성 ${movementStabilityScore}점 (${
        movementStabilityScore >= 80
          ? '흔들림 적음'
          : movementStabilityScore >= 60
          ? '보통 안정성'
          : '중심 흔들림 관찰'
      })`
    );
  }

  return {
    detectedPoseFrames: frames.length,
    leftKneeDeg,
    rightKneeDeg,
    leftHipDeg,
    rightHipDeg,
    leftElbowDeg,
    rightElbowDeg,
    shoulderTiltPct,
    hipTiltPct,
    trunkLeanDeg,
    movementStabilityScore,
    swayVariancePct,
    kinematicNotes,
  };
}

export interface RealtimePostureCue {
  level: 'good' | 'adjust' | 'caution';
  text: string;
}

/**
 * 촬영 중 실시간 MediaPipe 관절 좌표를 바탕으로 초보자도 이해하기 쉬운 짧은 한국어 자세 피드백을 생성합니다.
 */
export function evaluateRealtimePostureCue(
  poseId: string,
  landmarks: PoseLandmarkPoint[] | undefined,
  framing: FramingEvaluation,
  recentCenters: Array<{ x: number; y: number }>
): RealtimePostureCue {
  if (!landmarks || !framing.hasPerson) {
    return {
      level: 'adjust',
      text: '카메라 안에 전신이 보이도록 편하게 자리 잡아 주세요.',
    };
  }

  if (framing.statusLevel !== 'ok') {
    return {
      level: 'adjust',
      text: framing.guidanceMessage,
    };
  }

  const criteria = getVerifiedPoseCriteria(poseId);
  const lShoulder = landmarks[11];
  const rShoulder = landmarks[12];
  const lHip = landmarks[23];
  const rHip = landmarks[24];
  const lKneeDeg = calcAngleDeg(landmarks[23], landmarks[25], landmarks[27]);
  const rKneeDeg = calcAngleDeg(landmarks[24], landmarks[26], landmarks[28]);

  // 1. 움직임 흔들림 체크
  if (recentCenters.length >= 4) {
    let delta = 0;
    for (let i = 1; i < recentCenters.length; i++) {
      delta += Math.hypot(
        recentCenters[i].x - recentCenters[i - 1].x,
        recentCenters[i].y - recentCenters[i - 1].y
      );
    }
    const avgDeltaPct = (delta / (recentCenters.length - 1)) * 100;
    if (avgDeltaPct > 3.2) {
      return {
        level: 'adjust',
        text: '호흡을 천천히 내쉬며 몸의 흔들림을 줄여보세요.',
      };
    }
  }

  // 2. 어깨 좌우 기울기 체크 (서서/앉아서 하는 동작)
  if (
    (criteria.category.startsWith('standing') ||
      criteria.category === 'seated_upright') &&
    isVisible(lShoulder) &&
    isVisible(rShoulder)
  ) {
    const shoulderTiltPct = Math.abs(lShoulder.y - rShoulder.y) * 100;
    if (shoulderTiltPct > 5.5) {
      return {
        level: 'adjust',
        text: '양쪽 어깨 힘을 살짝 빼고 높이를 나란히 맞춰보세요.',
      };
    }
  }

  // 3. 골반 좌우 균형 체크 (균형 자세)
  if (
    criteria.category === 'standing_balance' &&
    isVisible(lHip) &&
    isVisible(rHip)
  ) {
    const hipTiltPct = Math.abs(lHip.y - rHip.y) * 100;
    if (hipTiltPct > 6.0) {
      return {
        level: 'caution',
        text: '골반이 옆으로 빠지지 않게 배꼽 아래 중심을 모아주세요.',
      };
    }
  }

  // 4. 런지/의자 자세 무릎 안전 각도 체크
  if (
    criteria.category === 'standing_lunge' ||
    criteria.category === 'standing_chair'
  ) {
    const minKnee = Math.min(
      lKneeDeg ?? 180,
      rKneeDeg ?? 180
    );
    if (minKnee < 75) {
      return {
        level: 'caution',
        text: '무릎이 과하게 굽혀졌어요. 엉덩이를 조금 뒤로 빼서 무릎을 보호해 주세요.',
      };
    }
  }

  // 5. 상체 세우기 자세 기울기 체크
  if (
    (criteria.category === 'seated_upright' ||
      criteria.category === 'standing_balance' ||
      criteria.category === 'standing_reach') &&
    isVisible(lShoulder) &&
    isVisible(rShoulder) &&
    isVisible(lHip) &&
    isVisible(rHip)
  ) {
    const dx =
      (lShoulder.x + rShoulder.x) / 2 - (lHip.x + rHip.x) / 2;
    const dy =
      (lHip.y + rHip.y) / 2 - (lShoulder.y + rShoulder.y) / 2;
    const len = Math.hypot(dx, dy);
    if (len > 1e-4) {
      const leanDeg =
        (Math.acos(Math.max(-1, Math.min(1, dy / len))) * 180) / Math.PI;
      if (leanDeg > 18) {
        return {
          level: 'adjust',
          text: '상체가 기울어지지 않게 정수리를 위로 길게 세워보세요.',
        };
      }
    }
  }

  return {
    level: 'good',
    text: '자세가 안정적이에요. 호흡을 부드럽게 이어가세요.',
  };
}
