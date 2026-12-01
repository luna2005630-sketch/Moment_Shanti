import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Info,
  Lightbulb,
  NotebookPen,
  RefreshCw,
  ShieldAlert,
  SkipForward,
  Sparkles,
  ThumbsUp,
  Video,
  X,
} from 'lucide-react';
import { SafeImage } from '../components/common/SafeImage';
import { getVerifiedPoseCriteria } from '../data/yogaPoseCriteria';
import { VERIFIED_YOGA_POSES } from '../data/yogaPoseDb';
import { loadPoseVideoBlobUrl } from '../services/localVideoStore';
import type { PoseFeedbackReport, ScreenId } from '../types/yoga';

interface FeedbackScreenProps {
  report: PoseFeedbackReport;
  initialCardIndex?: number;
  isSaved: boolean;
  onSaveToRecords: (report: PoseFeedbackReport) => void;
  onCloseToHome: () => void;
  onRetryAnalysis?: () => void;
  onNavigate: (screen: ScreenId) => void;
}

export function FeedbackScreen({
  report,
  initialCardIndex = 0,
  isSaved,
  onSaveToRecords,
  onCloseToHome,
  onRetryAnalysis,
  onNavigate,
}: FeedbackScreenProps) {
  const [currentCardIndex, setCurrentCardIndex] = useState(initialCardIndex);
  const [expandedDetailsByOrder, setExpandedDetailsByOrder] = useState<
    Record<number, boolean>
  >({});
  const [resolvedVideoUrls, setResolvedVideoUrls] = useState<
    Record<string, string>
  >({});
  const touchStartXRef = useRef<number | null>(null);
  const createdBlobUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    setCurrentCardIndex(Math.max(0, initialCardIndex));
  }, [report.id, initialCardIndex]);

  useEffect(() => {
    return () => {
      for (const url of createdBlobUrlsRef.current) {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // Ignore
        }
      }
      createdBlobUrlsRef.current = [];
    };
  }, []);

  const isAnalyzing = report.analysisStatus === 'analyzing';
  const isError = report.analysisStatus === 'error';
  const isInsufficient = report.analysisStatus === 'insufficient';
  const isFailureOrInsufficient = isError || isInsufficient;

  const recordedItems = report.recordedItems ?? [];
  const safeIndex = Math.min(
    Math.max(0, currentCardIndex),
    Math.max(0, recordedItems.length - 1)
  );
  const activeItem = recordedItems[safeIndex];

  const handlePrevCard = () => {
    setCurrentCardIndex((prev) => Math.max(0, prev - 1));
  };

  const handleNextCard = () => {
    setCurrentCardIndex((prev) =>
      Math.min(Math.max(0, recordedItems.length - 1), prev + 1)
    );
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) < 48) return;
    if (delta < 0) {
      handleNextCard();
    } else {
      handlePrevCard();
    }
  };

  const toggleDetails = (order: number) => {
    setExpandedDetailsByOrder((prev) => ({
      ...prev,
      [order]: !prev[order],
    }));
  };

  const activePoseMeta = activeItem
    ? VERIFIED_YOGA_POSES.find((p) => p.id === activeItem.poseId)
    : undefined;
  const activeCriteria = activeItem
    ? getVerifiedPoseCriteria(activeItem.poseId)
    : undefined;
  const activeReferenceImage =
    activeItem?.referenceImageUrl || activePoseMeta?.imageUrl || '';
  const activeSanskritName =
    activeItem?.sanskritName || activePoseMeta?.sanskritName || '';

  useEffect(() => {
    const key = activeItem?.videoStorageKey;
    if (!key || activeItem?.videoBlobUrl || key in resolvedVideoUrls) return;
    let cancelled = false;
    void (async () => {
      const url = await loadPoseVideoBlobUrl(key);
      if (cancelled) {
        if (url) URL.revokeObjectURL(url);
        return;
      }
      if (url) {
        createdBlobUrlsRef.current.push(url);
        setResolvedVideoUrls((prev) => ({ ...prev, [key]: url }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeItem?.videoStorageKey, activeItem?.videoBlobUrl, resolvedVideoUrls]);

  const activeVideoSrc = activeItem
    ? activeItem.videoBlobUrl ||
      (activeItem.videoStorageKey
        ? resolvedVideoUrls[activeItem.videoStorageKey]
        : undefined)
    : undefined;

  return (
    <div className="space-y-6">
      {/* Header Row with Desktop Top-Right X Button */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#5B6D4F]">
            {report.completedAt} · {report.routineTitle}
          </p>
          <h2 className="font-serif-healing text-2xl sm:text-3xl font-bold text-[#51483F]">
            AI 요가 자세 피드백
          </h2>
        </div>

        <button
          type="button"
          onClick={onCloseToHome}
          aria-label="피드백 닫고 홈으로 이동"
          className="hidden lg:inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-2xl bg-[#F0E7DB] hover:bg-[#e5d9c9] text-[#51483F] transition-colors shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Analyzing State */}
      {isAnalyzing && (
        <div className="rounded-3xl bg-[#F0E7DB]/70 border border-[#E4DACD] p-8 flex flex-col items-center justify-center text-center space-y-3">
          <RefreshCw className="w-8 h-8 text-[#829675] animate-spin" />
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-bold text-[#51483F]">
              촬영한 자세를 꼼꼼히 살펴보고 있어요
            </h3>
            <p className="text-xs sm:text-sm text-[#6E6256] max-w-md leading-relaxed">
              실제 촬영된 영상과 관절 움직임을 검증된 요가 자세 기준에 맞춰
              초보자도 이해하기 쉽게 정리하고 있습니다.
            </p>
          </div>
        </div>
      )}

      {/* Insufficient Data or AI Analysis Failure State (Strictly NO fake feedback) */}
      {isFailureOrInsufficient && (
        <div
          role="alert"
          className="rounded-3xl bg-[#EBCDD2]/40 border border-[#c99ca4] p-6 space-y-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-[#9c4c53] shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <h3 className="text-base sm:text-lg font-bold text-[#51483F]">
                {isInsufficient
                  ? '자세 분석에 필요한 촬영 데이터가 부족해요'
                  : 'AI 자세 분석을 완료하지 못했어요'}
              </h3>
              <p className="text-sm text-[#51483F] leading-relaxed">
                {report.analysisError ||
                  (isInsufficient
                    ? '전신이 카메라 안에 들어온 상태로 동작을 2초 이상 촬영해야 정확한 자세 피드백을 드릴 수 있어요. 부정확한 추측 대신 다시 촬영하거나 분석을 재시도해 주세요.'
                    : '일시적인 네트워크 또는 AI 응답 오류로 자세 분석에 실패했습니다. 임의의 피드백을 만들지 않았으니 다시 분석하기를 눌러 주세요.')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {onRetryAnalysis && (
              <button
                type="button"
                onClick={onRetryAnalysis}
                className="min-h-[46px] px-5 rounded-2xl bg-[#FAF7F2] hover:bg-[#F0E7DB] border border-[#E4DACD] text-sm font-bold text-[#51483F] inline-flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4 text-[#829675]" />
                <span>다시 분석하기</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('cameraGuide')}
              className="min-h-[46px] px-5 rounded-2xl bg-[#C3D3B5] hover:bg-[#b5c8a5] text-sm font-bold text-[#51483F] inline-flex items-center gap-2"
            >
              <Video className="w-4 h-4" />
              <span>다시 촬영하기</span>
            </button>
          </div>
        </div>
      )}

      {/* Overall Summary Card (Shown when NOT analyzing and NOT failed/insufficient) */}
      {!isAnalyzing && !isFailureOrInsufficient && (
        <div className="rounded-3xl bg-[#F0E7DB]/65 border border-[#E4DACD] p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-4 flex flex-col items-center justify-center text-center p-4 rounded-2xl bg-[#FAF7F2] border border-[#E4DACD]">
            {typeof report.overallScore === 'number' ? (
              <>
                <span className="text-xs text-[#6E6256]">
                  목표 동작 자세 일치도
                </span>
                <div className="text-4xl font-bold text-[#51483F] mt-1 tabular-nums">
                  {report.overallScore}
                  <span className="text-base font-medium text-[#6E6256] ml-0.5">
                    %
                  </span>
                </div>
                <span className="text-xs font-medium text-[#5B6D4F] mt-1">
                  {report.overallBalanceText}
                </span>
              </>
            ) : (
              <>
                <span className="text-xs text-[#6E6256]">
                  {report.mode === 'no-camera'
                    ? '가이드 수련 완료'
                    : '수련 요약'}
                </span>
                <div className="text-lg font-bold text-[#51483F] mt-1.5">
                  {report.mode === 'no-camera'
                    ? '카메라 없이 진행'
                    : '수련 완료'}
                </div>
                <span className="text-xs font-medium text-[#5B6D4F] mt-1">
                  {report.overallBalanceText}
                </span>
              </>
            )}
          </div>

          <div className="md:col-span-8 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#51483F]">
              <Sparkles className="w-4 h-4 text-[#829675]" />
              <span>쉬운 자세 총평</span>
            </div>
            <p className="text-sm sm:text-base text-[#51483F] leading-relaxed">
              {report.warmComment}
            </p>
            <p className="text-xs text-[#6E6256]">
              다음 수련 제안 · {report.nextSuggestion}
            </p>
            {report.analysisConfidenceSummary && (
              <p className="text-xs text-[#5B6D4F] bg-[#FAF7F2]/80 rounded-xl px-3 py-2 border border-[#E4DACD]">
                {report.analysisConfidenceSummary}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Horizontal Swipeable Sequential Pose Feedback Cards */}
      {!isAnalyzing && !isFailureOrInsufficient && recordedItems.length > 0 && activeItem && (
        <section className="space-y-4" aria-label="동작 순서별 피드백 카드">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[#51483F]">
                동작별 자세 피드백 카드
              </h3>
              <p className="text-xs text-[#6E6256]">
                좌우 화살표 또는 스와이프로 동작 순서대로 확인해 보세요.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrevCard}
                disabled={safeIndex === 0}
                aria-label="이전 동작 피드백"
                className="min-h-[42px] min-w-[42px] rounded-xl bg-[#F0E7DB] hover:bg-[#e5d9c9] disabled:opacity-40 flex items-center justify-center text-[#51483F]"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="text-xs font-bold text-[#51483F] tabular-nums px-2">
                {safeIndex + 1} / {recordedItems.length}
              </span>
              <button
                type="button"
                onClick={handleNextCard}
                disabled={safeIndex >= recordedItems.length - 1}
                aria-label="다음 동작 피드백"
                className="min-h-[42px] min-w-[42px] rounded-xl bg-[#F0E7DB] hover:bg-[#e5d9c9] disabled:opacity-40 flex items-center justify-center text-[#51483F]"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Pose Sequence Selector Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {recordedItems.map((item, idx) => {
              const selected = idx === safeIndex;
              return (
                <button
                  key={`${item.order}-${item.poseId}-${idx}`}
                  type="button"
                  onClick={() => setCurrentCardIndex(idx)}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                    selected
                      ? 'bg-[#829675] text-[#FAF7F2]'
                      : 'bg-[#F0E7DB]/80 text-[#6E6256] hover:bg-[#F0E7DB]'
                  }`}
                >
                  {item.order}. {item.poseName}
                </button>
              );
            })}
          </div>

          {/* Active Pose Feedback Card (Touch Swipeable) */}
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="rounded-3xl bg-[#FAF7F2] border border-[#E4DACD] p-5 sm:p-6 space-y-5"
          >
            {/* Card Header: Pose Name + Status */}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-2xl bg-[#F0E7DB] text-sm font-bold text-[#51483F] inline-flex items-center justify-center tabular-nums shrink-0">
                  {activeItem.order}
                </span>
                <div>
                  <h4 className="text-lg sm:text-xl font-bold text-[#51483F]">
                    {activeItem.poseName}
                  </h4>
                  <p className="text-xs text-[#6E6256]">
                    {activeSanskritName ? `${activeSanskritName} · ` : ''}
                    수행 {activeItem.actualDurationSec}초 / 목표{' '}
                    {activeItem.targetDurationSec}초
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs font-semibold">
                {activeItem.skipped ? (
                  <span className="px-3 py-1.5 rounded-xl bg-[#F0E7DB] text-[#6E6256] inline-flex items-center gap-1">
                    <SkipForward className="w-3.5 h-3.5" />
                    건너뛴 동작
                  </span>
                ) : activeItem.mode === 'no-camera' ? (
                  <span className="px-3 py-1.5 rounded-xl bg-[#F0E7DB] text-[#6E6256]">
                    카메라 없이 진행
                  </span>
                ) : activeItem.postureAnalysis &&
                  typeof activeItem.postureAnalysis.accuracyScore === 'number' ? (
                  <span
                    className={`px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5 tabular-nums ${
                      activeItem.postureAnalysis.accuracyScore >= 75
                        ? 'bg-[#C3D3B5]/75 text-[#51483F]'
                        : 'bg-[#EBCDD2]/75 text-[#51483F]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#5B6D4F]" />
                    자세 일치도 {activeItem.postureAnalysis.accuracyScore}%
                    {activeItem.postureAnalysis.accuracyLabel
                      ? ` · ${activeItem.postureAnalysis.accuracyLabel}`
                      : ''}
                  </span>
                ) : (
                  <span className="px-3 py-1.5 rounded-xl bg-[#F0E7DB] text-[#6E6256]">
                    촬영 기록
                  </span>
                )}
              </div>
            </div>

            {/* Side-by-Side: Actual Recorded Video + Reference Pose Photo */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[#F0E7DB]/55 border border-[#E4DACD] p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-[#51483F]">
                  <span className="inline-flex items-center gap-1.5">
                    <Video className="w-3.5 h-3.5 text-[#829675]" />
                    실제 촬영 영상
                  </span>
                  <span className="text-[11px] font-normal text-[#6E6256]">
                    {activeItem.recordedAt}
                  </span>
                </div>
                {activeVideoSrc ? (
                  <video
                    key={activeVideoSrc}
                    src={activeVideoSrc}
                    controls
                    playsInline
                    className="w-full h-52 sm:h-56 rounded-xl bg-[#51483F]/10 object-contain"
                  />
                ) : (
                  <div className="w-full h-52 sm:h-56 rounded-xl bg-[#FAF7F2] border border-dashed border-[#E4DACD] flex items-center justify-center text-center p-4 text-xs text-[#6E6256]">
                    {activeItem.mode === 'no-camera'
                      ? '카메라 없이 진행한 동작이라 촬영 영상이 없어요.'
                      : activeItem.skipped
                      ? '건너뛴 동작은 촬영 영상이 저장되지 않아요.'
                      : '저장된 촬영 영상이 확인되지 않았어요.'}
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-[#F0E7DB]/55 border border-[#E4DACD] p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-[#51483F]">
                  <span>참고 자세 사진</span>
                  <span className="text-[11px] font-normal text-[#5B6D4F]">
                    {activePoseMeta?.targetArea || '권장 정렬 참고'}
                  </span>
                </div>
                <div className="w-full h-52 sm:h-56 rounded-xl overflow-hidden bg-[#FAF7F2]">
                  {activeReferenceImage ? (
                    <SafeImage
                      src={activeReferenceImage}
                      alt={`${activeItem.poseName} 참고 자세 사진`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-[#6E6256]">
                      참고 자세 사진 준비 중
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Beginner-Friendly Structured Feedback Items */}
            {activeItem.postureAnalysis ? (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {/* 잘한 부분 */}
                  <div className="rounded-2xl bg-[#C3D3B5]/22 border border-[#C3D3B5] p-4 space-y-2">
                    <div className="text-xs sm:text-sm font-bold text-[#5B6D4F] inline-flex items-center gap-1.5">
                      <ThumbsUp className="w-4 h-4" />
                      <span>잘한 부분</span>
                    </div>
                    <ul className="space-y-1.5 text-xs sm:text-sm text-[#51483F] leading-relaxed">
                      {(activeItem.postureAnalysis.goodPoints.length > 0
                        ? activeItem.postureAnalysis.goodPoints
                        : ['동작 흐름을 차분하게 이어가셨어요.']
                      ).map((pt, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[#5B6D4F] shrink-0 mt-0.5" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* 개선하면 좋은 부분 */}
                  <div className="rounded-2xl bg-[#EBCDD2]/28 border border-[#c99ca4] p-4 space-y-2">
                    <div className="text-xs sm:text-sm font-bold text-[#9c4c53] inline-flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" />
                      <span>개선하면 좋은 부분</span>
                    </div>
                    <ul className="space-y-1.5 text-xs sm:text-sm text-[#51483F] leading-relaxed">
                      {(activeItem.postureAnalysis.riskOrCorrections.length > 0
                        ? activeItem.postureAnalysis.riskOrCorrections
                        : ['무리하지 않고 현재 호흡에 맞춰 천천히 유지해 보세요.']
                      ).map((pt, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-[#9c4c53] font-bold">•</span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* 구체적인 개선 방법 */}
                <div className="rounded-2xl bg-[#F0E7DB]/65 border border-[#E4DACD] p-4 space-y-2">
                  <div className="text-xs sm:text-sm font-bold text-[#51483F] inline-flex items-center gap-1.5">
                    <Lightbulb className="w-4 h-4 text-[#829675]" />
                    <span>구체적인 개선 방법</span>
                  </div>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-[#51483F] leading-relaxed">
                    {(activeItem.postureAnalysis.improvementMethods.length > 0
                      ? activeItem.postureAnalysis.improvementMethods
                      : [activeItem.postureAnalysis.coachingAdvice].filter(Boolean)
                    ).map((method, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="font-bold text-[#5B6D4F]">
                          {idx + 1}.
                        </span>
                        <span>{method}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* 주의사항 */}
                <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACD] p-4 space-y-2">
                  <div className="text-xs sm:text-sm font-bold text-[#51483F] inline-flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-[#9c4c53]" />
                    <span>주의사항</span>
                  </div>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-[#6E6256] leading-relaxed">
                    {(activeItem.postureAnalysis.cautions.length > 0
                      ? activeItem.postureAnalysis.cautions
                      : activeCriteria?.safetyCautions ?? [
                          '관절에 날카로운 통증이나 어지러움이 느껴지면 즉시 동작을 멈추고 휴식하세요.',
                        ]
                    ).map((caution, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span>•</span>
                        <span>{caution}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* 분석 신뢰도 및 측정 한계 */}
                <div className="rounded-2xl bg-[#F0E7DB]/45 border border-[#E4DACD] p-4 space-y-1.5">
                  <div className="text-xs font-bold text-[#51483F] inline-flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-[#829675]" />
                    <span>분석 신뢰도 및 측정 한계</span>
                  </div>
                  <p className="text-xs text-[#6E6256] leading-relaxed">
                    {activeItem.postureAnalysis.confidenceAndLimitations ||
                      report.measurementLimitations ||
                      '단일 2D 카메라 각도와 의복·조명 조건에 따라 일부 관절 깊이나 회전이 다르게 보일 수 있어요.'}
                  </p>
                  <p className="text-[11px] text-[#7C7065]">
                    참고 기준:{' '}
                    {activeItem.postureAnalysis.criteriaSource ||
                      activeCriteria?.sourceLabel ||
                      '모먼트샨티 검증 요가 자세 데이터베이스'}
                  </p>
                </div>

                {/* 자세히 보기 Toggle (Joint Angles, Alignment Tilt, Hold Time, Stability) */}
                {activeItem.mode === 'camera' && !activeItem.skipped && (
                  <div className="border-t border-[#E4DACD] pt-3">
                    <button
                      type="button"
                      onClick={() => toggleDetails(activeItem.order)}
                      aria-expanded={Boolean(
                        expandedDetailsByOrder[activeItem.order]
                      )}
                      className="min-h-[42px] px-4 rounded-xl bg-[#F0E7DB] hover:bg-[#e5d9c9] text-xs font-bold text-[#51483F] inline-flex items-center gap-1.5"
                    >
                      <span>자세히 보기 (관절 각도·정렬·유지 시간·안정성)</span>
                      {expandedDetailsByOrder[activeItem.order] ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>

                    {expandedDetailsByOrder[activeItem.order] && (
                      <div className="mt-3 rounded-2xl bg-[#F0E7DB]/45 border border-[#E4DACD] p-4 space-y-3 text-xs text-[#51483F]">
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 tabular-nums">
                          <div className="rounded-xl bg-[#FAF7F2] p-2.5 border border-[#E4DACD]">
                            <span className="block text-[11px] text-[#6E6256]">
                              자세 유지 시간
                            </span>
                            <span className="font-bold">
                              {activeItem.actualDurationSec}초 / 목표{' '}
                              {activeItem.targetDurationSec}초
                            </span>
                          </div>
                          <div className="rounded-xl bg-[#FAF7F2] p-2.5 border border-[#E4DACD]">
                            <span className="block text-[11px] text-[#6E6256]">
                              움직임 안정성
                            </span>
                            <span className="font-bold">
                              {typeof activeItem.kinematics
                                ?.movementStabilityScore === 'number'
                                ? `${activeItem.kinematics.movementStabilityScore}점`
                                : '측정 불가'}
                              {typeof activeItem.kinematics?.swayVariancePct ===
                              'number'
                                ? ` (변동 ${activeItem.kinematics.swayVariancePct}%)`
                                : ''}
                            </span>
                          </div>
                          <div className="rounded-xl bg-[#FAF7F2] p-2.5 border border-[#E4DACD]">
                            <span className="block text-[11px] text-[#6E6256]">
                              상체 기울기
                            </span>
                            <span className="font-bold">
                              {typeof activeItem.kinematics?.trunkLeanDeg ===
                              'number'
                                ? `${activeItem.kinematics.trunkLeanDeg}°`
                                : '측정 불가'}
                            </span>
                          </div>
                          <div className="rounded-xl bg-[#FAF7F2] p-2.5 border border-[#E4DACD]">
                            <span className="block text-[11px] text-[#6E6256]">
                              무릎 각도 (좌/우)
                            </span>
                            <span className="font-bold">
                              {activeItem.kinematics?.leftKneeDeg ?? '-'}° /{' '}
                              {activeItem.kinematics?.rightKneeDeg ?? '-'}°
                            </span>
                          </div>
                          <div className="rounded-xl bg-[#FAF7F2] p-2.5 border border-[#E4DACD]">
                            <span className="block text-[11px] text-[#6E6256]">
                              고관절 각도 (좌/우)
                            </span>
                            <span className="font-bold">
                              {activeItem.kinematics?.leftHipDeg ?? '-'}° /{' '}
                              {activeItem.kinematics?.rightHipDeg ?? '-'}°
                            </span>
                          </div>
                          <div className="rounded-xl bg-[#FAF7F2] p-2.5 border border-[#E4DACD]">
                            <span className="block text-[11px] text-[#6E6256]">
                              어깨·골반 수평 편차
                            </span>
                            <span className="font-bold">
                              어깨 {activeItem.kinematics?.shoulderTiltPct ?? '-'}
                              % · 골반 {activeItem.kinematics?.hipTiltPct ?? '-'}
                              %
                            </span>
                          </div>
                        </div>

                        {activeCriteria && (
                          <div className="space-y-1 text-[11px] text-[#6E6256]">
                            <div className="font-semibold text-[#51483F]">
                              동작 평가 기준 ({activeCriteria.sourceLabel})
                            </div>
                            <ul className="space-y-0.5">
                              {activeCriteria.alignmentCheckpoints.map(
                                (cp, idx) => (
                                  <li key={idx}>• {cp}</li>
                                )
                              )}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl bg-[#F0E7DB]/45 border border-[#E4DACD] p-4 text-xs sm:text-sm text-[#6E6256] leading-relaxed">
                {activeItem.skipped
                  ? '건너뛴 동작이므로 별도의 자세 분석 피드백이 생성되지 않았어요.'
                  : activeItem.mode === 'no-camera'
                  ? '카메라 없이 가이드 모드로 수련한 동작이에요. 참고 자세 사진과 호흡 가이드를 떠올리며 가볍게 마무리해 주세요.'
                  : '이 동작은 카메라 인식 데이터가 충분하지 않아 세부 자세 피드백을 표시하지 않았어요.'}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Non-Medical & No-Injury-Guarantee Disclaimer */}
      <div className="rounded-2xl bg-[#F0E7DB]/60 border border-[#E4DACD] px-4 py-3 text-xs text-[#6E6256] leading-relaxed flex items-start gap-2">
        <Info className="w-4 h-4 text-[#829675] shrink-0 mt-0.5" />
        <p>
          안내: 본 AI 자세 피드백은 수련 정렬을 돕기 위한 참고 정보이며, 의학적
          진단이나 치료를 대신하지 않고 부상이 발생하지 않음을 보장하지 않습니다.
          동작 중 통증이나 어지러움이 느껴지면 즉시 중단하고 필요 시 전문가와
          상담하세요.
        </p>
      </div>

      {/* Save & Next Actions */}
      <div className="rounded-3xl bg-[#EBCDD2]/30 border border-[#E4DACD] p-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="text-sm text-[#51483F]">
          {isSaved ? (
            <span className="inline-flex items-center gap-2 font-semibold text-[#5B6D4F]">
              <CheckCircle2 className="w-4 h-4" />
              나의 기록과 출석 달력에 저장되었어요.
            </span>
          ) : (
            <span>오늘 수련한 내용을 나의 기록에 남겨둘까요?</span>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          {!isFailureOrInsufficient && !isAnalyzing && (
            <button
              type="button"
              onClick={() => onSaveToRecords(report)}
              disabled={isSaved}
              className={`min-h-[48px] px-5 rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                isSaved
                  ? 'bg-[#F0E7DB] text-[#6E6256] cursor-default'
                  : 'bg-[#C3D3B5] hover:bg-[#b6c8a6] text-[#51483F]'
              }`}
            >
              <BookmarkCheck className="w-4 h-4" />
              <span>{isSaved ? '저장 완료' : '나의 기록에 저장하기'}</span>
            </button>
          )}

          {isSaved ? (
            <button
              type="button"
              onClick={() => onNavigate('records')}
              className="min-h-[48px] px-5 rounded-2xl bg-[#FAF7F2] hover:bg-[#F0E7DB] border border-[#E4DACD] text-sm font-medium text-[#51483F] inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <NotebookPen className="w-4 h-4 text-[#829675]" />
              <span>기록 보러 가기</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onCloseToHome}
              className="min-h-[48px] px-5 rounded-2xl bg-[#FAF7F2] hover:bg-[#F0E7DB] border border-[#E4DACD] text-sm font-medium text-[#51483F] inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <span>홈으로 돌아가기 (저장 후 이동)</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
