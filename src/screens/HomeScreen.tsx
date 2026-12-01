import {
  AlertTriangle,
  ChevronRight,
  NotebookPen,
  Play,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { SoftLeafDivider } from '../components/common/BotanicalAccent';
import { SafeImage } from '../components/common/SafeImage';
import { SLOGAN } from '../data/demoData';
import type { HomeRoutinePresentation } from '../services/conditionHomeBuilder';
import { MOOD_OPTIONS, evaluateSafetyRisk } from '../services/dailyLogStore';
import type {
  DailyCondition,
  ScreenId,
  UserProfile,
  YogaPose,
} from '../types/yoga';
import { getKstDisplayDate } from '../utils/dateKst';

interface HomeScreenProps {
  user: UserProfile;
  condition: DailyCondition;
  hasCheckedInToday: boolean;
  homePresentation: HomeRoutinePresentation;
  poses: YogaPose[];
  recordsCount: number;
  onOpenConditionModal: () => void;
  onNavigate: (screen: ScreenId) => void;
  onSelectPose: (pose: YogaPose) => void;
}

export function HomeScreen({
  user,
  condition,
  hasCheckedInToday,
  homePresentation,
  poses,
  recordsCount,
  onOpenConditionModal,
  onNavigate,
  onSelectPose,
}: HomeScreenProps) {
  const moodItem =
    MOOD_OPTIONS.find((m) => m.value === condition.mood) ?? MOOD_OPTIONS[2];
  const safety = evaluateSafetyRisk(condition);

  return (
    <div className="space-y-8">
      {/* Studio Greeting */}
      <section className="space-y-1.5">
        <p className="text-xs font-medium text-[#5B6D4F]">
          {getKstDisplayDate()} · {SLOGAN}
        </p>
        <h2 className="font-serif-healing text-2xl sm:text-3xl font-bold text-[#51483F] leading-snug">
          {user.name}님, 오늘 나를 위한 요가를 시작해볼까요?
        </h2>
      </section>

      {/* 1. 메인 요가 시작 히어로 — 오늘의 컨디션 기반 맞춤 루틴 & 멘트 */}
      <section aria-labelledby="moment-shanti-main">
        {hasCheckedInToday && safety.isRisky ? (
          <div className="rounded-[2rem] bg-[#EBCDD2]/40 border border-[#c99ca4] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 relative">
              <SafeImage
                src={homePresentation.coverImageUrl}
                alt="따뜻한 휴식이 필요한 오늘의 공간"
                className="w-full h-52 lg:h-full object-cover opacity-85"
                fallbackTitle="오늘의 안전 휴식 안내"
              />
            </div>

            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#9c4c53]">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>안전 우선 안내 · 감지된 증상: {safety.reasons.join(', ')}</span>
                </div>
                <h3
                  id="moment-shanti-main"
                  className="font-serif-healing text-xl sm:text-2xl font-bold text-[#51483F] leading-snug"
                >
                  {safety.guidanceTitle}
                </h3>
                <p className="text-sm leading-relaxed text-[#51483F]">
                  {safety.guidanceBody}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={onOpenConditionModal}
                  className="min-h-[50px] px-6 rounded-2xl bg-[#FAF7F2] hover:bg-[#F0E7DB] border border-[#E4DACD] text-sm font-semibold text-[#51483F] transition-colors"
                >
                  오늘의 컨디션 다시 확인하기
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-[2rem] bg-[#F0E7DB]/65 border border-[#E4DACD] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 relative">
              <SafeImage
                src={homePresentation.coverImageUrl}
                alt={homePresentation.title}
                className="w-full h-60 sm:h-72 lg:h-full object-cover"
                fallbackTitle={homePresentation.title}
              />
            </div>

            <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B6D4F]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{homePresentation.focusLabel}</span>
                </div>

                <h3
                  id="moment-shanti-main"
                  className="font-serif-healing text-2xl sm:text-[26px] font-bold text-[#51483F] leading-snug text-balance"
                >
                  {homePresentation.title}
                </h3>

                <p className="text-sm leading-relaxed text-[#6E6256]">
                  {homePresentation.ment}
                </p>

                <div className="pt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#51483F] tabular-nums">
                  <span>{homePresentation.durationMinutes}분 수련</span>
                  <span aria-hidden="true" className="text-[#8C7E70]">·</span>
                  <span>난이도 {homePresentation.levelLabel}</span>
                  <span aria-hidden="true" className="text-[#8C7E70]">·</span>
                  <span>{homePresentation.estimatedPoseCount}가지 동작</span>
                </div>
              </div>

              {/* 주 기능: 모먼트 샨티 요가 시작 메인 버튼 */}
              <button
                type="button"
                onClick={() => onNavigate('routine')}
                className="w-full min-h-[54px] px-6 py-3.5 rounded-2xl bg-[#C3D3B5] hover:bg-[#b5c8a5] active:scale-[0.99] text-[#51483F] font-bold text-base flex items-center justify-center gap-2.5 transition-all"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>모먼트 샨티 시작하기</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 2. 오늘의 컨디션 & 나의 기록들 (깔끔한 2열 밸런스) */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <button
          type="button"
          onClick={onOpenConditionModal}
          className="md:col-span-7 rounded-3xl bg-[#FAF7F2] border border-[#E4DACD] hover:border-[#829675] p-5 sm:p-6 text-left transition-colors flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between gap-3 w-full">
            <div className="flex items-center gap-2.5">
              <span className="w-10 h-10 rounded-2xl bg-[#F0E7DB] flex items-center justify-center shrink-0">
                <SlidersHorizontal className="w-5 h-5 text-[#829675]" />
              </span>
              <div>
                <h3 className="text-base font-bold text-[#51483F]">
                  오늘의 컨디션
                </h3>
                <p className="text-xs text-[#6E6256]">
                  {hasCheckedInToday
                    ? `오늘 ${condition.updatedAt} 기록됨`
                    : '하루 1회 내 몸 상태를 알려주세요'}
                </p>
              </div>
            </div>

            <span className="min-h-[38px] px-3.5 rounded-2xl bg-[#F0E7DB] text-xs font-semibold text-[#51483F] inline-flex items-center shrink-0">
              {hasCheckedInToday ? '수정하기' : '입력하기'}
            </span>
          </div>

          {hasCheckedInToday ? (
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-medium text-[#51483F] tabular-nums">
              <span>
                {moodItem.emoji} {condition.mood}
              </span>
              <span aria-hidden="true" className="text-[#8C7E70]">·</span>
              <span>근육통 {condition.muscleSoreness}단계</span>
              <span aria-hidden="true" className="text-[#8C7E70]">·</span>
              <span>운동 {condition.availableMinutes}분</span>
              {condition.symptoms.length > 0 && (
                <>
                  <span aria-hidden="true" className="text-[#8C7E70]">·</span>
                  <span className="text-xs text-[#6E6256]">
                    {condition.symptoms.join(', ')}
                  </span>
                </>
              )}
            </div>
          ) : (
            <p className="text-sm text-[#6E6256]">
              오늘의 기분과 근육통 정도를 입력하면 맞춤 루틴이 맞춰집니다.
            </p>
          )}
        </button>

        <button
          type="button"
          onClick={() => onNavigate('records')}
          className="md:col-span-5 rounded-3xl bg-[#EBCDD2]/28 border border-[#E4DACD] hover:border-[#c99ca4] p-5 sm:p-6 text-left transition-colors flex items-center justify-between gap-4"
        >
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-[#FAF7F2] flex items-center justify-center">
              <NotebookPen className="w-5 h-5 text-[#829675]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#51483F]">나의 기록들</h3>
              <p className="text-xs text-[#6E6256] mt-0.5 tabular-nums">
                누적 수련 및 자세 분석 {recordsCount}건
              </p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-[#51483F] shrink-0" />
        </button>
      </section>

      <SoftLeafDivider />

      {/* 3. 요가 동작 미리보기 갤러리 (시각적 완성도 & 수련 동기 부여) */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-[#51483F]">
              오늘의 요가 동작 미리보기
            </h3>
            <p className="text-xs text-[#6E6256] mt-0.5">
              호흡과 함께 천천히 따라 할 수 있는 동작을 먼저 살펴보세요.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('routine')}
            className="min-h-[40px] inline-flex items-center gap-1 text-xs font-semibold text-[#5B6D4F] hover:underline whitespace-nowrap"
          >
            <span>전체 루틴 보기</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {poses.map((pose) => (
            <button
              key={pose.id}
              type="button"
              onClick={() => onSelectPose(pose)}
              className="group text-left rounded-3xl bg-[#FAF7F2] border border-[#E4DACD] hover:border-[#829675] overflow-hidden transition-colors flex flex-col"
            >
              <div className="overflow-hidden bg-[#F0E7DB]">
                <SafeImage
                  src={pose.imageUrl}
                  alt={pose.koreanName}
                  className="w-full aspect-[4/3] object-cover group-hover:scale-[1.03] transition-transform duration-200"
                  fallbackTitle={pose.koreanName}
                />
              </div>
              <div className="p-4 space-y-1.5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-[#6E6256] tabular-nums">
                    {pose.targetArea} · {pose.durationSec}초 · {pose.difficulty}
                  </div>
                  <h4 className="text-base font-bold text-[#51483F] mt-1">
                    {pose.koreanName}
                  </h4>
                  <p className="text-xs text-[#6E6256] line-clamp-2 mt-1 leading-relaxed">
                    {pose.summary}
                  </p>
                </div>
                <div className="pt-2 text-xs font-semibold text-[#5B6D4F] inline-flex items-center gap-1">
                  <span>동작 가이드 보기</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
