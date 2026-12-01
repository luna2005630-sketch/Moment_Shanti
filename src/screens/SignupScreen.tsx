import { useState } from 'react';
import { ArrowLeft, Check, CheckCircle2, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import type {
  BodyFocusArea,
  RegisteredAccount,
  UserProfile,
  YogaExperienceLevel,
  YogaGoal,
} from '../types/yoga';
import { BotanicalLogoMark } from '../components/common/BotanicalAccent';

import { isLoginIdAvailableInFirestore } from '../services/firebaseClient';

interface SignupScreenProps {
  existingAccounts: RegisteredAccount[];
  onBack: () => void;
  onCompleteSignup: (account: RegisteredAccount) => Promise<void>;
  onGoLogin: () => void;
}

const EXPERIENCE_OPTIONS: Array<{
  level: YogaExperienceLevel;
  desc: string;
}> = [
  { level: '경험 없음', desc: '요가를 처음 접해보거나 스트레칭부터 시작하고 싶어요.' },
  { level: '초보자', desc: '기본 동작을 몇 번 따라 해본 적이 있어요.' },
  { level: '중급자', desc: '호흡과 연결된 플로우를 무리 없이 이어갈 수 있어요.' },
  { level: '상급자', desc: '난이도 있는 균형·코어 동작도 안정적으로 수련해요.' },
  { level: '코치', desc: '지도 경험이 있거나 세밀한 정렬·루틴 관리를 원해요.' },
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

const FREQUENCY_OPTIONS = ['주 1~2회', '주 3~4회', '주 5회 이상', '매일 조금씩'];

const INTENSITY_OPTIONS = [
  '아주 편안한 이완',
  '부드러운 움직임',
  '적당한 운동감',
  '땀이 나는 활력',
];

const EQUIPMENT_OPTIONS = [
  '없음 (맨몸)',
  '요가 매트',
  '요가 블록',
  '스트랩·수건',
  '폼롤러',
];

const AGE_GROUPS = ['10대', '20대', '30대', '40대', '50대', '60대 이상'];

export function SignupScreen({
  existingAccounts,
  onBack,
  onCompleteSignup,
  onGoLogin,
}: SignupScreenProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // 1단계: 이름, 이메일, 비밀번호, 비밀번호 확인
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [step1Password, setStep1Password] = useState('');
  const [step1PasswordConfirm, setStep1PasswordConfirm] = useState('');
  const [showStep1Password, setShowStep1Password] = useState(false);
  const [showStep1Confirm, setShowStep1Confirm] = useState(false);

  // 2단계: 로그인 아이디, 아이디 중복 확인, 비밀번호 확인 (1단계 재사용 지원)
  const [loginId, setLoginId] = useState('');
  const [idCheckStatus, setIdCheckStatus] = useState<
    'idle' | 'available' | 'duplicate'
  >('idle');
  const [idCheckMessage, setIdCheckMessage] = useState('');
  const [reuseStep1Password, setReuseStep1Password] = useState(true);
  const [step2PasswordConfirm, setStep2PasswordConfirm] = useState('');
  const [showStep2Confirm, setShowStep2Confirm] = useState(false);

  // 3단계: 건강 및 요가 정보 + 건강정보 수집 별도 동의
  const [experienceLevel, setExperienceLevel] =
    useState<YogaExperienceLevel>('초보자');
  const [medicalConditions, setMedicalConditions] = useState<string[]>(['없음']);
  const [medicalNote, setMedicalNote] = useState('');
  const [painAreas, setPainAreas] = useState<string[]>(['목·어깨']);
  const [goals, setGoals] = useState<YogaGoal[]>(['힐링', '유연성 향상']);
  const [flexibilityLevel, setFlexibilityLevel] = useState('보통');
  const [weeklyFrequency, setWeeklyFrequency] = useState('주 3~4회');
  const [preferredIntensity, setPreferredIntensity] = useState('부드러운 움직임');
  const [availableEquipment, setAvailableEquipment] = useState<string[]>([
    '요가 매트',
  ]);
  const [ageGroup, setAgeGroup] = useState('30대');
  const [precautions, setPrecautions] = useState('');
  const [healthConsentAgreed, setHealthConsentAgreed] = useState(false);
  const [showConsentDetail, setShowConsentDetail] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');
  const [isCheckingId, setIsCheckingId] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLoginIdChange = (value: string) => {
    setLoginId(value);
    setIdCheckStatus('idle');
    setIdCheckMessage('');
  };

  const handleCheckDuplicateId = async () => {
    const trimmed = loginId.trim();
    if (!trimmed || trimmed.length < 4) {
      setIdCheckStatus('duplicate');
      setIdCheckMessage('아이디는 영문·숫자 포함 4자 이상 입력해 주세요.');
      return;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(trimmed)) {
      setIdCheckStatus('duplicate');
      setIdCheckMessage('아이디는 영문, 숫자, 밑줄(_)만 사용할 수 있어요.');
      return;
    }
    const isTakenLocally = existingAccounts.some(
      (acc) => acc.loginId.toLowerCase() === trimmed.toLowerCase()
    );
    if (isTakenLocally) {
      setIdCheckStatus('duplicate');
      setIdCheckMessage('이미 사용 중인 아이디입니다. 다른 아이디를 입력해 주세요.');
      return;
    }

    setIsCheckingId(true);
    try {
      const availableRemote = await isLoginIdAvailableInFirestore(trimmed);
      if (!availableRemote) {
        setIdCheckStatus('duplicate');
        setIdCheckMessage('이미 사용 중인 아이디입니다. 다른 아이디를 입력해 주세요.');
      } else {
        setIdCheckStatus('available');
        setIdCheckMessage('사용 가능한 아이디입니다.');
      }
    } finally {
      setIsCheckingId(false);
    }
  };

  const toggleMultiOption = (
    list: string[],
    setter: (next: string[]) => void,
    item: string,
    exclusiveItem?: string
  ) => {
    if (exclusiveItem && item === exclusiveItem) {
      setter([exclusiveItem]);
      return;
    }
    const filtered = exclusiveItem
      ? list.filter((v) => v !== exclusiveItem)
      : [...list];
    if (filtered.includes(item)) {
      const next = filtered.filter((v) => v !== item);
      setter(next.length === 0 && exclusiveItem ? [exclusiveItem] : next);
    } else {
      setter([...filtered, item]);
    }
  };

  const toggleGoal = (goal: YogaGoal) => {
    setGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal]
    );
  };

  const mapPainToFocusAreas = (): BodyFocusArea[] => {
    const mapped: BodyFocusArea[] = [];
    if (painAreas.includes('목·어깨')) mapped.push('목·어깨');
    if (painAreas.includes('허리·골반')) mapped.push('허리·골반');
    if (painAreas.includes('다리·부종')) mapped.push('다리·부종');
    return mapped.length > 0 ? mapped : ['전신 순환'];
  };

  const handleNext = async () => {
    if (isSubmitting) return;
    setErrorMsg('');

    if (step === 1) {
      if (!name.trim()) {
        setErrorMsg('이름을 입력해 주세요.');
        return;
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        setErrorMsg('올바른 이메일 주소를 입력해 주세요.');
        return;
      }
      if (step1Password.length < 8) {
        setErrorMsg('비밀번호는 8자 이상으로 설정해 주세요.');
        return;
      }
      if (step1Password !== step1PasswordConfirm) {
        setErrorMsg('비밀번호와 비밀번호 확인이 일치하지 않습니다.');
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      if (!loginId.trim()) {
        setErrorMsg('로그인 아이디를 입력해 주세요.');
        return;
      }
      if (idCheckStatus !== 'available') {
        setErrorMsg('아이디 중복 확인을 먼저 완료해 주세요.');
        return;
      }
      if (!reuseStep1Password) {
        if (!step2PasswordConfirm) {
          setErrorMsg('1단계에서 입력한 비밀번호를 한 번 더 확인해 주세요.');
          return;
        }
        if (step2PasswordConfirm !== step1Password) {
          setErrorMsg('1단계에서 입력한 비밀번호와 일치하지 않습니다.');
          return;
        }
      }
      setStep(3);
      return;
    }

    // 3단계 검증
    if (goals.length === 0) {
      setErrorMsg('운동 목적을 최소 1개 이상 선택해 주세요.');
      return;
    }
    if (!healthConsentAgreed) {
      setErrorMsg('맞춤형 요가 안내를 위해 건강정보 수집·이용 동의가 필요합니다.');
      return;
    }

    const freqDays =
      weeklyFrequency === '매일 조금씩'
        ? 7
        : weeklyFrequency === '주 5회 이상'
        ? 5
        : weeklyFrequency === '주 3~4회'
        ? 4
        : 2;

    const newProfile: UserProfile = {
      id: `user-${Date.now()}`,
      loginId: loginId.trim(),
      name: name.trim(),
      email: email.trim(),
      experienceLevel,
      medicalConditions,
      medicalNote: medicalNote.trim() || undefined,
      painAreas,
      focusAreas: mapPainToFocusAreas(),
      goals,
      flexibilityLevel,
      weeklyFrequency,
      preferredIntensity,
      availableEquipment,
      ageGroup,
      precautions: precautions.trim() || undefined,
      healthConsentAgreed: true,
      healthConsentAt: new Date().toISOString().slice(0, 10),
      preferredMinutes: 15,
      weeklyTargetDays: freqDays,
      voiceGuideEnabled: true,
      reminderEnabled: true,
      reminderTime: '21:00',
      dataSource: 'session',
    };

    setIsSubmitting(true);
    try {
      await onCompleteSignup({
        loginId: loginId.trim(),
        password: step1Password,
        profile: newProfile,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : '회원가입 처리 중 오류가 발생했습니다. 입력 정보를 확인해 주세요.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const stepLabels = ['1. 기본 정보', '2. 계정 설정', '3. 건강·요가 정보'];

  return (
    <div className="min-h-dvh bg-[#FAF7F2] text-[#51483F] flex flex-col">
      <header className="w-full max-w-2xl mx-auto px-5 pt-5 pb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            setErrorMsg('');
            if (step > 1) {
              setStep((step - 1) as 1 | 2);
            } else {
              onBack();
            }
          }}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-2 rounded-xl text-sm font-medium text-[#51483F] hover:bg-[#F0E7DB]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{step > 1 ? '이전 단계' : '처음으로'}</span>
        </button>

        <div className="flex items-center gap-2">
          <BotanicalLogoMark className="w-7 h-7" />
          <span className="text-sm font-semibold">회원가입</span>
        </div>

        <span className="text-xs font-medium text-[#6E6256] tabular-nums w-14 text-right">
          {step} / 3 단계
        </span>
      </header>

      {/* Top 3-Step Progress Indicator */}
      <div className="w-full max-w-2xl mx-auto px-5 space-y-2">
        <div className="h-1.5 w-full rounded-full bg-[#F0E7DB] overflow-hidden">
          <div
            className="h-full bg-[#829675] transition-all duration-200 rounded-full"
            style={{ width: `${(step / 3) * 100}%` }}
          />
        </div>
        <div className="grid grid-cols-3 text-xs">
          {stepLabels.map((label, idx) => {
            const num = idx + 1;
            const active = step === num;
            const passed = step > num;
            return (
              <div
                key={label}
                className={`text-center py-1 font-medium ${
                  active
                    ? 'text-[#51483F] font-semibold'
                    : passed
                    ? 'text-[#5B6D4F]'
                    : 'text-[#8C7E70]'
                }`}
              >
                {label}
              </div>
            );
          })}
        </div>
      </div>

      <main className="flex-1 w-full max-w-2xl mx-auto px-5 py-6 flex flex-col justify-between">
        <div className="space-y-6">
          {/* Step Headline */}
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold text-[#51483F] leading-snug">
              {step === 1 && '편안한 시작을 위한 기본 정보를 알려주세요'}
              {step === 2 && '로그인에 사용할 아이디와 비밀번호를 확인해요'}
              {step === 3 && '내 몸에 꼭 맞는 수련을 위해 알려주세요'}
            </h1>
            <p className="text-xs sm:text-sm text-[#6E6256]">
              * 표시는 필수 입력 항목이며, 이전 단계로 돌아가도 입력한 내용은 그대로 유지됩니다.
            </p>
          </div>

          {/* STEP 1 */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="signup-name" className="font-medium text-[#51483F]">
                    이름 <span className="text-[#5B6D4F] text-xs font-semibold">* 필수</span>
                  </label>
                </div>
                <input
                  id="signup-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="실명 또는 불리고 싶은 이름"
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-white/85 border border-[#E4DACD] text-[#51483F] text-base"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="signup-email" className="block text-sm font-medium text-[#51483F]">
                  이메일 <span className="text-[#5B6D4F] text-xs font-semibold">* 필수</span>
                </label>
                <input
                  id="signup-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="example@email.com"
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-white/85 border border-[#E4DACD] text-[#51483F] text-base"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="signup-pw1" className="block text-sm font-medium text-[#51483F]">
                  비밀번호 <span className="text-[#5B6D4F] text-xs font-semibold">* 필수 (8자 이상)</span>
                </label>
                <div className="relative">
                  <input
                    id="signup-pw1"
                    type={showStep1Password ? 'text' : 'password'}
                    value={step1Password}
                    onChange={(e) => setStep1Password(e.target.value)}
                    placeholder="8자 이상의 비밀번호를 입력해 주세요"
                    className="w-full min-h-[48px] pl-4 pr-12 rounded-2xl bg-white/85 border border-[#E4DACD] text-[#51483F] text-base"
                  />
                  <button
                    type="button"
                    onClick={() => setShowStep1Password((prev) => !prev)}
                    aria-label={showStep1Password ? '비밀번호 숨기기' : '비밀번호 보기'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#6E6256] hover:text-[#51483F]"
                  >
                    {showStep1Password ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="signup-pw1-confirm" className="block text-sm font-medium text-[#51483F]">
                  비밀번호 확인 <span className="text-[#5B6D4F] text-xs font-semibold">* 필수</span>
                </label>
                <div className="relative">
                  <input
                    id="signup-pw1-confirm"
                    type={showStep1Confirm ? 'text' : 'password'}
                    value={step1PasswordConfirm}
                    onChange={(e) => setStep1PasswordConfirm(e.target.value)}
                    placeholder="비밀번호를 한 번 더 입력해 주세요"
                    className="w-full min-h-[48px] pl-4 pr-12 rounded-2xl bg-white/85 border border-[#E4DACD] text-[#51483F] text-base"
                  />
                  <button
                    type="button"
                    onClick={() => setShowStep1Confirm((prev) => !prev)}
                    aria-label={showStep1Confirm ? '비밀번호 숨기기' : '비밀번호 보기'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#6E6256] hover:text-[#51483F]"
                  >
                    {showStep1Confirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {step1PasswordConfirm && (
                  <p
                    className={`text-xs ${
                      step1Password === step1PasswordConfirm
                        ? 'text-[#5B6D4F]'
                        : 'text-[#9c4c53]'
                    }`}
                  >
                    {step1Password === step1PasswordConfirm
                      ? '비밀번호가 일치합니다.'
                      : '비밀번호가 서로 다릅니다.'}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="space-y-2">
                <label htmlFor="signup-login-id" className="block text-sm font-medium text-[#51483F]">
                  로그인 아이디 <span className="text-[#5B6D4F] text-xs font-semibold">* 필수</span>
                </label>
                <div className="flex gap-2">
                  <input
                    id="signup-login-id"
                    type="text"
                    value={loginId}
                    onChange={(e) => handleLoginIdChange(e.target.value)}
                    placeholder="영문, 숫자, 밑줄(_) 4자 이상"
                    className="flex-1 min-h-[48px] px-4 rounded-2xl bg-white/85 border border-[#E4DACD] text-[#51483F] text-base"
                  />
                  <button
                    type="button"
                    disabled={isCheckingId}
                    onClick={() => void handleCheckDuplicateId()}
                    className="min-h-[48px] px-4 rounded-2xl bg-[#F0E7DB] hover:bg-[#e5d9c9] disabled:opacity-60 text-sm font-semibold text-[#51483F] whitespace-nowrap shrink-0"
                  >
                    {isCheckingId ? '확인 중...' : '아이디 중복 확인'}
                  </button>
                </div>

                {idCheckMessage && (
                  <p
                    className={`text-xs flex items-center gap-1.5 ${
                      idCheckStatus === 'available'
                        ? 'text-[#5B6D4F] font-medium'
                        : 'text-[#9c4c53]'
                    }`}
                  >
                    {idCheckStatus === 'available' && (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{idCheckMessage}</span>
                  </p>
                )}
              </div>

              <div className="rounded-3xl bg-[#F0E7DB]/60 border border-[#E4DACD] p-5 space-y-4">
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-[#51483F]">
                    비밀번호 확인 <span className="text-[#5B6D4F] text-xs font-semibold">* 필수</span>
                  </div>
                  <p className="text-xs text-[#6E6256]">
                    1단계에서 설정하신 비밀번호를 그대로 사용하거나, 직접 다시 입력해 확인할 수 있어요.
                  </p>
                </div>

                <label className="min-h-[44px] flex items-center gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={reuseStep1Password}
                    onChange={(e) => {
                      setReuseStep1Password(e.target.checked);
                      if (e.target.checked) {
                        setStep2PasswordConfirm(step1Password);
                      } else {
                        setStep2PasswordConfirm('');
                      }
                    }}
                    className="w-5 h-5 accent-[#829675] rounded"
                  />
                  <span className="text-sm font-medium text-[#51483F]">
                    1단계에서 입력한 비밀번호 재사용하기
                  </span>
                </label>

                {reuseStep1Password ? (
                  <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACD] px-4 py-3 text-xs text-[#5B6D4F] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>1단계에서 입력하신 비밀번호가 그대로 적용되었습니다.</span>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="signup-pw2-confirm"
                      className="block text-xs font-medium text-[#51483F]"
                    >
                      1단계 비밀번호 직접 확인 입력
                    </label>
                    <div className="relative">
                      <input
                        id="signup-pw2-confirm"
                        type={showStep2Confirm ? 'text' : 'password'}
                        value={step2PasswordConfirm}
                        onChange={(e) => setStep2PasswordConfirm(e.target.value)}
                        placeholder="1단계에서 입력한 비밀번호 입력"
                        className="w-full min-h-[48px] pl-4 pr-12 rounded-2xl bg-white/85 border border-[#E4DACD] text-[#51483F] text-base"
                      />
                      <button
                        type="button"
                        onClick={() => setShowStep2Confirm((prev) => !prev)}
                        aria-label={showStep2Confirm ? '비밀번호 숨기기' : '비밀번호 보기'}
                        className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#6E6256]"
                      >
                        {showStep2Confirm ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 3 */}
          {step === 3 && (
            <div className="space-y-6">
              {/* 요가 경력 (필수) */}
              <div className="space-y-2.5">
                <span className="block text-sm font-semibold text-[#51483F]">
                  요가 경력 <span className="text-[#5B6D4F] text-xs">* 필수</span>
                </span>
                <div className="space-y-2">
                  {EXPERIENCE_OPTIONS.map((opt) => {
                    const selected = experienceLevel === opt.level;
                    return (
                      <button
                        key={opt.level}
                        type="button"
                        onClick={() => setExperienceLevel(opt.level)}
                        className={`w-full min-h-[52px] px-4 py-3 rounded-2xl border text-left transition-colors flex items-center justify-between gap-3 ${
                          selected
                            ? 'bg-[#C3D3B5]/45 border-[#829675]'
                            : 'bg-[#F0E7DB]/45 border-[#E4DACD] hover:bg-[#F0E7DB]/80'
                        }`}
                      >
                        <div>
                          <span className="text-sm font-semibold text-[#51483F]">
                            {opt.level}
                          </span>
                          <span className="block text-xs text-[#6E6256] mt-0.5">
                            {opt.desc}
                          </span>
                        </div>
                        {selected && <Check className="w-4 h-4 text-[#5B6D4F] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 운동 목적 (필수, 복수 선택) */}
              <div className="space-y-2.5">
                <span className="block text-sm font-semibold text-[#51483F]">
                  운동 목적 (복수 선택) <span className="text-[#5B6D4F] text-xs">* 필수</span>
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {GOAL_OPTIONS.map((goal) => {
                    const active = goals.includes(goal);
                    return (
                      <button
                        key={goal}
                        type="button"
                        onClick={() => toggleGoal(goal)}
                        className={`min-h-[46px] px-3.5 rounded-2xl border text-sm font-medium transition-colors flex items-center justify-between gap-1 ${
                          active
                            ? 'bg-[#EBCDD2]/55 border-[#c99ca4] text-[#51483F] font-semibold'
                            : 'bg-[#F0E7DB]/50 border-[#E4DACD] text-[#6E6256]'
                        }`}
                      >
                        <span>{goal}</span>
                        {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 유연성, 운동 빈도, 선호 강도, 연령대 (필수) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <span className="block text-sm font-semibold text-[#51483F]">
                    현재 유연성 <span className="text-[#5B6D4F] text-xs">* 필수</span>
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {FLEXIBILITY_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setFlexibilityLevel(opt)}
                        className={`min-h-[44px] px-3 rounded-2xl border text-xs sm:text-sm font-medium transition-colors ${
                          flexibilityLevel === opt
                            ? 'bg-[#C3D3B5] border-[#829675] text-[#51483F] font-semibold'
                            : 'bg-[#F0E7DB]/50 border-[#E4DACD] text-[#6E6256]'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-sm font-semibold text-[#51483F]">
                    운동 빈도 <span className="text-[#5B6D4F] text-xs">* 필수</span>
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {FREQUENCY_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setWeeklyFrequency(opt)}
                        className={`min-h-[44px] px-3 rounded-2xl border text-xs sm:text-sm font-medium transition-colors ${
                          weeklyFrequency === opt
                            ? 'bg-[#C3D3B5] border-[#829675] text-[#51483F] font-semibold'
                            : 'bg-[#F0E7DB]/50 border-[#E4DACD] text-[#6E6256]'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-sm font-semibold text-[#51483F]">
                    선호 운동 강도 <span className="text-[#5B6D4F] text-xs">* 필수</span>
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {INTENSITY_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setPreferredIntensity(opt)}
                        className={`min-h-[44px] px-3 rounded-2xl border text-xs sm:text-sm font-medium transition-colors ${
                          preferredIntensity === opt
                            ? 'bg-[#C3D3B5] border-[#829675] text-[#51483F] font-semibold'
                            : 'bg-[#F0E7DB]/50 border-[#E4DACD] text-[#6E6256]'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-sm font-semibold text-[#51483F]">
                    연령대 <span className="text-[#7C7065] text-xs font-normal">선택</span>
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {AGE_GROUPS.map((age) => (
                      <button
                        key={age}
                        type="button"
                        onClick={() => setAgeGroup(age)}
                        className={`min-h-[44px] px-2 rounded-2xl border text-xs sm:text-sm font-medium transition-colors ${
                          ageGroup === age
                            ? 'bg-[#C3D3B5] border-[#829675] text-[#51483F] font-semibold'
                            : 'bg-[#F0E7DB]/50 border-[#E4DACD] text-[#6E6256]'
                        }`}
                      >
                        {age}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 평소 통증 부위 (선택) */}
              <div className="space-y-2.5">
                <span className="block text-sm font-semibold text-[#51483F]">
                  평소 통증 부위 (복수 선택) <span className="text-[#7C7065] text-xs font-normal">선택</span>
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PAIN_AREA_OPTIONS.map((area) => {
                    const active = painAreas.includes(area);
                    return (
                      <button
                        key={area}
                        type="button"
                        onClick={() =>
                          toggleMultiOption(painAreas, setPainAreas, area, '해당 없음')
                        }
                        className={`min-h-[44px] px-3 rounded-2xl border text-xs sm:text-sm font-medium transition-colors ${
                          active
                            ? 'bg-[#C3D3B5] border-[#829675] text-[#51483F] font-semibold'
                            : 'bg-[#F0E7DB]/50 border-[#E4DACD] text-[#6E6256]'
                        }`}
                      >
                        {area}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 지병 및 부상 (선택) */}
              <div className="space-y-2.5">
                <span className="block text-sm font-semibold text-[#51483F]">
                  지병 및 부상 이력 <span className="text-[#7C7065] text-xs font-normal">선택</span>
                </span>
                <div className="flex flex-wrap gap-2">
                  {MEDICAL_OPTIONS.map((item) => {
                    const active = medicalConditions.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() =>
                          toggleMultiOption(
                            medicalConditions,
                            setMedicalConditions,
                            item,
                            '없음'
                          )
                        }
                        className={`min-h-[44px] px-3.5 rounded-2xl border text-xs sm:text-sm font-medium transition-colors ${
                          active
                            ? 'bg-[#EBCDD2]/55 border-[#c99ca4] text-[#51483F] font-semibold'
                            : 'bg-[#F0E7DB]/50 border-[#E4DACD] text-[#6E6256]'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={medicalNote}
                  onChange={(e) => setMedicalNote(e.target.value)}
                  placeholder="기타 지병이나 부상 내용이 있다면 편하게 적어주세요 (선택)"
                  className="w-full min-h-[46px] px-4 rounded-2xl bg-white/85 border border-[#E4DACD] text-sm text-[#51483F]"
                />
              </div>

              {/* 사용 가능한 운동 도구 (선택) */}
              <div className="space-y-2.5">
                <span className="block text-sm font-semibold text-[#51483F]">
                  사용 가능한 운동 도구 <span className="text-[#7C7065] text-xs font-normal">선택</span>
                </span>
                <div className="flex flex-wrap gap-2">
                  {EQUIPMENT_OPTIONS.map((eq) => {
                    const active = availableEquipment.includes(eq);
                    return (
                      <button
                        key={eq}
                        type="button"
                        onClick={() =>
                          toggleMultiOption(
                            availableEquipment,
                            setAvailableEquipment,
                            eq,
                            '없음 (맨몸)'
                          )
                        }
                        className={`min-h-[44px] px-3.5 rounded-2xl border text-xs sm:text-sm font-medium transition-colors ${
                          active
                            ? 'bg-[#C3D3B5] border-[#829675] text-[#51483F] font-semibold'
                            : 'bg-[#F0E7DB]/50 border-[#E4DACD] text-[#6E6256]'
                        }`}
                      >
                        {eq}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 주의사항 (선택) */}
              <div className="space-y-1.5">
                <label htmlFor="signup-precautions" className="block text-sm font-semibold text-[#51483F]">
                  수련 시 주의사항 <span className="text-[#7C7065] text-xs font-normal">선택</span>
                </label>
                <textarea
                  id="signup-precautions"
                  rows={2}
                  value={precautions}
                  onChange={(e) => setPrecautions(e.target.value)}
                  placeholder="예: 임신 중이거나, 어지럼증이 있어 머리 숙이는 동작은 피하고 싶어요."
                  className="w-full p-3.5 rounded-2xl bg-white/85 border border-[#E4DACD] text-sm text-[#51483F]"
                />
              </div>

              {/* 건강정보 수집에 대한 별도 동의 기능 */}
              <div className="rounded-3xl bg-[#F0E7DB]/75 border border-[#D8CCB9] p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#51483F]">
                    <ShieldCheck className="w-5 h-5 text-[#829675] shrink-0" />
                    <span>
                      건강정보 수집·이용 별도 동의{' '}
                      <span className="text-[#5B6D4F] text-xs font-semibold">* 필수</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowConsentDetail((prev) => !prev)}
                    className="text-xs font-semibold text-[#5B6D4F] underline underline-offset-4 whitespace-nowrap"
                  >
                    {showConsentDetail ? '내용 접기' : '자세히 보기'}
                  </button>
                </div>

                {showConsentDetail && (
                  <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACD] p-3.5 text-xs text-[#6E6256] leading-relaxed space-y-1">
                    <p>• 수집 항목: 요가 경력, 지병 및 부상 이력, 통증 부위, 유연성, 주의사항</p>
                    <p>• 이용 목적: 무리한 동작 제외 및 개인 맞춤형 홈요가 루틴·자세 피드백 제공</p>
                    <p>• 보유 기간: 회원 탈퇴 또는 동의 철회 시까지 안전하게 보관되며 외부에 제공되지 않습니다.</p>
                  </div>
                )}

                <label className="min-h-[44px] flex items-start gap-3 cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    checked={healthConsentAgreed}
                    onChange={(e) => setHealthConsentAgreed(e.target.checked)}
                    className="w-5 h-5 mt-0.5 accent-[#829675] rounded shrink-0"
                  />
                  <span className="text-sm text-[#51483F] leading-relaxed">
                    맞춤형 요가 추천과 안전한 수련 안내를 위해 위 민감정보(건강정보)를
                    수집·이용하는 것에 별도 동의합니다.
                  </span>
                </label>
              </div>
            </div>
          )}

          {errorMsg && (
            <p
              role="alert"
              className="text-sm text-[#9c4c53] bg-[#EBCDD2]/45 px-4 py-3 rounded-2xl"
            >
              {errorMsg}
            </p>
          )}
        </div>

        <div className="pt-8 space-y-3">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void handleNext()}
            className="w-full min-h-[52px] rounded-2xl bg-[#C3D3B5] hover:bg-[#b6c8a6] disabled:opacity-60 text-[#51483F] font-semibold text-base transition-colors"
          >
            {isSubmitting
              ? 'Firebase 계정 등록 중...'
              : step < 3
              ? '다음 단계로'
              : '회원가입 완료하고 시작하기'}
          </button>

          <p className="text-center text-xs text-[#6E6256]">
            이미 계정이 있으신가요?{' '}
            <button
              type="button"
              onClick={onGoLogin}
              className="font-semibold text-[#51483F] underline underline-offset-4"
            >
              로그인하기
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}
