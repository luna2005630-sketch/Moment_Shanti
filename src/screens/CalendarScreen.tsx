import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Heart,
  Leaf,
} from 'lucide-react';
import { MOOD_OPTIONS } from '../services/dailyLogStore';
import type { AttendanceRecord, DailyLogDocument } from '../types/yoga';
import { getKstDateString, getKstYearMonth, getMonthCalendarMeta } from '../utils/dateKst';

interface CalendarScreenProps {
  attendance: AttendanceRecord[];
  userDailyLogs: DailyLogDocument[];
  cumulativeAttendanceDays: number;
  weeklyTargetDays: number;
  onStartRoutine: () => void;
  onOpenConditionModal: () => void;
}

const WEEK_HEADERS = ['일', '월', '화', '수', '목', '금', '토'];

export function CalendarScreen({
  attendance,
  userDailyLogs,
  cumulativeAttendanceDays,
  weeklyTargetDays,
  onStartRoutine,
  onOpenConditionModal,
}: CalendarScreenProps) {
  const initialYm = getKstYearMonth();
  const todayKst = getKstDateString();

  const [viewYear, setViewYear] = useState<number>(initialYm.year);
  const [viewMonth, setViewMonth] = useState<number>(initialYm.month);
  const [selectedIso, setSelectedIso] = useState<string>(todayKst);

  const { firstDayOfWeek, daysInMonth } = useMemo(
    () => getMonthCalendarMeta(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const monthPrefix = `${viewYear}-${String(viewMonth).padStart(2, '0')}`;

  // 날짜별 출석 & 운동 완료 맵 병합
  const dayDataMap = useMemo(() => {
    const map = new Map<
      string,
      {
        attended: boolean;
        workoutCompleted: boolean;
        routineTitle: string;
        durationMinutes: number;
        moodAfter?: string;
        logDoc?: DailyLogDocument;
        dataSource: 'demo' | 'session';
      }
    >();

    for (const att of attendance) {
      map.set(att.date, {
        attended: true,
        workoutCompleted: Boolean(att.workoutCompleted),
        routineTitle: att.routineTitle,
        durationMinutes: att.durationMinutes,
        moodAfter: att.moodAfter,
        dataSource: att.dataSource,
      });
    }

    for (const log of userDailyLogs) {
      const existing = map.get(log.kstDate);
      map.set(log.kstDate, {
        attended: log.attended || Boolean(existing?.attended),
        workoutCompleted:
          log.workoutCompleted || Boolean(existing?.workoutCompleted),
        routineTitle:
          log.workoutTitle || existing?.routineTitle || '오늘의 컨디션 체크 출석',
        durationMinutes:
          log.workoutMinutes ?? existing?.durationMinutes ?? 0,
        moodAfter: existing?.moodAfter,
        logDoc: log,
        dataSource: log.dataSource,
      });
    }

    return map;
  }, [attendance, userDailyLogs]);

  const monthEntries = useMemo(() => {
    return Array.from(dayDataMap.entries()).filter(([date]) =>
      date.startsWith(monthPrefix)
    );
  }, [dayDataMap, monthPrefix]);

  const monthAttendedCount = monthEntries.filter(
    ([, val]) => val.attended
  ).length;
  const monthWorkoutCount = monthEntries.filter(
    ([, val]) => val.workoutCompleted
  ).length;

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

  const selectedEntry = dayDataMap.get(selectedIso);
  const selectedLog = selectedEntry?.logDoc;
  const selectedMoodEmoji = selectedLog
    ? MOOD_OPTIONS.find((m) => m.value === selectedLog.condition.mood)?.emoji
    : undefined;

  const leadingBlanks = Array.from({ length: firstDayOfWeek });
  const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold text-[#51483F]">출석 달력</h2>
        <p className="text-sm text-[#6E6256]">
          컨디션을 입력한 날은 연핑크 하트로, 운동까지 마친 날은 잎사귀로 구분해 기록해요.
        </p>
      </div>

      {/* Summary Metrics: 이번 달 출석 일수, 누적 출석 일수, 이번 달 운동 완료 */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-[#EBCDD2]/35 border border-[#E4DACD] p-4 space-y-1">
          <div className="text-xs text-[#6E6256]">이번 달 출석 일수</div>
          <div className="text-xl sm:text-2xl font-bold text-[#51483F] tabular-nums">
            {monthAttendedCount}일
          </div>
        </div>
        <div className="rounded-2xl bg-[#F0E7DB]/75 border border-[#E4DACD] p-4 space-y-1">
          <div className="text-xs text-[#6E6256]">누적 출석 일수</div>
          <div className="text-xl sm:text-2xl font-bold text-[#51483F] tabular-nums">
            D+{cumulativeAttendanceDays}
          </div>
        </div>
        <div className="rounded-2xl bg-[#C3D3B5]/40 border border-[#E4DACD] p-4 space-y-1">
          <div className="text-xs text-[#6E6256]">이번 달 운동 완료</div>
          <div className="text-xl sm:text-2xl font-bold text-[#51483F] tabular-nums">
            {monthWorkoutCount}일
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Monthly Calendar Grid with Prev / Next Month */}
        <div className="lg:col-span-7 rounded-3xl bg-[#FAF7F2] border border-[#E4DACD] p-5 sm:p-6 space-y-4">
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

          {/* Clean Inline Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E6256] px-1">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <Heart className="w-3.5 h-3.5 text-[#c97282] fill-[#EBCDD2]" />
                <span>출석 완료</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <Leaf className="w-3.5 h-3.5 text-[#5B6D4F]" />
                <span>운동 완료</span>
              </span>
            </div>
            <span className="tabular-nums">목표 주 {weeklyTargetDays}회</span>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-[#7C7065] pb-1">
            {WEEK_HEADERS.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {leadingBlanks.map((_, idx) => (
              <div key={`blank-${idx}`} className="min-h-[54px]" />
            ))}

            {daysArray.map((day) => {
              const iso = `${monthPrefix}-${String(day).padStart(2, '0')}`;
              const entry = dayDataMap.get(iso);
              const isSelected = selectedIso === iso;
              const isToday = iso === todayKst;
              const attended = Boolean(entry?.attended);
              const workoutDone = Boolean(entry?.workoutCompleted);

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelectedIso(iso)}
                  className={`min-h-[54px] rounded-2xl flex flex-col items-center justify-center gap-1 border transition-colors tabular-nums px-1 ${
                    isSelected
                      ? 'bg-[#C3D3B5]/75 border-[#829675] text-[#51483F] font-bold'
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
                        className="w-3.5 h-3.5 text-[#c97282] fill-[#EBCDD2]"
                        aria-label="출석 완료"
                      />
                    )}
                    {workoutDone && (
                      <Leaf
                        className="w-3 h-3 text-[#5B6D4F]"
                        aria-label="운동 완료"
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
        </div>

        {/* Selected Date Detail Card */}
        <div className="lg:col-span-5 rounded-3xl bg-[#F0E7DB]/55 border border-[#E4DACD] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#51483F] tabular-nums">
              {selectedIso} 기록
            </h3>
            {selectedEntry && (
              <span className="text-xs font-medium text-[#5B6D4F]">
                {selectedEntry.workoutCompleted ? '출석 및 운동 완료' : '컨디션 출석 완료'}
              </span>
            )}
          </div>

          {selectedEntry ? (
            <div className="space-y-4">
              {selectedLog && (
                <div className="rounded-2xl bg-[#FAF7F2] p-4 space-y-1.5 border border-[#E4DACD]">
                  <div className="text-xs font-semibold text-[#5B6D4F]">
                    오늘의 컨디션 기록
                  </div>
                  <div className="text-sm font-bold text-[#51483F]">
                    {selectedMoodEmoji} {selectedLog.condition.mood}
                  </div>
                  <div className="text-xs text-[#6E6256] tabular-nums">
                    근육통 {selectedLog.condition.muscleSoreness}단계 · 희망 시간{' '}
                    {selectedLog.condition.availableMinutes}분
                  </div>
                  {selectedLog.condition.symptoms.length > 0 && (
                    <div className="text-xs text-[#6E6256]">
                      증상: {selectedLog.condition.symptoms.join(', ')}
                    </div>
                  )}
                </div>
              )}

              <div className="rounded-2xl bg-[#FAF7F2] p-4 space-y-2 border border-[#E4DACD]">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#51483F]">
                  {selectedEntry.workoutCompleted ? (
                    <CheckCircle2 className="w-4 h-4 text-[#829675] shrink-0" />
                  ) : (
                    <Heart className="w-4 h-4 text-[#c97282] fill-[#EBCDD2] shrink-0" />
                  )}
                  <span>{selectedEntry.routineTitle}</span>
                </div>
                {selectedEntry.durationMinutes > 0 && (
                  <div className="text-xs text-[#6E6256] tabular-nums">
                    수련 시간 {selectedEntry.durationMinutes}분
                  </div>
                )}
                {selectedEntry.moodAfter && (
                  <p className="text-sm text-[#51483F] leading-relaxed">
                    “{selectedEntry.moodAfter}”
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={onStartRoutine}
                className="w-full min-h-[48px] rounded-2xl bg-[#C3D3B5] hover:bg-[#b6c8a6] text-sm font-semibold text-[#51483F] transition-colors"
              >
                오늘 루틴 보러 가기
              </button>
            </div>
          ) : (
            <div className="space-y-4 py-2">
              <p className="text-sm text-[#6E6256] leading-relaxed">
                {selectedIso === todayKst
                  ? '아직 오늘의 컨디션 출석이 기록되지 않았어요. 지금 컨디션을 입력하고 연핑크 하트를 받아보세요.'
                  : `${selectedIso}에는 아직 기록된 출석이 없어요.`}
              </p>
              {selectedIso === todayKst ? (
                <button
                  type="button"
                  onClick={onOpenConditionModal}
                  className="w-full min-h-[48px] rounded-2xl bg-[#C3D3B5] hover:bg-[#b6c8a6] text-sm font-semibold text-[#51483F] transition-colors"
                >
                  오늘의 컨디션 입력하고 출석하기
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onStartRoutine}
                  className="w-full min-h-[48px] rounded-2xl bg-[#C3D3B5] hover:bg-[#b6c8a6] text-sm font-semibold text-[#51483F] transition-colors"
                >
                  맞춤 루틴 둘러보기
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
