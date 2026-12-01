import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Ban,
  Camera,
  Clock,
  Image as ImageIcon,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Video,
  Wind,
} from 'lucide-react';
import { SafeImage } from '../components/common/SafeImage';
import { getVerifiedPoseById } from '../data/yogaPoseDb';
import type {
  AiRoutineRecommendation,
  DailyCondition,
  UserProfile,
  VerifiedYogaPose,
} from '../types/yoga';

interface RoutineScreenProps {
  user: UserProfile;
  condition: DailyCondition;
  recommendation: AiRoutineRecommendation | null;
  isLoading: boolean;
  errorMessage: string;
  excludedPoseIds: string[];
  preferEasier: boolean;
  onGenerateRoutine: (options?: {
    excludedIds?: string[];
    preferEasier?: boolean;
  }) => void;
  onReplacePoseWithAlternative: (stepOrder: number, altPose: VerifiedYogaPose) => void;
  onOpenConditionModal: () => void;
  onStartTodayYoga: (firstPose: VerifiedYogaPose) => void;
}

function formatDurationKorean(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m === 0) return `${s}초`;
  if (s === 0) return `${m}분`;
  return `${m}분 ${s}초`;
}

export function RoutineScreen({
  user,
  condition,
  recommendation,
  isLoading,
  errorMessage,
  excludedPoseIds,
  preferEasier,
  onGenerateRoutine,
  onReplacePoseWithAlternative,
  onOpenConditionModal,
  onStartTodayYoga,
}: RoutineScreenProps) {
  // 동작별 사진 / 실제 시범 영상 탭 상태
  const [mediaModeByOrder, setMediaModeByOrder] = useState<
    Record<number, 'photo' | 'video'>
  >({});

  const toggleMediaMode = (order: number, mode: 'photo' | 'video') => {
    setMediaModeByOrder((prev) => ({ ...prev, [order]: mode }));
  };

  const handleExcludePose = (poseId: string) => {
    const nextExcluded = Array.from(new Set([...excludedPoseIds, poseId]));
    onGenerateRoutine({ excludedIds: nextExcluded, preferEasier });
  };

  const handleTogglePreferEasier = () => {
    onGenerateRoutine({
      excludedIds: excludedPoseIds,
      preferEasier: !preferEasier,
    });
  };

  const handleResetFiltersAndRegenerate = () => {
    onGenerateRoutine({ excludedIds: [], preferEasier: false });
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header & Condition Summary */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#5B6D4F]">
            {user.name}님 맞춤 분석 · 경력 {user.experienceLevel} · 목표 {user.goals.join(', ')}
          </p>
          <h2 className="font-serif-healing text-2xl sm:text-3xl font-bold text-[#51483F]">
            오늘의 AI 맞춤형 요가 루틴
          </h2>
          <p className="text-xs text-[#6E6256] tabular-nums">
            오늘 컨디션: {condition.mood} · 근육통 {condition.muscleSoreness}단계 · 희망 시간 {condition.availableMinutes}분
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenConditionModal}
            className="min-h-[44px] px-3.5 rounded-2xl bg-[#F0E7DB] hover:bg-[#e5d9c9] text-xs sm:text-sm font-medium text-[#51483F] transition-colors whitespace-nowrap"
          >
            컨디션 수정
          </button>
          <button
            type="button"
            onClick={() =>
              onGenerateRoutine({ excludedIds: excludedPoseIds, preferEasier })
            }
            disabled={isLoading}
            className="min-h-[44px] px-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E4DACD] hover:bg-[#F0E7DB] text-xs sm:text-sm font-semibold text-[#51483F] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>새 루틴 조합</span>
          </button>
          <button
            type="button"
            onClick={handleTogglePreferEasier}
            disabled={isLoading}
            className={`min-h-[44px] px-3.5 rounded-2xl border text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              preferEasier
                ? 'bg-[#C3D3B5] border-[#829675] text-[#51483F]'
                : 'bg-[#FAF7F2] border-[#E4DACD] hover:bg-[#F0E7DB] text-[#51483F]'
            }`}
          >
            {preferEasier ? '쉬운 동작 우선 적용됨' : '더 쉬운 동작 추천받기'}
          </button>
        </div>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="rounded-3xl bg-[#F0E7DB]/70 border border-[#E4DACD] p-8 sm:p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FAF7F2] mx-auto flex items-center justify-center">
            <RefreshCw className="w-6 h-6 text-[#829675] animate-spin" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-bold text-[#51483F]">
              회원님의 오늘 몸 상태에 맞는 요가를 구성하고 있어요
            </h3>
            <p className="text-sm text-[#6E6256] max-w-md mx-auto leading-relaxed">
              가입 시 입력한 건강·통증 정보와 오늘의 근육통, 컨디션, 운동 시간을
              함께 살피며 안전한 순서를 만들고 있습니다.
            </p>
          </div>
        </div>
      )}

      {/* Error State (explicit error display, never masked) */}
      {!isLoading && errorMessage && (
        <div
          role="alert"
          className="rounded-3xl bg-[#EBCDD2]/45 border border-[#c99ca4] p-6 space-y-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#9c4c53] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[#51483F]">
                맞춤 루틴을 불러오지 못했어요
              </h3>
              <p className="text-sm text-[#51483F] leading-relaxed">
                {errorMessage}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onGenerateRoutine({ excludedIds: excludedPoseIds, preferEasier })
            }
            className="min-h-[46px] px-5 rounded-2xl bg-[#C3D3B5] hover:bg-[#b6c8a6] text-sm font-semibold text-[#51483F] inline-flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            <span>다시 시도하기</span>
          </button>
        </div>
      )}

      {/* Recommendation Result */}
      {!isLoading && !errorMessage && recommendation && (
        <>
          {/* Summary Card: 요가 유형, 추천 이유, 전체 운동 시간, 난이도 및 동작 개수 */}
          <section
            className={`rounded-3xl border p-6 sm:p-7 space-y-4 ${
              recommendation.safetyPaused
                ? 'bg-[#EBCDD2]/40 border-[#c99ca4]'
                : 'bg-[#F0E7DB]/65 border-[#E4DACD]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B6D4F]">
                <Sparkles className="w-4 h-4" />
                <span>요가 유형 · {recommendation.yogaType}</span>
              </div>

              {!recommendation.safetyPaused && (
                <div className="text-xs font-semibold text-[#51483F] tabular-nums">
                  총 {recommendation.totalMinutes}분 · {recommendation.difficultyLabel} ·{' '}
                  {recommendation.poseCount}개 동작
                </div>
              )}
            </div>

            <h3 className="font-serif-healing text-xl sm:text-2xl font-bold text-[#51483F] leading-snug">
              {recommendation.title}
            </h3>

            <div className="space-y-2 text-sm text-[#51483F] leading-relaxed">
              <p>
                <strong className="font-semibold">추천 이유:</strong>{' '}
                {recommendation.reason}
              </p>
              <div className="rounded-2xl bg-[#FAF7F2]/85 border border-[#E4DACD] p-3.5 flex items-start gap-2.5 text-xs sm:text-sm text-[#51483F]">
                <ShieldCheck className="w-4 h-4 text-[#829675] shrink-0 mt-0.5" />
                <span>{recommendation.safetyNote}</span>
              </div>
            </div>

            {excludedPoseIds.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[#6E6256]">
                <span>제외된 동작 {excludedPoseIds.length}개 반영됨</span>
                <button
                  type="button"
                  onClick={handleResetFiltersAndRegenerate}
                  className="font-semibold text-[#5B6D4F] underline underline-offset-4"
                >
                  제외 설정 초기화하고 다시 추천
                </button>
              </div>
            )}
          </section>

          {/* Ordered Pose List */}
          {!recommendation.safetyPaused && (
            <section className="space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#51483F]">
                  수행 순서대로 따라 하는 맞춤 동작 ({recommendation.steps.length}단계)
                </h3>
                <span className="text-xs text-[#6E6256]">
                  준비 · 본 운동 · 호흡 · 휴식 · 마무리 포함
                </span>
              </div>

              <div className="space-y-5">
                {recommendation.steps.map((step) => {
                  const mediaMode = mediaModeByOrder[step.order] || 'photo';
                  const altPose = getVerifiedPoseById(step.pose.easierAlternativeId);

                  return (
                    <article
                      key={`${step.order}-${step.pose.id}`}
                      className="rounded-3xl bg-[#FAF7F2] border border-[#E4DACD] overflow-hidden"
                    >
                      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                        {/* Left: Photo & Real Playable Demo Video Switcher */}
                        <div className="lg:col-span-5 bg-[#F0E7DB]/45 flex flex-col">
                          <div className="relative flex-1 min-h-[260px] sm:min-h-[300px] lg:min-h-0 bg-[#F0E7DB] overflow-hidden">
                            {mediaMode === 'video' ? (
                              <video
                                key={step.pose.videoUrl}
                                src={step.pose.videoUrl}
                                poster={step.pose.imageUrl}
                                controls
                                playsInline
                                loop
                                preload="metadata"
                                className="w-full h-64 sm:h-72 lg:absolute lg:inset-0 lg:w-full lg:h-full object-cover bg-[#F0E7DB]"
                              >
                                브라우저가 비디오 재생을 지원하지 않습니다.
                              </video>
                            ) : (
                              <SafeImage
                                src={step.pose.imageUrl}
                                alt={step.pose.koreanName}
                                className="w-full h-64 sm:h-72 lg:absolute lg:inset-0 lg:w-full lg:h-full object-cover"
                                fallbackTitle={step.pose.koreanName}
                              />
                            )}
                          </div>

                          <div className="p-2.5 bg-[#FAF7F2] border-t border-[#E4DACD] grid grid-cols-2 gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleMediaMode(step.order, 'photo')}
                              className={`min-h-[42px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                                mediaMode === 'photo'
                                  ? 'bg-[#C3D3B5] text-[#51483F]'
                                  : 'bg-[#F0E7DB]/60 text-[#6E6256]'
                              }`}
                            >
                              <ImageIcon className="w-3.5 h-3.5" />
                              <span>자세 사진</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleMediaMode(step.order, 'video')}
                              className={`min-h-[42px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                                mediaMode === 'video'
                                  ? 'bg-[#C3D3B5] text-[#51483F]'
                                  : 'bg-[#F0E7DB]/60 text-[#6E6256]'
                              }`}
                            >
                              <Video className="w-3.5 h-3.5" />
                              <span>시범 영상 재생</span>
                            </button>
                          </div>
                        </div>

                        {/* Right: Complete Pose Details */}
                        <div className="lg:col-span-7 p-5 sm:p-6 space-y-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1">
                              <div className="text-xs font-semibold text-[#5B6D4F] tabular-nums">
                                {String(step.order).padStart(2, '0')}. {step.phase} · 유지 시간{' '}
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3 inline" />
                                  {formatDurationKorean(step.durationSec)}
                                </span>
                              </div>
                              <h4 className="text-lg sm:text-xl font-bold text-[#51483F]">
                                {step.pose.koreanName}
                              </h4>
                              <p className="text-xs text-[#7C7065]">
                                {step.pose.sanskritName} · 난이도 {step.pose.difficulty}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleExcludePose(step.pose.id)}
                              className="min-h-[38px] px-3 rounded-xl bg-[#F0E7DB]/75 hover:bg-[#EBCDD2]/50 text-xs font-medium text-[#51483F] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                            >
                              <Ban className="w-3.5 h-3.5 text-[#8C7E70]" />
                              <span>어려우면 제외</span>
                            </button>
                          </div>

                          {/* AI 오늘 맞춤 코칭 한 줄 */}
                          <p className="text-sm text-[#51483F] leading-relaxed bg-[#F0E7DB]/55 rounded-2xl px-4 py-3">
                            {step.aiCoachingTip}
                          </p>

                          {/* 수행 방법 */}
                          <div className="space-y-1.5">
                            <div className="text-xs font-bold text-[#51483F]">
                              수행 방법
                            </div>
                            <ol className="space-y-1.5 text-xs sm:text-sm text-[#51483F] leading-relaxed">
                              {step.pose.steps.map((line, i) => (
                                <li key={i} className="flex items-start gap-2">
                                  <span className="font-semibold text-[#5B6D4F] tabular-nums">
                                    {i + 1}.
                                  </span>
                                  <span>{line}</span>
                                </li>
                              ))}
                            </ol>
                          </div>

                          {/* 호흡법 */}
                          <div className="flex items-start gap-2 text-xs sm:text-sm text-[#51483F] bg-[#C3D3B5]/25 rounded-2xl p-3.5">
                            <Wind className="w-4 h-4 text-[#5B6D4F] shrink-0 mt-0.5" />
                            <div>
                              <span className="font-semibold">호흡법: </span>
                              <span>{step.pose.breathingGuide}</span>
                            </div>
                          </div>

                          {/* 주의사항 */}
                          <div className="space-y-1 text-xs text-[#6E6256]">
                            <div className="font-semibold text-[#51483F]">
                              주의사항
                            </div>
                            <ul className="space-y-1">
                              {step.pose.cautions.map((caution, idx) => (
                                <li key={idx}>• {caution}</li>
                              ))}
                            </ul>
                          </div>

                          {/* 초보자용 대체 동작 */}
                          <div className="rounded-2xl bg-[#EBCDD2]/30 border border-[#E4DACD] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="space-y-0.5 text-xs text-[#51483F]">
                              <div className="font-bold">
                                초보자용 대체 동작: {step.pose.easierAlternativeName}
                              </div>
                              <p className="text-[#6E6256] leading-relaxed">
                                {step.pose.easierAlternativeGuide}
                              </p>
                            </div>

                            {altPose && altPose.id !== step.pose.id && (
                              <button
                                type="button"
                                onClick={() =>
                                  onReplacePoseWithAlternative(step.order, altPose)
                                }
                                className="min-h-[40px] px-3.5 rounded-xl bg-[#FAF7F2] hover:bg-[#C3D3B5]/60 border border-[#E4DACD] text-xs font-semibold text-[#51483F] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                              >
                                <ArrowLeftRight className="w-3.5 h-3.5 text-[#829675]" />
                                <span>이 동작으로 바꾸기</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* 화면 하단 고정 CTA: 오늘의 요가 시작하기 -> 카메라 촬영 화면 연결 */}
          {!recommendation.safetyPaused && recommendation.steps.length > 0 && (
            <div className="sticky bottom-4 z-30 pt-2">
              <div className="rounded-3xl bg-[#FAF7F2]/95 backdrop-blur-md border border-[#E4DACD] p-3 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                <div className="px-2 text-xs text-[#6E6256] hidden sm:block tabular-nums">
                  총 {recommendation.poseCount}개 동작 · 약 {recommendation.totalMinutes}분 · 카메라 자세 코칭 연결
                </div>
                <button
                  type="button"
                  onClick={() => onStartTodayYoga(recommendation.steps[0].pose)}
                  className="flex-1 sm:flex-initial min-h-[52px] px-7 rounded-2xl bg-[#C3D3B5] hover:bg-[#b5c8a5] active:scale-[0.99] text-[#51483F] font-bold text-base inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap"
                >
                  <Camera className="w-4 h-4" />
                  <Play className="w-4 h-4 fill-current" />
                  <span>오늘의 요가 시작하기</span>
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
