import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import {
  ADDITIONAL_SYMPTOM_OPTIONS,
  MOOD_OPTIONS,
  WORKOUT_DURATION_OPTIONS,
  evaluateSafetyRisk,
} from '../services/dailyLogStore';
import type {
  AdditionalSymptom,
  BodyFocusArea,
  ConditionMood,
  DailyCondition,
} from '../types/yoga';
import { getKstDisplayDate, getKstTimeLabel } from '../utils/dateKst';

interface ConditionModalProps {
  isOpen: boolean;
  isEditingExistingToday: boolean;
  todayKstDate: string;
  initialCondition: DailyCondition;
  onClose: () => void;
  onSave: (nextCondition: DailyCondition) => void;
}

const SORE_AREAS: BodyFocusArea[] = [
  '목·어깨',
  '허리·골반',
  '다리·부종',
  '전신 순환',
];

export function ConditionModal({
  isOpen,
  isEditingExistingToday,
  todayKstDate,
  initialCondition,
  onClose,
  onSave,
}: ConditionModalProps) {
  const [muscleSoreness, setMuscleSoreness] = useState<number>(
    initialCondition.muscleSoreness
  );
  const [availableMinutes, setAvailableMinutes] = useState<number>(
    initialCondition.availableMinutes
  );
  const [mood, setMood] = useState<ConditionMood>(initialCondition.mood);
  const [symptoms, setSymptoms] = useState<AdditionalSymptom[]>(
    initialCondition.symptoms
  );
  const [otherSymptomNote, setOtherSymptomNote] = useState<string>(
    initialCondition.otherSymptomNote || ''
  );
  const [soreArea, setSoreArea] = useState<BodyFocusArea>(
    initialCondition.soreArea
  );

  useEffect(() => {
    if (!isOpen) return;
    setMuscleSoreness(initialCondition.muscleSoreness);
    setAvailableMinutes(initialCondition.availableMinutes);
    setMood(initialCondition.mood);
    setSymptoms(initialCondition.symptoms);
    setOtherSymptomNote(initialCondition.otherSymptomNote || '');
    setSoreArea(initialCondition.soreArea);
  }, [isOpen, initialCondition]);

  const previewCondition: DailyCondition = useMemo(
    () => ({
      date: todayKstDate,
      muscleSoreness,
      availableMinutes,
      mood,
      symptoms,
      otherSymptomNote: otherSymptomNote.trim() || undefined,
      soreArea,
      updatedAt: getKstTimeLabel(),
      dataSource: 'session',
    }),
    [
      todayKstDate,
      muscleSoreness,
      availableMinutes,
      mood,
      symptoms,
      otherSymptomNote,
      soreArea,
    ]
  );

  const safetyPreview = useMemo(
    () => evaluateSafetyRisk(previewCondition),
    [previewCondition]
  );

  if (!isOpen) return null;

  const toggleSymptom = (item: AdditionalSymptom) => {
    setSymptoms((prev) =>
      prev.includes(item) ? prev.filter((s) => s !== item) : [...prev, item]
    );
  };

  const sorenessDescription =
    muscleSoreness === 0
      ? '통증 없음'
      : muscleSoreness <= 3
      ? '가벼운 뻐근함'
      : muscleSoreness <= 6
      ? '보통 근육통'
      : muscleSoreness === 7
      ? '다소 불편한 근육통'
      : '심한 근육통 · 휴식 권장';

  const handleSave = () => {
    onSave(previewCondition);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#51483F]/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="condition-modal-title"
    >
      <div className="w-full sm:max-w-xl bg-[#FAF7F2] text-[#51483F] rounded-t-3xl sm:rounded-3xl border border-[#E4DACD] max-h-[92dvh] flex flex-col overflow-hidden">
        {/* Drag Handle (Mobile) */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-[#D8CCB9]" />
        </div>

        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E4DACD] flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-[#5B6D4F]">
              {getKstDisplayDate()} (한국 시간 기준)
            </p>
            <h2
              id="condition-modal-title"
              className="text-lg font-bold text-[#51483F] mt-0.5"
            >
              {isEditingExistingToday
                ? '오늘의 컨디션 수정하기'
                : '오늘의 컨디션 입력'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="팝업 닫기"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl text-[#51483F] hover:bg-[#F0E7DB]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* 1. 오늘의 컨디션 (이모지 5단계) */}
          <div className="space-y-2.5">
            <span className="block text-sm font-semibold text-[#51483F]">
              1. 오늘의 컨디션은 어떤가요?
            </span>
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {MOOD_OPTIONS.map((item) => {
                const active = mood === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setMood(item.value)}
                    className={`min-h-[72px] p-2 rounded-2xl border flex flex-col items-center justify-center gap-1 text-center transition-colors ${
                      active
                        ? 'bg-[#EBCDD2]/65 border-[#c99ca4] text-[#51483F] font-semibold'
                        : 'bg-[#F0E7DB]/50 border-[#E4DACD] text-[#6E6256]'
                    }`}
                  >
                    <span className="text-2xl leading-none" aria-hidden="true">
                      {item.emoji}
                    </span>
                    <span className="text-[11px] leading-tight">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. 근육통 0~10단계 슬라이더 */}
          <div className="rounded-2xl bg-[#F0E7DB]/60 border border-[#E4DACD] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="muscle-soreness-slider"
                className="text-sm font-semibold text-[#51483F]"
              >
                2. 근육통 정도 (0~10단계)
              </label>
              <span className="text-sm font-bold text-[#5B6D4F] tabular-nums">
                {muscleSoreness}단계 · {sorenessDescription}
              </span>
            </div>

            <input
              id="muscle-soreness-slider"
              type="range"
              min={0}
              max={10}
              step={1}
              value={muscleSoreness}
              onChange={(e) => setMuscleSoreness(Number(e.target.value))}
              className="w-full h-2.5 accent-[#829675] cursor-pointer"
            />

            <div className="flex justify-between text-[11px] text-[#7C7065] tabular-nums">
              <span>0 (없음)</span>
              <span>5 (보통)</span>
              <span>10 (매우 심함)</span>
            </div>
          </div>

          {/* 3. 오늘의 운동 시간 (10~50분, 5분 단위) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#51483F]">
                3. 오늘의 운동 시간 (10~50분, 5분 단위)
              </span>
              <span className="text-sm font-bold text-[#5B6D4F] tabular-nums">
                {availableMinutes}분
              </span>
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-9 gap-1.5">
              {WORKOUT_DURATION_OPTIONS.map((mins) => {
                const active = availableMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setAvailableMinutes(mins)}
                    className={`min-h-[44px] rounded-xl border text-xs font-semibold tabular-nums transition-colors ${
                      active
                        ? 'bg-[#C3D3B5] border-[#829675] text-[#51483F]'
                        : 'bg-[#F0E7DB]/50 border-[#E4DACD] text-[#6E6256]'
                    }`}
                  >
                    {mins}분
                  </button>
                );
              })}
            </div>
          </div>

          {/* 집중 관리 부위 */}
          <div className="space-y-2">
            <span className="block text-sm font-semibold text-[#51483F]">
              4. 오늘 특히 풀고 싶은 부위
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {SORE_AREAS.map((area) => {
                const active = soreArea === area;
                return (
                  <button
                    key={area}
                    type="button"
                    onClick={() => setSoreArea(area)}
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

          {/* 5. 추가 증상 */}
          <div className="space-y-2.5">
            <span className="block text-sm font-semibold text-[#51483F]">
              5. 추가 증상 (해당되는 항목 모두 선택)
            </span>
            <div className="flex flex-wrap gap-2">
              {ADDITIONAL_SYMPTOM_OPTIONS.map((sym) => {
                const active = symptoms.includes(sym);
                return (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => toggleSymptom(sym)}
                    className={`min-h-[44px] px-3.5 rounded-2xl border text-xs sm:text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#EBCDD2]/65 border-[#c99ca4] text-[#51483F] font-semibold'
                        : 'bg-[#F0E7DB]/50 border-[#E4DACD] text-[#6E6256]'
                    }`}
                  >
                    {sym}
                  </button>
                );
              })}
            </div>

            {symptoms.includes('기타') && (
              <input
                type="text"
                value={otherSymptomNote}
                onChange={(e) => setOtherSymptomNote(e.target.value)}
                placeholder="불편한 증상을 간단히 적어주세요"
                className="w-full min-h-[46px] px-4 rounded-2xl bg-white/85 border border-[#E4DACD] text-sm text-[#51483F]"
              />
            )}
          </div>

          {/* 위험 증상 감지 시 안전 및 상담 안내 */}
          {safetyPreview.isRisky && (
            <div
              role="alert"
              className="rounded-2xl bg-[#EBCDD2]/55 border border-[#c99ca4] p-4 flex items-start gap-3"
            >
              <AlertTriangle className="w-5 h-5 text-[#9c4c53] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-sm font-bold text-[#51483F]">
                  {safetyPreview.guidanceTitle}
                </div>
                <p className="text-xs leading-relaxed text-[#51483F]">
                  {safetyPreview.guidanceBody}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="p-5 border-t border-[#E4DACD] bg-[#FAF7F2] flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-5 rounded-2xl bg-[#F0E7DB] text-sm font-medium text-[#51483F]"
          >
            나중에
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 min-h-[48px] rounded-2xl bg-[#C3D3B5] hover:bg-[#b6c8a6] text-sm font-semibold text-[#51483F] transition-colors"
          >
            {isEditingExistingToday
              ? '오늘의 컨디션 수정 저장'
              : '컨디션 저장하고 출석하기'}
          </button>
        </div>
      </div>
    </div>
  );
}
