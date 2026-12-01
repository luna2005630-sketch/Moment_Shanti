import type {
  PoseFramingType,
  PoseLandmarkPoint,
  YogaPose,
} from '../types/yoga';

const CAMERA_CONSENT_KEY_PREFIX = 'moment_shanti_camera_consent_v1_';

export interface PoseCameraSetupGuide {
  framingType: PoseFramingType;
  framingBadge: string;
  cameraPosition: string;
  cameraDistance: string;
  cameraDirection: string;
  fullBodyRequirement: string;
  voiceScript: string;
}

const STANDING_POSE_IDS = new Set([
  'pose-upward-salute',
  'pose-chair-flow',
  'pose-warrior-one',
  'pose-warrior-two',
  'pose-tree-balance',
]);

const SEATED_FRONT_POSE_IDS = new Set([
  'pose-easy-breath',
  'pose-alternate-nostril',
  'pose-seated-side',
  'pose-eagle-arms',
  'pose-butterfly-yin',
]);

export function getPoseCameraSetupGuide(pose: YogaPose): PoseCameraSetupGuide {
  if (STANDING_POSE_IDS.has(pose.id)) {
    const isSideStanding =
      pose.id === 'pose-warrior-one' ||
      pose.id === 'pose-warrior-two' ||
      pose.id === 'pose-chair-flow';

    return {
      framingType: 'standing',
      framingBadge: '서서 하는 동작',
      cameraPosition: '허리~가슴 높이 (약 90~110cm)에 세로 또는 가로로 거치',
      cameraDistance: '매트 끝에서 약 2.0~2.5m 거리',
      cameraDirection: isSideStanding
        ? '매트 옆면(측면) 또는 45도 대각선 방향 촬영'
        : '카메라를 바라보는 정면 방향 촬영',
      fullBodyRequirement:
        '머리 위 뻗은 손끝부터 양 발끝까지 전신이 화면 점선 안에 모두 들어와야 해요.',
      voiceScript: `${pose.koreanName} 동작은 서서 진행해요. 스마트폰을 허리에서 가슴 높이에 두고, 매트에서 2미터에서 2.5미터 정도 떨어져 주세요. ${
        isSideStanding
          ? '무릎과 척추 각도가 잘 보이도록 몸의 옆면이나 대각선이 카메라를 향하게 서 주세요.'
          : '카메라 정면을 바라보고 서서 팔을 위로 뻗었을 때 손끝과 발끝이 모두 화면에 들어오면 준비 완료입니다.'
      }`,
    };
  }

  if (SEATED_FRONT_POSE_IDS.has(pose.id)) {
    return {
      framingType: 'seated_front',
      framingBadge: '앉아서 하는 동작',
      cameraPosition: '바닥에서 무릎 높이 (약 35~55cm)에 기대어 두기',
      cameraDistance: '매트 앞쪽에서 약 1.5~1.8m 거리',
      cameraDirection: '정면 또는 살짝 30도 대각선 방향 촬영',
      fullBodyRequirement:
        '교차한 양 무릎과 골반부터 머리 위 손끝까지 상체·하체가 잘리지 않게 맞춰 주세요.',
      voiceScript: `${pose.koreanName} 동작은 매트에 앉아서 진행해요. 스마트폰을 바닥이나 낮은 책 위에 무릎 높이로 세우고, 1.5미터에서 1.8미터 거리에 정면으로 놓아주세요. 앉은 상태에서 무릎부터 머리 위까지 화면에 모두 들어오는지 확인해 주세요.`,
    };
  }

  return {
    framingType: 'floor_side',
    framingBadge: '매트 누운·엎드린 동작',
    cameraPosition: '바닥~무릎 높이 (약 25~45cm), 가로 화면 권장',
    cameraDistance: '매트 옆면에서 약 1.8~2.2m 거리',
    cameraDirection: '매트 옆면(측면) 방향 촬영',
    fullBodyRequirement:
      '머리부터 허리, 골반, 발끝까지 매트 위 전신이 화면 가로 폭 안에 모두 담겨야 해요.',
    voiceScript: `${pose.koreanName} 동작은 매트 위에서 진행해요. 척추와 다리 라인이 잘 보이도록 스마트폰을 매트 옆면 1.8미터에서 2.2미터 거리에 낮게 가로로 세워주세요. 머리끝부터 발끝까지 전신이 화면 안에 들어오면 됩니다.`,
  };
}

export function hasCameraRecordingConsent(userId: string): boolean {
  try {
    return (
      window.localStorage.getItem(`${CAMERA_CONSENT_KEY_PREFIX}${userId}`) ===
      'agreed'
    );
  } catch {
    return false;
  }
}

export function saveCameraRecordingConsent(userId: string): void {
  try {
    window.localStorage.setItem(
      `${CAMERA_CONSENT_KEY_PREFIX}${userId}`,
      'agreed'
    );
  } catch {
    // Ignore storage errors
  }
}

export function speakKorean(text: string, enabled = true): void {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ko-KR';
    utterance.rate = 0.96;
    utterance.pitch = 1.0;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis errors on unsupported environments
  }
}

export function stopKoreanSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}

/**
 * MediaPipe 33개 포즈 랜드마크 연결선 (몸통, 양팔, 양다리, 얼굴 중심)
 */
