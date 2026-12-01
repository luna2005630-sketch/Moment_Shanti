import { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Camera,
  CheckCircle2,
  Film,
  Info,
  LogOut,
  Trash2,
  Type as TypeIcon,
  UserX,
  Volume2,
} from 'lucide-react';
import type {
  UserProfile,
  YogaExperienceLevel,
  YogaGoal,
} from '../types/yoga';

interface ProfileScreenProps {
  user: UserProfile;
  recordsCount: number;
  storedVideosCount: number;
  onUpdateUser: (next: UserProfile) => void;
  onLogoutToSplash: () => void;
  onDeleteRecordedVideos: () => Promise<number>;
  onDeletePracticeRecords: () => Promise<void>;
  onDeleteAccount: () => Promise<void>;
}

const EXPERIENCE_LEVELS: YogaExperienceLevel[] = [
  '경험 없음',
  '초보자',
  '중급자',
  '상급자',
  '코치',
];

const MEDICAL_OPTIONS = [
  '없음',
  '허리 디스크·척추 질환',
  '관절염·인대 손상',
  '고혈압·저혈압',
  '최근 수술·회복 중',
];

const PAIN_AREA_OPTIONS = [
  '해당 없음',
  '목·어깨',
  '허리·골반',
  '무릎·관절',
  '손목·발목',
  '다리·부종',
];

const GOAL_OPTIONS: YogaGoal[] = [
  '힐링',
  '체력 증진',
  '다이어트',
  '대회 준비',
  '유연성 향상',
  '체형 관리',
];

const FLEXIBILITY_OPTIONS = ['매우 뻣뻣함', '보통', '유연한 편', '매우 유연함'];

const INTENSITY_OPTIONS = [
  '아주 편안한 이완',
  '부드러운 움직임',
  '적당한 운동감',
  '땀이 나는 활력',
];

const AGE_GROUPS = ['10대', '20대', '30대', '40대', '50대', '60대 이상'];

const FONT_SIZE_OPTIONS: Array<{
  id: 'normal' | 'large' | 'xlarge';
  label: string;
}> = [
  { id: 'normal', label: '보통' },
  { id: 'large', label: '크게' },
  { id: 'xlarge', label: '아주 크게' },
];

