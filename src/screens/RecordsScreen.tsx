import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarHeart,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  Info,
  Leaf,
  PlayCircle,
  Sparkles,
  Video,
} from 'lucide-react';
import { SafeImage } from '../components/common/SafeImage';
import { MOOD_OPTIONS } from '../services/dailyLogStore';
import { loadPoseVideoBlobUrl } from '../services/localVideoStore';
import type {
  AttendanceRecord,
  DailyLogDocument,
  PoseFeedbackReport,
  PracticeRecord,
  RecordedPoseSessionItem,
  ScreenId,
} from '../types/yoga';
import {
  getKstDateString,
  getKstYearMonth,
  getMonthCalendarMeta,
} from '../utils/dateKst';

interface RecordsScreenProps {
  records: PracticeRecord[];
  attendance: AttendanceRecord[];
  userDailyLogs: DailyLogDocument[];
  onNavigate: (screen: ScreenId) => void;
  onOpenSessionFeedback: (
    record: PracticeRecord,
    targetItem?: RecordedPoseSessionItem
  ) => void;
}

const WEEK_HEADERS = ['일', '월', '화', '수', '목', '금', '토'];

function formatDurationSecondsOrMinutes(
  actualSec?: number,
  fallbackMinutes?: number
): string {
  if (typeof actualSec === 'number' && actualSec > 0) {
    const mins = Math.floor(actualSec / 60);
    const secs = actualSec % 60;
    if (mins === 0) return `${secs}초`;
    if (secs === 0) return `${mins}분`;
    return `${mins}분 ${secs}초`;
  }
  const safeMin = Math.max(0, fallbackMinutes ?? 0);
  return `${safeMin}분`;
}

function formatCumulativeMinutes(totalMinutes: number, totalSeconds: number): string {
  const effectiveMinutes =
    totalSeconds > 0 ? Math.round(totalSeconds / 60) : totalMinutes;
  if (effectiveMinutes < 60) return `${effectiveMinutes}분`;
  const hours = Math.floor(effectiveMinutes / 60);
  const rem = effectiveMinutes % 60;
  return rem === 0 ? `${hours}시간` : `${hours}시간 ${rem}분`;
}