export const POSE_SKELETON_CONNECTIONS: ReadonlyArray<readonly [number, number]> = [
  // 어깨 및 골반 몸통
  [11, 12],
  [11, 23],
  [12, 24],
  [23, 24],
  // 왼팔
  [11, 13],
  [13, 15],
  [15, 17],
  [15, 19],
  // 오른팔
  [12, 14],
  [14, 16],
  [16, 18],
  [16, 20],
  // 왼다리
  [23, 25],
  [25, 27],
  [27, 29],
  [27, 31],
  // 오른다리
  [24, 26],
  [26, 28],
  [28, 30],
  [28, 32],
  // 머리-어깨 중심선 참고용 얼굴 연결
  [0, 11],
  [0, 12],
];

export interface FramingEvaluation {
  hasPerson: boolean;
  fullBodyInFrame: boolean;
  avgVisibility: number;
  statusLevel: 'ok' | 'adjust' | 'missing';
  guidanceMessage: string;
}

export function evaluatePoseLandmarks(
  landmarks: PoseLandmarkPoint[] | undefined
): FramingEvaluation {
  if (!landmarks || landmarks.length < 29) {
    return {
      hasPerson: false,
      fullBodyInFrame: false,
      avgVisibility: 0,
      statusLevel: 'missing',
      guidanceMessage:
        '관절점이 인식되지 않았어요. 카메라 앞에 전신이 들어오도록 자리 잡아 주세요.',
    };
  }

  // 주요 코어 관절점 인덱스: 코(0), 양어깨(11,12), 양손목(15,16), 양골반(23,24), 양무릎(25,26), 양발목(27,28)
  const coreIndices = [0, 11, 12, 15, 16, 23, 24, 25, 26, 27, 28];
  const visibleCore = coreIndices
    .map((idx) => landmarks[idx])
    .filter((pt): pt is PoseLandmarkPoint => Boolean(pt));

  const avgVisibility =
    visibleCore.reduce((sum, pt) => sum + (pt.visibility ?? 0), 0) /
    Math.max(1, visibleCore.length);

  const detectedCount = visibleCore.filter(
    (pt) => (pt.visibility ?? 0) >= 0.45
  ).length;

  if (detectedCount < 4) {
    return {
      hasPerson: false,
      fullBodyInFrame: false,
      avgVisibility,
      statusLevel: 'missing',
      guidanceMessage:
        '전신 윤곽이 뚜렷하지 않아요. 밝은 곳에서 카메라 정면 또는 측면으로 1.5~2m 떨어져 주세요.',
    };
  }

  const nose = landmarks[0];
  const leftAnkle = landmarks[27];
  const rightAnkle = landmarks[28];
  const leftKnee = landmarks[25];
  const rightKnee = landmarks[26];
  const leftShoulder = landmarks[11];
  const rightShoulder = landmarks[12];

  const isPointInSafeBox = (pt: PoseLandmarkPoint | undefined) =>
    Boolean(
      pt &&
        (pt.visibility ?? 0) >= 0.45 &&
        pt.x >= 0.03 &&
        pt.x <= 0.97 &&
        pt.y >= 0.03 &&
        pt.y <= 0.97
    );

  // 머리/상체 상단 이탈 체크
  if (!nose || (nose.visibility ?? 0) < 0.45 || nose.y < 0.05) {
    return {
      hasPerson: true,
      fullBodyInFrame: false,
      avgVisibility,
      statusLevel: 'adjust',
      guidanceMessage:
        '머리가 화면 위쪽 경계에 닿았어요. 카메라에서 반 걸음 뒤로 물러나 주세요.',
    };
  }

  // 하체 인식 여부 체크 (무릎·발목 중 최소 양쪽 하체 포인트 확인)
  const lowerVisible =
    isPointInSafeBox(leftAnkle) ||
    isPointInSafeBox(rightAnkle) ||
    (isPointInSafeBox(leftKnee) && isPointInSafeBox(rightKnee));

  const lowerCutOff =
    (leftAnkle && (leftAnkle.visibility ?? 0) >= 0.45 && leftAnkle.y > 0.96) ||
    (rightAnkle && (rightAnkle.visibility ?? 0) >= 0.45 && rightAnkle.y > 0.96);

  if (!lowerVisible || lowerCutOff) {
    return {
      hasPerson: true,
      fullBodyInFrame: false,
      avgVisibility,
      statusLevel: 'adjust',
      guidanceMessage:
        '하체가 화면 밖으로 벗어났어요. 카메라 각도를 조금 낮추거나 뒤로 이동해 주세요.',
    };
  }

  // 좌우 가장자리 쏠림 체크
  const horizontalOut = [leftShoulder, rightShoulder, leftKnee, rightKnee].some(
    (pt) => pt && (pt.visibility ?? 0) >= 0.5 && (pt.x < 0.05 || pt.x > 0.95)
  );
  if (horizontalOut) {
    return {
      hasPerson: true,
      fullBodyInFrame: false,
      avgVisibility,
      statusLevel: 'adjust',
      guidanceMessage:
        '몸이 화면 가장자리에 치우쳐 있어요. 매트 중앙으로 조금 이동해 주세요.',
    };
  }

  if (avgVisibility < 0.55) {
    return {
      hasPerson: true,
      fullBodyInFrame: false,
      avgVisibility,
      statusLevel: 'adjust',
      guidanceMessage:
        '관절점 인식 신뢰도가 낮아요. 조명을 밝게 하거나 몸이 가려지지 않게 맞춰 주세요.',
    };
  }

  return {
    hasPerson: true,
    fullBodyInFrame: true,
    avgVisibility,
    statusLevel: 'ok',
    guidanceMessage: '전신 관절점이 안정적으로 인식되고 있어요.',
  };
}