export function ProfileScreen({
  user,
  recordsCount,
  storedVideosCount,
  onUpdateUser,
  onLogoutToSplash,
  onDeleteRecordedVideos,
  onDeletePracticeRecords,
  onDeleteAccount,
}: ProfileScreenProps) {
  const [nameInput, setNameInput] = useState(user.name);
  const [emailInput, setEmailInput] = useState(user.email);
  const [precautionsInput, setPrecautionsInput] = useState(
    user.precautions ?? ''
  );
  const [medicalNoteInput, setMedicalNoteInput] = useState(
    user.medicalNote ?? ''
  );
  const [memberInfoNotice, setMemberInfoNotice] = useState('');

  const [confirmAction, setConfirmAction] = useState<
    null | 'videos' | 'records' | 'withdraw'
  >(null);
  const [actionStatusMessage, setActionStatusMessage] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const fontPref = user.fontSizePreference ?? 'normal';
  const cameraEnabled = user.cameraEnabled ?? true;
  const saveVideoEnabled = user.saveVideoEnabled ?? true;

  const handleSaveMemberInfo = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = nameInput.trim();
    const trimmedEmail = emailInput.trim();
    if (!trimmedName || !trimmedEmail) {
      setMemberInfoNotice('이름과 이메일을 비워둘 수 없어요.');
      return;
    }
    onUpdateUser({
      ...user,
      name: trimmedName,
      email: trimmedEmail,
      precautions: precautionsInput.trim() || undefined,
      medicalNote: medicalNoteInput.trim() || undefined,
    });
    setMemberInfoNotice(
      user.dataSource === 'demo'
        ? '체험 계정의 수정 사항이 이 브라우저에 반영되었어요.'
        : '회원 정보가 저장 및 Firebase에 반영되었어요.'
    );
  };

  const toggleMedicalCondition = (item: string) => {
    let next: string[];
    if (item === '없음') {
      next = ['없음'];
    } else {
      const withoutNone = user.medicalConditions.filter((c) => c !== '없음');
      if (withoutNone.includes(item)) {
        next = withoutNone.filter((c) => c !== item);
        if (next.length === 0) next = ['없음'];
      } else {
        next = [...withoutNone, item];
      }
    }
    onUpdateUser({ ...user, medicalConditions: next });
  };

  const togglePainArea = (area: string) => {
    let next: string[];
    if (area === '해당 없음') {
      next = ['해당 없음'];
    } else {
      const withoutNone = user.painAreas.filter((p) => p !== '해당 없음');
      if (withoutNone.includes(area)) {
        next = withoutNone.filter((p) => p !== area);
        if (next.length === 0) next = ['해당 없음'];
      } else {
        next = [...withoutNone, area];
      }
    }
    onUpdateUser({ ...user, painAreas: next });
  };

  const toggleGoal = (goal: YogaGoal) => {
    const exists = user.goals.includes(goal);
    if (exists && user.goals.length === 1) return;
    const next = exists
      ? user.goals.filter((g) => g !== goal)
      : [...user.goals, goal];
    onUpdateUser({ ...user, goals: next });
  };

  const executeConfirmedAction = async () => {
    if (!confirmAction || isBusy) return;
    setIsBusy(true);
    try {
      if (confirmAction === 'videos') {
        const deleted = await onDeleteRecordedVideos();
        setActionStatusMessage(
          deleted > 0
            ? `브라우저에 임시 저장된 촬영 영상 ${deleted}건을 삭제했어요.`
            : '삭제할 촬영 영상 파일이 남아있지 않아 기록 내 영상 연결을 정리했어요.'
        );
      } else if (confirmAction === 'records') {
        await onDeletePracticeRecords();
        setActionStatusMessage(
          '이 브라우저에 저장된 운동 기록과 연결된 촬영 영상을 모두 삭제했어요.'
        );
      } else if (confirmAction === 'withdraw') {
        await onDeleteAccount();
      }
    } finally {
      setConfirmAction(null);
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="font-serif-healing text-2xl sm:text-3xl font-bold text-[#51483F]">
          프로필 및 설정
        </h2>
        <p className="text-sm text-[#6E6256]">
          회원 정보와 건강·수련 맞춤 조건, 카메라·화면 환경을 편안하게 조절할 수
          있어요.
        </p>
      </div>

      {/* Firebase Sync & Local Video Storage Notice */}
      <div className="rounded-2xl bg-[#F0E7DB]/70 border border-[#E4DACD] px-4 py-3 text-xs text-[#51483F] leading-relaxed flex items-start gap-2.5">
        <Info className="w-4 h-4 text-[#829675] shrink-0 mt-0.5" />
        <p>
          {user.dataSource === 'demo'
            ? '현재 체험용 로컬 계정으로 이용 중입니다. 회원가입을 통해 계정을 만들면 Firebase Authentication 및 Firestore에 프로필·컨디션·운동 요약이 저장됩니다. 촬영 영상 파일은 개인정보와 용량 보호를 위해 이 기기의 브라우저에만 보관됩니다.'
            : '회원 계정(Firebase Authentication)과 프로필·건강 설정·수련 요약은 Firebase(sport-ai-makers-6a6ff)에 저장됩니다. 촬영한 동작 영상 파일은 개인정보 보호와 용량 관리를 위해 이 기기의 브라우저(IndexedDB)에만 보관됩니다.'}
        </p>
      </div>

      {/* 1. 회원 정보 수정 */}
      <form
        onSubmit={handleSaveMemberInfo}
        className="rounded-3xl bg-[#F0E7DB]/55 border border-[#E4DACD] p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-[#5B6D4F]">
              회원 계정 · 아이디 {user.loginId}
            </div>
            <h3 className="text-lg font-bold text-[#51483F]">회원 정보</h3>
          </div>
          <button
            type="button"
            onClick={onLogoutToSplash}
            className="min-h-[42px] px-4 rounded-2xl bg-[#FAF7F2] hover:bg-[#EBCDD2]/35 border border-[#E4DACD] text-xs sm:text-sm font-medium text-[#51483F] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <LogOut className="w-4 h-4 text-[#829675]" />
            <span>로그아웃</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="space-y-1 text-xs font-medium text-[#6E6256]">
            <span>이름</span>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF7F2] border border-[#E4DACD] text-sm text-[#51483F]"
            />
          </label>
          <label className="space-y-1 text-xs font-medium text-[#6E6256]">
            <span>이메일</span>
            <input
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF7F2] border border-[#E4DACD] text-sm text-[#51483F]"
            />
          </label>
          <label className="space-y-1 text-xs font-medium text-[#6E6256]">
            <span>연령대</span>
            <select
              value={user.ageGroup}
              onChange={(e) =>
                onUpdateUser({ ...user, ageGroup: e.target.value })
              }
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF7F2] border border-[#E4DACD] text-sm text-[#51483F]"
            >
              {AGE_GROUPS.map((age) => (
                <option key={age} value={age}>
                  {age}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 text-xs font-medium text-[#6E6256]">
            <span>건강·통증 메모</span>
            <input
              type="text"
              value={medicalNoteInput}
              onChange={(e) => setMedicalNoteInput(e.target.value)}
              placeholder="예: 오래 서 있으면 무릎이 뻐근함"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF7F2] border border-[#E4DACD] text-sm text-[#51483F]"
            />
          </label>
          <label className="space-y-1 text-xs font-medium text-[#6E6256]">
            <span>루틴 추천 시 주의사항</span>
            <input
              type="text"
              value={precautionsInput}
              onChange={(e) => setPrecautionsInput(e.target.value)}
              placeholder="예: 손목에 체중 싣는 동작 피하기"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF7F2] border border-[#E4DACD] text-sm text-[#51483F]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[#5B6D4F]">{memberInfoNotice}</span>
          <button
            type="submit"
            className="min-h-[44px] px-5 rounded-2xl bg-[#C3D3B5] hover:bg-[#b5c8a5] text-sm font-semibold text-[#51483F]"
          >
            회원 정보 적용하기
          </button>
        </div>
      </form>

      {/* 2. 요가 경력 · 유연성 · 운동 강도 · 운동 목적 · 질병 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="rounded-3xl bg-[#FAF7F2] border border-[#E4DACD] p-5 space-y-5">
          <h3 className="text-base font-bold text-[#51483F]">
            수련 수준 · 유연성 · 운동 강도
          </h3>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#6E6256]">
              요가 경력
            </span>
            <div className="flex flex-wrap gap-2">
              {EXPERIENCE_LEVELS.map((lvl) => {
                const active = user.experienceLevel === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() =>
                      onUpdateUser({ ...user, experienceLevel: lvl })
                    }
                    className={`min-h-[42px] px-3.5 rounded-2xl border text-xs sm:text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#C3D3B5] border-[#829675] text-[#51483F] font-semibold'
                        : 'bg-[#F0E7DB]/50 border-[#E4DACD] text-[#6E6256]'
                    }`}
                  >
                    {lvl}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#6E6256]">유연성</span>
            <div className="grid grid-cols-2 gap-2">
              {FLEXIBILITY_OPTIONS.map((flex) => {
                const active = user.flexibilityLevel === flex;
                return (
                  <button
                    key={flex}
                    type="button"
                    onClick={() =>
                      onUpdateUser({ ...user, flexibilityLevel: flex })
                    }
                    className={`min-h-[42px] px-3 rounded-2xl border text-xs sm:text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#C3D3B5] border-[#829675] text-[#51483F] font-semibold'
                        : 'bg-[#F0E7DB]/50 border-[#E4DACD] text-[#6E6256]'
                    }`}
                  >
                    {flex}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#6E6256]">
              운동 강도
            </span>
            <div className="grid grid-cols-2 gap-2">
              {INTENSITY_OPTIONS.map((intensity) => {
                const active = user.preferredIntensity === intensity;
                return (
                  <button
                    key={intensity}
                    type="button"
                    onClick={() =>
                      onUpdateUser({ ...user, preferredIntensity: intensity })
                    }
                    className={`min-h-[42px] px-3 rounded-2xl border text-xs sm:text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#C3D3B5] border-[#829675] text-[#51483F] font-semibold'
                        : 'bg-[#F0E7DB]/50 border-[#E4DACD] text-[#6E6256]'
                    }`}
                  >
                    {intensity}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#6E6256]">
              일주일 수련 목표 (주 {user.weeklyTargetDays}회)
            </span>
            <div className="grid grid-cols-4 gap-2">
              {[2, 3, 4, 5].map((days) => {
                const active = user.weeklyTargetDays === days;
                return (
                  <button
                    key={days}
                    type="button"
                    onClick={() =>
                      onUpdateUser({ ...user, weeklyTargetDays: days })
                    }
                    className={`min-h-[42px] rounded-2xl border text-sm font-semibold tabular-nums transition-colors ${
                      active
                        ? 'bg-[#C3D3B5] border-[#829675] text-[#51483F]'
                        : 'bg-[#F0E7DB]/50 border-[#E4DACD] text-[#6E6256]'
                    }`}
                  >
                    {days}일
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="rounded-3xl bg-[#FAF7F2] border border-[#E4DACD] p-5 space-y-5">
          <h3 className="text-base font-bold text-[#51483F]">
            운동 목적 · 질병 · 통증 부위
          </h3>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#6E6256]">
              운동 목적 (복수 선택 가능)
            </span>
            <div className="flex flex-wrap gap-2">
              {GOAL_OPTIONS.map((goal) => {
                const active = user.goals.includes(goal);
                return (
                  <button
                    key={goal}
                    type="button"
                    onClick={() => toggleGoal(goal)}
                    className={`min-h-[42px] px-3.5 rounded-2xl border text-xs sm:text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#C3D3B5] border-[#829675] text-[#51483F] font-semibold'
                        : 'bg-[#F0E7DB]/50 border-[#E4DACD] text-[#6E6256]'
                    }`}
                  >
                    {goal}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#6E6256]">
              질병 및 건강 상태
            </span>
            <div className="flex flex-wrap gap-2">
              {MEDICAL_OPTIONS.map((item) => {
                const active = user.medicalConditions.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleMedicalCondition(item)}
                    className={`min-h-[42px] px-3.5 rounded-2xl border text-xs sm:text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#EBCDD2]/75 border-[#c99ca4] text-[#51483F] font-semibold'
                        : 'bg-[#F0E7DB]/50 border-[#E4DACD] text-[#6E6256]'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#6E6256]">
              조심해야 할 통증 부위
            </span>
            <div className="flex flex-wrap gap-2">
              {PAIN_AREA_OPTIONS.map((area) => {
                const active = user.painAreas.includes(area);
                return (
                  <button
                    key={area}
                    type="button"
                    onClick={() => togglePainArea(area)}
                    className={`min-h-[42px] px-3.5 rounded-2xl border text-xs sm:text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#EBCDD2]/75 border-[#c99ca4] text-[#51483F] font-semibold'
                        : 'bg-[#F0E7DB]/50 border-[#E4DACD] text-[#6E6256]'
                    }`}
                  >
                    {area}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 3. 화면 · 음성 · 카메라 · 영상 저장 설정 */}
      <div className="rounded-3xl bg-[#FAF7F2] border border-[#E4DACD] p-5 sm:p-6 space-y-4">
        <h3 className="text-base font-bold text-[#51483F]">
          수련 환경 및 접근성 설정
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* 음성 안내 */}
          <button
            type="button"
            onClick={() =>
              onUpdateUser({
                ...user,
                voiceGuideEnabled: !user.voiceGuideEnabled,
              })
            }
            className="min-h-[60px] px-4 rounded-2xl bg-[#F0E7DB]/55 flex items-center justify-between gap-3 text-left"
          >
            <div className="flex items-center gap-3">
              <Volume2 className="w-5 h-5 text-[#829675] shrink-0" />
              <div>
                <div className="text-sm font-semibold text-[#51483F]">
                  음성 안내
                </div>
                <div className="text-xs text-[#6E6256]">
                  호흡·자세 피드백을 음성으로 들려드려요
                </div>
              </div>
            </div>
            <span
              className={`w-10 h-6 rounded-full flex items-center px-1 shrink-0 transition-colors ${
                user.voiceGuideEnabled
                  ? 'bg-[#829675] justify-end'
                  : 'bg-[#D8CCB9] justify-start'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-[#FAF7F2]" />
            </span>
          </button>

          {/* 카메라 사용 여부 */}
          <button
            type="button"
            onClick={() =>
              onUpdateUser({
                ...user,
                cameraEnabled: !cameraEnabled,
              })
            }
            className="min-h-[60px] px-4 rounded-2xl bg-[#F0E7DB]/55 flex items-center justify-between gap-3 text-left"
          >
            <div className="flex items-center gap-3">
              <Camera className="w-5 h-5 text-[#829675] shrink-0" />
              <div>
                <div className="text-sm font-semibold text-[#51483F]">
                  카메라 사용 여부
                </div>
                <div className="text-xs text-[#6E6256]">
                  끄면 카메라 없이 타이머·음성 가이드로 시작해요
                </div>
              </div>
            </div>
            <span
              className={`w-10 h-6 rounded-full flex items-center px-1 shrink-0 transition-colors ${
                cameraEnabled
                  ? 'bg-[#829675] justify-end'
                  : 'bg-[#D8CCB9] justify-start'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-[#FAF7F2]" />
            </span>
          </button>

          {/* 영상 저장 여부 */}
          <button
            type="button"
            onClick={() =>
              onUpdateUser({
                ...user,
                saveVideoEnabled: !saveVideoEnabled,
              })
            }
            className="min-h-[60px] px-4 rounded-2xl bg-[#F0E7DB]/55 flex items-center justify-between gap-3 text-left"
          >
            <div className="flex items-center gap-3">
              <Film className="w-5 h-5 text-[#829675] shrink-0" />
              <div>
                <div className="text-sm font-semibold text-[#51483F]">
                  영상 저장 여부 (브라우저 임시 저장)
                </div>
                <div className="text-xs text-[#6E6256]">
                  끄면 촬영 영상을 남기지 않고 자세만 분석해요
                </div>
              </div>
            </div>
            <span
              className={`w-10 h-6 rounded-full flex items-center px-1 shrink-0 transition-colors ${
                saveVideoEnabled
                  ? 'bg-[#829675] justify-end'
                  : 'bg-[#D8CCB9] justify-start'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-[#FAF7F2]" />
            </span>
          </button>

          {/* 저녁 스트레칭 알림 */}
          <button
            type="button"
            onClick={() =>
              onUpdateUser({
                ...user,
                reminderEnabled: !user.reminderEnabled,
              })
            }
            className="min-h-[60px] px-4 rounded-2xl bg-[#F0E7DB]/55 flex items-center justify-between gap-3 text-left"
          >
            <div className="flex items-center gap-3">
              <Bell className="w-5 h-5 text-[#829675] shrink-0" />
              <div>
                <div className="text-sm font-semibold text-[#51483F]">
                  저녁 스트레칭 알림 ({user.reminderTime})
                </div>
                <div className="text-xs text-[#6E6256]">
                  하루를 마무리하는 시간에 부드럽게 알려드려요
                </div>
              </div>
            </div>
            <span
              className={`w-10 h-6 rounded-full flex items-center px-1 shrink-0 transition-colors ${
                user.reminderEnabled
                  ? 'bg-[#829675] justify-end'
                  : 'bg-[#D8CCB9] justify-start'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-[#FAF7F2]" />
            </span>
          </button>
        </div>

        {/* 글자 크기 */}
        <div className="pt-2 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#6E6256]">
            <TypeIcon className="w-4 h-4 text-[#829675]" />
            <span>글자 크기</span>
          </div>
          <div className="grid grid-cols-3 gap-2 max-w-md">
            {FONT_SIZE_OPTIONS.map((opt) => {
              const active = fontPref === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onUpdateUser({ ...user, fontSizePreference: opt.id })
                  }
                  className={`min-h-[44px] rounded-2xl border text-xs sm:text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-[#C3D3B5] border-[#829675] text-[#51483F]'
                      : 'bg-[#F0E7DB]/50 border-[#E4DACD] text-[#6E6256]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4. 데이터 및 계정 관리 (촬영 영상 삭제, 운동 기록 삭제, 회원 탈퇴) */}
      <div className="rounded-3xl bg-[#EBCDD2]/25 border border-[#c99ca4] p-5 sm:p-6 space-y-4">
        <div className="space-y-1">
          <h3 className="text-base font-bold text-[#51483F]">
            데이터 및 계정 관리
          </h3>
          <p className="text-xs text-[#6E6256] tabular-nums">
            현재 이 브라우저에 보관 중인 운동 기록 {recordsCount}건 · 촬영
            영상 {storedVideosCount}건
          </p>
        </div>

        {actionStatusMessage && (
          <div className="rounded-2xl bg-[#FAF7F2] border border-[#C3D3B5] px-4 py-3 text-xs sm:text-sm font-medium text-[#5B6D4F] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{actionStatusMessage}</span>
          </div>
        )}

        {confirmAction ? (
          <div
            role="alertdialog"
            aria-label="삭제 확인"
            className="rounded-2xl bg-[#FAF7F2] border border-[#c99ca4] p-4 space-y-3"
          >
            <div className="flex items-start gap-2.5 text-sm text-[#51483F]">
              <AlertTriangle className="w-5 h-5 text-[#9c4c53] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold">
                  {confirmAction === 'videos'
                    ? '저장된 촬영 영상을 모두 삭제할까요?'
                    : confirmAction === 'records'
                    ? '모든 운동 기록과 영상을 삭제할까요?'
                    : '정말 회원 탈퇴를 진행할까요?'}
                </div>
                <p className="text-xs text-[#6E6256] leading-relaxed">
                  {confirmAction === 'videos'
                    ? '이 기기 브라우저에 임시 저장된 동작별 촬영 영상만 삭제되며, 수련 요약 기록은 유지됩니다.'
                    : confirmAction === 'records'
                    ? '이 기기 브라우저에 저장된 운동 세션 기록과 연결된 촬영 영상이 모두 삭제되며 되돌릴 수 없습니다.'
                    : '계정 정보, 오늘의 컨디션 출석, 운동 기록, 촬영 영상이 이 브라우저에서 모두 삭제되고 첫 화면으로 이동합니다.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void executeConfirmedAction()}
                className="min-h-[42px] px-4 rounded-xl bg-[#9c4c53] hover:bg-[#873f45] text-xs sm:text-sm font-bold text-[#FAF7F2]"
              >
                {isBusy ? '처리 중...' : '확인하고 삭제'}
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setConfirmAction(null)}
                className="min-h-[42px] px-4 rounded-xl bg-[#F0E7DB] hover:bg-[#e5d9c9] text-xs sm:text-sm font-semibold text-[#51483F]"
              >
                취소
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setActionStatusMessage('');
                setConfirmAction('videos');
              }}
              className="min-h-[46px] px-4 rounded-2xl bg-[#FAF7F2] hover:bg-[#F0E7DB] border border-[#E4DACD] text-xs sm:text-sm font-semibold text-[#51483F] inline-flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-4 h-4 text-[#9c4c53]" />
              <span>촬영 영상 삭제</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActionStatusMessage('');
                setConfirmAction('records');
              }}
              className="min-h-[46px] px-4 rounded-2xl bg-[#FAF7F2] hover:bg-[#F0E7DB] border border-[#E4DACD] text-xs sm:text-sm font-semibold text-[#51483F] inline-flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-4 h-4 text-[#9c4c53]" />
              <span>운동 기록 삭제</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActionStatusMessage('');
                setConfirmAction('withdraw');
              }}
              className="min-h-[46px] px-4 rounded-2xl bg-[#FAF7F2] hover:bg-[#EBCDD2]/50 border border-[#c99ca4] text-xs sm:text-sm font-semibold text-[#9c4c53] inline-flex items-center justify-center gap-1.5"
            >
              <UserX className="w-4 h-4" />
              <span>회원 탈퇴</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
