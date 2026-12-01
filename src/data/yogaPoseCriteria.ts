import { VERIFIED_YOGA_POSES } from './yogaPoseDb.ts';

export type PoseAlignmentCategory =
  | 'standing_balance'
  | 'standing_lunge'
  | 'standing_chair'
  | 'standing_reach'
  | 'seated_upright'
  | 'seated_side'
  | 'seated_forward'
  | 'floor_quadruped'
  | 'floor_backbend'
  | 'floor_bridge'
  | 'floor_inversion'
  | 'floor_rest';

export interface VerifiedPoseEvaluationCriteria {
  poseId: string;
  poseName: string;
  category: PoseAlignmentCategory;
  alignmentCheckpoints: string[];
  commonMistakes: string[];
  safetyCautions: string[];
  sourceLabel: string;
}

const CATEGORY_MAP: Record<string, PoseAlignmentCategory> = {
  'pose-tree-balance': 'standing_balance',
  'pose-warrior-one': 'standing_lunge',
  'pose-warrior-two': 'standing_lunge',
  'pose-low-lunge': 'standing_lunge',
  'pose-chair-flow': 'standing_chair',
  'pose-upward-salute': 'standing_reach',
  'pose-easy-breath': 'seated_upright',
  'pose-alternate-nostril': 'seated_upright',
  'pose-eagle-arms': 'seated_upright',
  'pose-butterfly-yin': 'seated_upright',
  'pose-seated-side': 'seated_side',
  'pose-seated-forward': 'seated_forward',
  'pose-cat-cow': 'floor_quadruped',
  'pose-thread-needle': 'floor_quadruped',
  'pose-puppy-stretch': 'floor_quadruped',
  'pose-downward-dog': 'floor_quadruped',
  'pose-sphinx': 'floor_backbend',
  'pose-cobra-gentle': 'floor_backbend',
  'pose-bridge': 'floor_bridge',
  'pose-legs-up-wall': 'floor_inversion',
  'pose-figure-four': 'floor_rest',
  'pose-child-rest': 'floor_rest',
  'pose-supine-twist': 'floor_rest',
  'pose-savasana': 'floor_rest',
};