export function RecordsScreen({
  records,
  attendance,
  userDailyLogs,
  onNavigate,
  onOpenSessionFeedback,
}: RecordsScreenProps) {
  const initialYm = getKstYearMonth();
  const todayKst = getKstDateString();

  const [viewYear, setViewYear] = useState<number>(initialYm.year);
  const [viewMonth, setViewMonth] = useState<number>(initialYm.month);
  const [selectedIso, setSelectedIso] = useState<string>(todayKst);
  const [selectedSessionIdx, setSelectedSessionIdx] = useState<number>(0);
  const [activeVideoIdx, setActiveVideoIdx] = useState<number>(0);
  const [resolvedVideoUrls, setResolvedVideoUrls] = useState<
    Record<string, string>
  >({});

  const touchStartXRef = useRef<number | null>(null);
  const createdBlobUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    return () => {
      for (const url of createdBlobUrlsRef.current) {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // Ignore revoke error
        }
      }
      createdBlobUrlsRef.current = [];
    };
  }, []);

  const { firstDayOfWeek, daysInMonth } = useMemo(
    () => getMonthCalendarMeta(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const monthPrefix = `${viewYear}-${String(viewMonth).padStart(2, '0')}`;

  // 날짜별 세션 목록 맵 (같은 날짜 여러 번 운동 시 각각 구분)
  const sessionsByDate = useMemo(() => {
    const map = new Map<string, PracticeRecord[]>();
    for (const rec of records) {
      const list = map.get(rec.isoDate) ?? [];
      list.push(rec);
      map.set(rec.isoDate, list);
    }
    return map;
  }, [records]);

  // 날짜별 출석/운동 완료/컨디션 통합 맵
  const dayStatusMap = useMemo(() => {
    const map = new Map<
      string,
      {
        attended: boolean;
        workoutCompleted: boolean;
        logDoc?: DailyLogDocument;
      }
    >();

    for (const att of attendance) {
      map.set(att.date, {
        attended: true,
        workoutCompleted: Boolean(att.workoutCompleted),
      });
    }

    for (const log of userDailyLogs) {
      const prev = map.get(log.kstDate);
      map.set(log.kstDate, {
        attended: log.attended || Boolean(prev?.attended),
        workoutCompleted:
          log.workoutCompleted || Boolean(prev?.workoutCompleted),
        logDoc: log,
      });
    }

    for (const [iso, list] of sessionsByDate.entries()) {
      if (list.length > 0) {
        const prev = map.get(iso);
        map.set(iso, {
          attended: true,
          workoutCompleted: true,
          logDoc: prev?.logDoc,
        });
      }
    }

    return map;
  }, [attendance, userDailyLogs, sessionsByDate]);

  // 월간 통계 & 누적 운동 시간
  const monthAttendedDays = useMemo(() => {
    let count = 0;
    for (const [iso, st] of dayStatusMap.entries()) {
      if (iso.startsWith(monthPrefix) && st.attended) count += 1;
    }
    return count;
  }, [dayStatusMap, monthPrefix]);

  const monthWorkoutCount = useMemo(() => {
    const monthRecs = records.filter((r) => r.isoDate.startsWith(monthPrefix));
    if (monthRecs.length > 0) return monthRecs.length;
    let fallbackDays = 0;
    for (const [iso, st] of dayStatusMap.entries()) {
      if (iso.startsWith(monthPrefix) && st.workoutCompleted) fallbackDays += 1;
    }
    return fallbackDays;
  }, [records, dayStatusMap, monthPrefix]);

  const monthTotalMinutes = useMemo(() => {
    return records
      .filter((r) => r.isoDate.startsWith(monthPrefix))
      .reduce((sum, r) => sum + r.durationMinutes, 0);
  }, [records, monthPrefix]);

  const totalMinutes = useMemo(
    () => records.reduce((sum, r) => sum + r.durationMinutes, 0),
    [records]
  );
  const totalActualSec = useMemo(
    () => records.reduce((sum, r) => sum + (r.actualDurationSec ?? 0), 0),
    [records]
  );

  // 선택된 날짜 데이터
  const selectedDayStatus = dayStatusMap.get(selectedIso);
  const selectedLog = selectedDayStatus?.logDoc;
  const selectedMoodMeta = selectedLog
    ? MOOD_OPTIONS.find((m) => m.value === selectedLog.condition.mood)
    : undefined;

  const sessionsOnSelectedDate = useMemo(
    () => sessionsByDate.get(selectedIso) ?? [],
    [sessionsByDate, selectedIso]
  );

  const safeSessionIdx = Math.min(
    Math.max(0, selectedSessionIdx),
    Math.max(0, sessionsOnSelectedDate.length - 1)
  );
  const activeSession = sessionsOnSelectedDate[safeSessionIdx];

  const activeSessionItems: RecordedPoseSessionItem[] = useMemo(() => {
    if (!activeSession) return [];
    if (activeSession.recordedItems && activeSession.recordedItems.length > 0) {
      return activeSession.recordedItems;
    }
    if (
      activeSession.feedbackReport?.recordedItems &&
      activeSession.feedbackReport.recordedItems.length > 0
    ) {
      return activeSession.feedbackReport.recordedItems;
    }
    return [];
  }, [activeSession]);

  const safeVideoIdx = Math.min(
    Math.max(0, activeVideoIdx),
    Math.max(0, activeSessionItems.length - 1)
  );
  const activePoseItem = activeSessionItems[safeVideoIdx];

  // IndexedDB에 저장된 로컬 촬영 영상 복원
  useEffect(() => {
    let cancelled = false;
    const keysToLoad = activeSessionItems
      .map((item) => item.videoStorageKey)
      .filter(
        (key): key is string =>
          typeof key === 'string' &&
          key.length > 0 &&
          !(key in resolvedVideoUrls)
      );

    if (keysToLoad.length === 0) return;

    void (async () => {
      for (const key of keysToLoad) {
        const url = await loadPoseVideoBlobUrl(key);
        if (cancelled) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        if (url) {
          createdBlobUrlsRef.current.push(url);
          setResolvedVideoUrls((prev) => ({ ...prev, [key]: url }));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeSessionItems, resolvedVideoUrls]);

  const handleSelectDate = (iso: string) => {
    setSelectedIso(iso);
    setSelectedSessionIdx(0);
    setActiveVideoIdx(0);
  };

  const handleSelectSession = (idx: number) => {
    setSelectedSessionIdx(idx);
    setActiveVideoIdx(0);
  };

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleVideoTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleVideoTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null || activeSessionItems.length <= 1) {
      return;
    }
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) < 48) return;
    if (delta < 0) {
      setActiveVideoIdx((prev) =>
        Math.min(activeSessionItems.length - 1, prev + 1)
      );
    } else {
      setActiveVideoIdx((prev) => Math.max(0, prev - 1));
    }
  };

  const activeVideoSrc = activePoseItem
    ? activePoseItem.videoBlobUrl ||
      (activePoseItem.videoStorageKey
        ? resolvedVideoUrls[activePoseItem.videoStorageKey]
        : undefined)
    : undefined;

  const leadingBlanks = Array.from({ length: firstDayOfWeek });
  const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  const fallbackSessionReport: PoseFeedbackReport | undefined = activeSession
    ? activeSession.feedbackReport
    : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-serif-healing text-2xl sm:text-3xl font-bold text-[#51483F]">
            나의 기록들
          </h2>
          <p className="text-sm text-[#6E6256]">
            날짜를 눌러 그날의 컨디션과 수련 루틴, 촬영 영상, AI 자세 피드백을
            확인해 보세요.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('routine')}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-2xl bg-[#C3D3B5] hover:bg-[#b5c8a5] text-sm font-semibold text-[#51483F] self-start sm:self-auto whitespace-nowrap"
        >
          <Sparkles className="w-4 h-4 text-[#5B6D4F]" />
          <span>오늘 요가 루틴 보기</span>
        </button>
      </div>

      {/* Summary Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-[#EBCDD2]/35 border border-[#E4DACD] p-4 space-y-1">
          <div className="text-xs text-[#6E6256]">{viewMonth}월 출석 날짜</div>
          <div className="text-xl sm:text-2xl font-bold text-[#51483F] tabular-nums">
            {monthAttendedDays}일
          </div>
        </div>
        <div className="rounded-2xl bg-[#C3D3B5]/35 border border-[#E4DACD] p-4 space-y-1">
          <div className="text-xs text-[#6E6256]">월간 운동 횟수</div>
          <div className="text-xl sm:text-2xl font-bold text-[#51483F] tabular-nums">
            {monthWorkoutCount}회
          </div>
        </div>
        <div className="rounded-2xl bg-[#F0E7DB]/75 border border-[#E4DACD] p-4 space-y-1">
          <div className="text-xs text-[#6E6256]">{viewMonth}월 운동 시간</div>
          <div className="text-xl sm:text-2xl font-bold text-[#51483F] tabular-nums">
            {monthTotalMinutes}분
          </div>
        </div>
        <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACD] p-4 space-y-1">
          <div className="text-xs text-[#6E6256]">누적 운동 시간</div>
          <div className="text-xl sm:text-2xl font-bold text-[#51483F] tabular-nums">
            {formatCumulativeMinutes(totalMinutes, totalActualSec)}
          </div>
        </div>
      </div>

      {/* Main Split: Monthly Calendar (Left) + Selected Date Detail & Videos (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Monthly Calendar */}
        <section className="lg:col-span-5 rounded-3xl bg-[#FAF7F2] border border-[#E4DACD] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="이전 달"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-[#F0E7DB]/70 hover:bg-[#F0E7DB] text-[#51483F] transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <h3 className="text-base sm:text-lg font-bold text-[#51483F] tabular-nums">
              {viewYear}년 {viewMonth}월
            </h3>

            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="다음 달"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-[#F0E7DB]/70 hover:bg-[#F0E7DB] text-[#51483F] transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-[#6E6256] px-1">
            <span className="inline-flex items-center gap-1">
              <Heart className="w-3.5 h-3.5 text-[#c97282] fill-[#EBCDD2]" />
              <span>출석 완료</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Leaf className="w-3.5 h-3.5 text-[#5B6D4F]" />
              <span>운동 완료</span>
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-[#7C7065]">
            {WEEK_HEADERS.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {leadingBlanks.map((_, idx) => (
              <div key={`blank-${idx}`} className="min-h-[50px]" />
            ))}

            {daysArray.map((day) => {
              const iso = `${monthPrefix}-${String(day).padStart(2, '0')}`;
              const st = dayStatusMap.get(iso);
              const daySessions = sessionsByDate.get(iso) ?? [];
              const isSelected = selectedIso === iso;
              const isToday = iso === todayKst;
              const attended = Boolean(st?.attended);
              const workoutDone =
                Boolean(st?.workoutCompleted) || daySessions.length > 0;

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => handleSelectDate(iso)}
                  className={`min-h-[50px] rounded-2xl flex flex-col items-center justify-center gap-0.5 border transition-colors tabular-nums px-1 ${
                    isSelected
                      ? 'bg-[#C3D3B5]/80 border-[#829675] text-[#51483F] font-bold'
                      : workoutDone
                      ? 'bg-[#C3D3B5]/30 border-[#829675]/45 text-[#51483F]'
                      : attended
                      ? 'bg-[#EBCDD2]/35 border-[#d8b0b8] text-[#51483F]'
                      : isToday
                      ? 'bg-[#F0E7DB] border-[#c99ca4] text-[#51483F]'
                      : 'bg-transparent border-transparent hover:bg-[#F0E7DB]/50 text-[#6E6256]'
                  }`}
                >
                  <span className="text-xs sm:text-sm leading-none">{day}</span>
                  <span className="h-3.5 flex items-center justify-center gap-0.5">
                    {attended && (
                      <Heart
                        className="w-3 h-3 text-[#c97282] fill-[#EBCDD2]"
                        aria-label="출석 날짜"
                      />
                    )}
                    {workoutDone && (
                      <Leaf
                        className="w-3 h-3 text-[#5B6D4F]"
                        aria-label="운동 완료 날짜"
                      />
                    )}
                    {!attended && !workoutDone && isToday && (
                      <span className="text-[10px] leading-none text-[#7C7065]">
                        오늘
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Date Detail */}
        <section className="lg:col-span-7 space-y-4">
          <div className="rounded-3xl bg-[#F0E7DB]/60 border border-[#E4DACD] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarHeart className="w-5 h-5 text-[#829675]" />
                <h3 className="text-base sm:text-lg font-bold text-[#51483F] tabular-nums">
                  {selectedIso} 수련 상세
                </h3>
              </div>

              {selectedDayStatus?.attended && (
                <span className="text-xs font-semibold text-[#5B6D4F]">
                  {sessionsOnSelectedDate.length > 0 ||
                  selectedDayStatus.workoutCompleted
                    ? `출석 및 운동 완료 (${Math.max(1, sessionsOnSelectedDate.length)}회)`
                    : '출석 완료 (운동 미실시)'}
                </span>
              )}
            </div>

            {/* 해당 날짜의 컨디션 */}
            {selectedLog ? (
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACD] p-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#5B6D4F] font-semibold">
                  <span>이날의 컨디션</span>
                  <span className="text-[#7C7065] font-normal tabular-nums">
                    {selectedLog.attendedAt} 입력
                  </span>
                </div>
                <div className="text-sm sm:text-base font-bold text-[#51483F]">
                  {selectedMoodMeta?.emoji} {selectedLog.condition.mood}
                </div>
                <div className="text-xs sm:text-sm text-[#6E6256] tabular-nums">
                  근육통 {selectedLog.condition.muscleSoreness}단계 · 목표 운동
                  시간 {selectedLog.condition.availableMinutes}분
                  {selectedLog.condition.symptoms.length > 0
                    ? ` · 증상: ${selectedLog.condition.symptoms.join(', ')}`
                    : ''}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#FAF7F2]/80 border border-[#E4DACD] p-4 text-xs sm:text-sm text-[#6E6256]">
                {selectedIso}에는 입력된 컨디션 출석 기록이 없어요.
              </div>
            )}

            {/* 출석은 했지만 운동하지 않은 날 안내 vs 운동 세션 */}
            {sessionsOnSelectedDate.length === 0 ? (
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACD] p-5 space-y-3">
                <p className="text-sm text-[#51483F] leading-relaxed">
                  {selectedDayStatus?.attended
                    ? '이 날은 컨디션 출석은 완료했지만, 아직 완료된 운동 기록이 없어요.'
                    : `${selectedIso}에는 완료된 운동 기록이 없어요.`}
                </p>
                {selectedIso === todayKst && (
                  <button
                    type="button"
                    onClick={() => onNavigate('routine')}
                    className="min-h-[44px] px-4 rounded-2xl bg-[#C3D3B5] hover:bg-[#b5c8a5] text-xs sm:text-sm font-semibold text-[#51483F]"
                  >
                    오늘의 맞춤 요가 시작하기
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {/* 같은 날짜 여러 세션 구분 탭 */}
                {sessionsOnSelectedDate.length > 1 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-[#6E6256]">
                      이날 완료한 운동 세션 ({sessionsOnSelectedDate.length}개)
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {sessionsOnSelectedDate.map((sess, idx) => {
                        const selected = idx === safeSessionIdx;
                        return (
                          <button
                            key={sess.id}
                            type="button"
                            onClick={() => handleSelectSession(idx)}
                            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold transition-colors tabular-nums ${
                              selected
                                ? 'bg-[#829675] text-[#FAF7F2]'
                                : 'bg-[#FAF7F2] border border-[#E4DACD] text-[#51483F] hover:bg-[#F0E7DB]'
                            }`}
                          >
                            세션 {idx + 1}
                            {sess.completedTimeLabel
                              ? ` · ${sess.completedTimeLabel}`
                              : ''}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {activeSession && (
                  <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACD] p-4 sm:p-5 space-y-4">
                    {/* Session Header */}
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="text-xs font-semibold text-[#5B6D4F] tabular-nums">
                          {sessionsOnSelectedDate.length > 1
                            ? `세션 ${safeSessionIdx + 1} · `
                            : ''}
                          {activeSession.completedTimeLabel ||
                            activeSession.dateLabel}{' '}
                          · {activeSession.type}
                        </div>
                        <h4 className="text-base sm:text-lg font-bold text-[#51483F]">
                          {activeSession.routineTitle}
                        </h4>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#6E6256] tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-[#829675]" />
                            실제 운동 시간{' '}
                            {formatDurationSecondsOrMinutes(
                              activeSession.actualDurationSec,
                              activeSession.durationMinutes
                            )}
                          </span>
                          {activeSession.sessionId && (
                            <span>· 세션 ID {activeSession.sessionId.slice(-6)}</span>
                          )}
                        </div>
                      </div>

                      {typeof activeSession.score === 'number' && (
                        <div className="px-3 py-1.5 rounded-xl bg-[#C3D3B5]/45 text-xs font-bold text-[#51483F] tabular-nums">
                          자세 일치도 {activeSession.score}%
                        </div>
                      )}
                    </div>

                    <p className="text-xs sm:text-sm text-[#51483F] leading-relaxed bg-[#F0E7DB]/45 rounded-xl p-3">
                      {activeSession.summaryNote}
                    </p>

                    {/* Recorded Videos Horizontal Carousel + AI 피드백 확인하기 below each video */}
                    {activeSessionItems.length > 0 ? (
                      <div className="space-y-3 pt-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#51483F]">
                            동작별 촬영 영상 ({safeVideoIdx + 1} /{' '}
                            {activeSessionItems.length})
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setActiveVideoIdx((prev) => Math.max(0, prev - 1))
                              }
                              disabled={safeVideoIdx === 0}
                              aria-label="이전 영상"
                              className="min-h-[38px] min-w-[38px] rounded-xl bg-[#F0E7DB] hover:bg-[#e5d9c9] disabled:opacity-40 flex items-center justify-center text-[#51483F]"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setActiveVideoIdx((prev) =>
                                  Math.min(
                                    activeSessionItems.length - 1,
                                    prev + 1
                                  )
                                )
                              }
                              disabled={
                                safeVideoIdx >= activeSessionItems.length - 1
                              }
                              aria-label="다음 영상"
                              className="min-h-[38px] min-w-[38px] rounded-xl bg-[#F0E7DB] hover:bg-[#e5d9c9] disabled:opacity-40 flex items-center justify-center text-[#51483F]"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Pose Step Selector */}
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                          {activeSessionItems.map((poseItem, idx) => (
                            <button
                              key={`${poseItem.order}-${poseItem.poseId}-${idx}`}
                              type="button"
                              onClick={() => setActiveVideoIdx(idx)}
                              className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                                idx === safeVideoIdx
                                  ? 'bg-[#829675] text-[#FAF7F2]'
                                  : 'bg-[#F0E7DB]/80 text-[#6E6256] hover:bg-[#F0E7DB]'
                              }`}
                            >
                              {poseItem.order}. {poseItem.poseName}
                            </button>
                          ))}
                        </div>

                        {activePoseItem && (
                          <div
                            onTouchStart={handleVideoTouchStart}
                            onTouchEnd={handleVideoTouchEnd}
                            className="rounded-2xl bg-[#F0E7DB]/55 border border-[#E4DACD] p-3.5 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <div className="text-sm font-bold text-[#51483F]">
                                  {activePoseItem.order}. {activePoseItem.poseName}
                                </div>
                                <div className="text-[11px] text-[#6E6256] tabular-nums">
                                  수행 {activePoseItem.actualDurationSec}초 / 목표{' '}
                                  {activePoseItem.targetDurationSec}초 · 동작 ID{' '}
                                  {activePoseItem.poseId}
                                </div>
                              </div>

                              {activePoseItem.postureAnalysis &&
                                typeof activePoseItem.postureAnalysis
                                  .accuracyScore === 'number' && (
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#5B6D4F] tabular-nums">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    일치도{' '}
                                    {activePoseItem.postureAnalysis.accuracyScore}%
                                  </span>
                                )}
                            </div>

                            {activeVideoSrc ? (
                              <video
                                key={activeVideoSrc}
                                src={activeVideoSrc}
                                controls
                                playsInline
                                className="w-full h-56 sm:h-64 rounded-xl bg-[#51483F]/10 object-contain"
                              />
                            ) : (
                              <div className="rounded-xl bg-[#FAF7F2] border border-dashed border-[#E4DACD] p-4 flex items-center gap-3">
                                {activePoseItem.referenceImageUrl && (
                                  <SafeImage
                                    src={activePoseItem.referenceImageUrl}
                                    alt={activePoseItem.poseName}
                                    className="w-16 h-16 rounded-lg object-cover shrink-0"
                                    fallbackTitle={activePoseItem.poseName}
                                  />
                                )}
                                <div className="text-xs text-[#6E6256] leading-relaxed">
                                  {activePoseItem.skipped
                                    ? '건너뛴 동작이라 촬영 영상이 저장되지 않았어요.'
                                    : activePoseItem.mode === 'no-camera'
                                    ? '카메라 없이 가이드 모드로 수련한 동작이에요.'
                                    : '저장된 촬영 영상이 삭제되었거나 영상 저장 꺼짐 상태로 수련했어요.'}
                                </div>
                              </div>
                            )}

                            {/* Each Video Has Its Own AI 피드백 확인하기 Button Linked by Session & Pose ID */}
                            <button
                              type="button"
                              onClick={() =>
                                onOpenSessionFeedback(
                                  activeSession,
                                  activePoseItem
                                )
                              }
                              className="w-full min-h-[46px] px-4 rounded-xl bg-[#C3D3B5] hover:bg-[#b5c8a5] text-xs sm:text-sm font-bold text-[#51483F] inline-flex items-center justify-center gap-2 transition-colors"
                            >
                              <PlayCircle className="w-4 h-4" />
                              <span>
                                {activePoseItem.poseName} AI 피드백 확인하기
                              </span>
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      fallbackSessionReport && (
                        <button
                          type="button"
                          onClick={() => onOpenSessionFeedback(activeSession)}
                          className="w-full min-h-[46px] px-4 rounded-xl bg-[#C3D3B5] hover:bg-[#b5c8a5] text-xs sm:text-sm font-bold text-[#51483F] inline-flex items-center justify-center gap-2"
                        >
                          <Video className="w-4 h-4" />
                          <span>이 세션의 AI 피드백 확인하기</span>
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Firebase Record Sync & Local Video Storage Notice */}
      <div className="rounded-2xl bg-[#F0E7DB]/60 border border-[#E4DACD] px-4 py-3 text-xs text-[#6E6256] leading-relaxed flex items-start gap-2">
        <Info className="w-4 h-4 text-[#829675] shrink-0 mt-0.5" />
        <p>
          안내: 회원가입 계정으로 이용 시 출석·컨디션·운동 요약 및 AI 자세
          피드백은 Firebase Firestore에 저장되며, 용량이 큰 촬영 영상 파일은
          개인정보 보호를 위해 이 기기의 브라우저(IndexedDB)에만 안전하게
          보관됩니다.
        </p>
      </div>
    </div>
  );
}