const CATEGORY_CHECKPOINTS: Record<PoseAlignmentCategory, { checkpoints: string[]; mistakes: string[] }> = {
  standing_balance: {
    checkpoints: [
      '지지 다리와 골반 중심이 흔들리지 않고 수직선상에 놓여 있는지',
      '양쪽 어깨 높이가 수평을 유지하고 목·어깨에 과한 힘이 들어가지 않았는지',
      '들고 있는 발이 무릎 관절 옆면을 직접 누르지 않는지',
    ],
    mistakes: [
      '한쪽 골반이 옆으로 빠지거나 어깨가 기울어짐',
      '들고 있는 발바닥으로 지지 다리 무릎 관절을 직접 밀어 압박함',
    ],
  },
  standing_lunge: {
    checkpoints: [
      '앞 무릎이 발목 위쪽 정렬을 지키며 발끝 앞으로 과도하게 쏠리지 않았는지',
      '상체가 앞이나 옆으로 무너지지 않고 척추가 안정적으로 세워져 있는지',
      '양팔과 어깨가 귀에서 멀어진 채 부드럽게 뻗어 있는지',
    ],
    mistakes: [
      '앞 무릎이 과하게 앞으로 튀어나오거나 안쪽으로 쓰러짐',
      '허리를 과하게 꺾거나 어깨가 귀 쪽으로 으쓱 올라감',
    ],
  },
  standing_chair: {
    checkpoints: [
      '엉덩이를 뒤로 보내며 무게중심을 발뒤꿈치 쪽으로 실었는지',
      '양 무릎 간격과 굽힘 깊이가 좌우 균형 있게 유지되는지',
      '상체가 너무 앞으로 엎어지지 않고 가슴이 열려 있는지',
    ],
    mistakes: [
      '무릎이 발끝보다 앞으로 많이 나와 무릎 관절에 하중이 쏠림',
      '허리가 과하게 꺾이거나 양 무릎이 안쪽으로 모임',
    ],
  },
  standing_reach: {
    checkpoints: [
      '두 발로 고르게 지지한 채 척추와 양팔이 위로 길게 뻗어 있는지',
      '갈비뼈가 앞으로 과하게 들리지 않고 복부에 가벼운 지지력이 있는지',
      '어깨가 귀에 닿지 않게 여유를 두고 있는지',
    ],
    mistakes: [
      '팔을 올리며 허리를 뒤로 꺾거나 어깨가 바짝 올라감',
      '좌우 어깨 높이가 비대칭으로 기울어짐',
    ],
  },
  seated_upright: {
    checkpoints: [
      '엉덩이 양쪽이 바닥에 고르게 닿고 척추가 곧게 세워져 있는지',
      '양 어깨가 수평을 이루고 긴장 없이 아래로 내려와 있는지',
      '고개와 상체가 앞뒤로 쏠리지 않고 중앙에 안정되어 있는지',
    ],
    mistakes: [
      '허리가 뒤로 둥글게 말리거나 상체가 앞으로 구부정하게 굽음',
      '어깨에 힘이 들어가 한쪽 어깨가 높아짐',
    ],
  },
  seated_side: {
    checkpoints: [
      '상체를 옆으로 기울일 때 반대쪽 엉덩이가 바닥에서 뜨지 않는지',
      '가슴이 바닥 쪽으로 말리지 않고 정면을 향해 열려 있는지',
      '어깨와 목 사이에 여유 공간이 있는지',
    ],
    mistakes: [
      '옆으로 늘리려다 몸통이 앞으로 숙여지거나 엉덩이가 들림',
      '팔을 뻗은 쪽 어깨가 귀와 부딪히도록 긴장함',
    ],
  },
  seated_forward: {
    checkpoints: [
      '등만 둥글게 말지 않고 고관절부터 부드럽게 접어 내려가는지',
      '필요 시 무릎을 살짝 굽혀 허리 부담을 줄였는지',
      '목과 어깨에 불필요한 긴장이 없는지',
    ],
    mistakes: [
      '발끝을 잡기 위해 허리를 둥글게 말아 요추에 무리가 감',
      '어깨를 잔뜩 움츠리고 턱이 들림',
    ],
  },
  floor_quadruped: {
    checkpoints: [
      '손목과 어깨, 무릎과 골반의 지지 간격이 안정적으로 맞춰져 있는지',
      '목과 허리가 과하게 꺾이지 않고 부드러운 곡선을 유지하는지',
      '호흡에 맞춰 움직임이 급하지 않고 안정적인지',
    ],
    mistakes: [
      '손목 앞쪽에 체중이 과하게 쏠리거나 허리가 지나치게 아래로 꺾임',
      '어깨가 귀 쪽으로 올라가 목이 움츠러듦',
    ],
  },
  floor_backbend: {
    checkpoints: [
      '허리 뒤쪽을 꺾기보다 가슴과 쇄골을 앞으로 넓히며 부드럽게 여는지',
      '팔꿈치나 손이 어깨보다 너무 멀지 않고 안정적으로 지지하는지',
      '어깨가 올라가지 않고 목이 길게 유지되는지',
    ],
    mistakes: [
      '팔 힘으로만 과하게 올라와 허리 요추 부위가 찝힘',
      '어깨가 솟아 목이 짧아짐',
    ],
  },
  floor_bridge: {
    checkpoints: [
      '무릎이 바깥으로 벌어지지 않고 골반 너비를 유지하는지',
      '어깨-골반-무릎 선이 과한 허리 꺾임 없이 부드럽게 이어지는지',
      '자세 중 고개가 좌우로 돌아가지 않고 정면을 보는지',
    ],
    mistakes: [
      '허리를 과하게 밀어 올려 복부 힘이 풀리고 요추에 부담이 감',
      '양 무릎이 옆으로 크게 벌어짐',
    ],
  },
  floor_inversion: {
    checkpoints: [
      '목과 어깨 뒤쪽이 바닥에 편안히 닿아 긴장이 없는지',
      '다리가 과하게 당기지 않게 무릎과 엉덩이 간격이 편안한지',
    ],
    mistakes: [
      '다리를 억지로 펴느라 허리가 들리거나 뒷허벅지가 과하게 당김',
    ],
  },
  floor_rest: {
    checkpoints: [
      '목·어깨·허리에 불필요한 긴장 없이 바닥에 몸을 편히 맡겼는지',
      '좌우 균형이 치우치지 않고 호흡과 함께 안정적으로 머물렀는지',
    ],
    mistakes: [
      '휴식 자세에서도 어깨나 목에 힘이 들어가 들려 있음',
    ],
  },
};

export const VERIFIED_POSE_CRITERIA: Record<string, VerifiedPoseEvaluationCriteria> =
  Object.fromEntries(
    VERIFIED_YOGA_POSES.map((pose) => {
      const category = CATEGORY_MAP[pose.id] ?? 'floor_rest';
      const catInfo = CATEGORY_CHECKPOINTS[category];
      return [
        pose.id,
        {
          poseId: pose.id,
          poseName: pose.koreanName,
          category,
          alignmentCheckpoints: catInfo.checkpoints,
          commonMistakes: catInfo.mistakes,
          safetyCautions: pose.cautions,
          sourceLabel: '모먼트샨티 검증 요가 자세 데이터베이스',
        },
      ];
    })
  );

export function getVerifiedPoseCriteria(
  poseId: string
): VerifiedPoseEvaluationCriteria {
  if (VERIFIED_POSE_CRITERIA[poseId]) {
    return VERIFIED_POSE_CRITERIA[poseId];
  }
  return {
    poseId,
    poseName: '요가 동작',
    category: 'floor_rest',
    alignmentCheckpoints: CATEGORY_CHECKPOINTS.floor_rest.checkpoints,
    commonMistakes: CATEGORY_CHECKPOINTS.floor_rest.mistakes,
    safetyCautions: ['통증이 느껴지면 동작 깊이를 줄이고 편안한 범위에서만 진행하세요.'],
    sourceLabel: '모먼트샨티 검증 요가 자세 데이터베이스',
  };
}
