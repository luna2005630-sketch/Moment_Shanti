import { useEffect, useState } from 'react';
import { Camera, Pause, Play, RotateCcw, Video, Wind } from 'lucide-react';
import { SafeImage } from '../components/common/SafeImage';
import type { YogaPose } from '../types/yoga';

interface PoseDetailScreenProps {
  pose: YogaPose;
  onStartCameraCoaching: (pose: YogaPose) => void;
  onBackToRoutine: () => void;
}

export function PoseDetailScreen({
  pose,
  onStartCameraCoaching,
  onBackToRoutine,
}: PoseDetailScreenProps) {
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    setIsPlayingPreview(false);
    setElapsedSec(0);
  }, [pose.id]);

  useEffect(() => {
    if (!isPlayingPreview) return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => {
        if (prev + 1 >= pose.videoPreviewDurationSec) {
          setIsPlayingPreview(false);
          return pose.videoPreviewDurationSec;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPlayingPreview, pose.videoPreviewDurationSec]);

  const progressPct = Math.min(
    100,
    Math.round((elapsedSec / pose.videoPreviewDurationSec) * 100)
  );
  const breathPhase =
    elapsedSec % 8 < 4 ? '코로 천천히 들이마시기' : '입 또는 코로 길게 내쉬기';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Real Playable MP4 Video or Pose Photo + Breathing Timer */}
        <div className="lg:col-span-6 space-y-3">
          <div className="rounded-3xl overflow-hidden bg-[#F0E7DB] border border-[#E4DACD]">
            {pose.videoUrl ? (
              <video
                key={pose.videoUrl}
                src={pose.videoUrl}
                poster={pose.imageUrl}
                controls
                playsInline
                loop
                preload="metadata"
                className="w-full aspect-[4/3] object-cover bg-[#F0E7DB]"
              >
                브라우저가 비디오 재생을 지원하지 않습니다.
              </video>
            ) : (
              <SafeImage
                src={pose.imageUrl}
                alt={pose.koreanName}
                className="w-full aspect-[4/3] object-cover"
                fallbackTitle={pose.koreanName}
              />
            )}

            {/* Interactive Breathing Rhythm Guide */}
            <div className="p-4 bg-[#FAF7F2] border-t border-[#E4DACD] space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-[#6E6256]">
                <span className="font-medium text-[#51483F] inline-flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5 text-[#829675]" />
                  <span>호흡 타이머 연습</span>
                </span>
                <span className="tabular-nums">
                  {elapsedSec}초 / {pose.videoPreviewDurationSec}초
                </span>
              </div>

              <div className="h-2 w-full rounded-full bg-[#F0E7DB] overflow-hidden">
                <div
                  className="h-full bg-[#829675] transition-all duration-300 rounded-full"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPlayingPreview((prev) => !prev)}
                    className="min-h-[44px] px-4 rounded-2xl bg-[#C3D3B5] hover:bg-[#b6c8a6] text-xs font-semibold text-[#51483F] inline-flex items-center gap-1.5"
                  >
                    {isPlayingPreview ? (
                      <>
                        <Pause className="w-4 h-4" />
                        <span>일시정지</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 fill-current" />
                        <span>호흡 타이머 시작</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlayingPreview(false);
                      setElapsedSec(0);
                    }}
                    aria-label="타이머 초기화"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-[#F0E7DB] text-[#51483F]"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>

                <span className="text-xs font-medium text-[#5B6D4F] truncate">
                  {isPlayingPreview ? breathPhase : '재생을 눌러 호흡 리듬을 확인하세요'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Pose Explanation, Breathing, Steps, Cautions, Beginner Tip */}
        <div className="lg:col-span-6 space-y-5">
          <div className="space-y-1.5">
            <div className="text-xs text-[#6E6256] tabular-nums">
              {pose.targetArea} · {pose.durationSec}초 유지 · 난이도 {pose.difficulty}
            </div>
            <h2 className="text-2xl font-bold text-[#51483F]">
              {pose.koreanName}
            </h2>
            <p className="text-xs text-[#7C7065]">{pose.sanskritName}</p>
            <p className="text-sm text-[#51483F] leading-relaxed pt-1">
              {pose.summary}
            </p>
          </div>

          <div className="rounded-2xl bg-[#F0E7DB]/75 p-4 flex items-start gap-3">
            <Wind className="w-5 h-5 text-[#829675] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="text-xs font-semibold text-[#51483F]">
                호흡 안내
              </div>
              <p className="text-sm text-[#51483F] leading-relaxed">
                {pose.breathingGuide}
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-sm font-bold text-[#51483F]">
              천천히 따라 하는 순서
            </h3>
            <ol className="space-y-2.5">
              {pose.steps.map((stepText, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 text-sm text-[#51483F] leading-relaxed"
                >
                  <span className="w-6 h-6 rounded-full bg-[#C3D3B5]/70 text-[#51483F] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {idx + 1}
                  </span>
                  <span>{stepText}</span>
                </li>
              ))}
            </ol>
          </div>

          {pose.cautions && pose.cautions.length > 0 && (
            <div className="rounded-2xl bg-[#F0E7DB]/55 border border-[#E4DACD] p-4 space-y-1">
              <div className="text-xs font-semibold text-[#51483F]">
                주의사항
              </div>
              <ul className="text-xs sm:text-sm text-[#6E6256] space-y-1">
                {pose.cautions.map((c, idx) => (
                  <li key={idx}>• {c}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl bg-[#EBCDD2]/35 p-4 space-y-1">
            <div className="text-xs font-semibold text-[#51483F]">
              초보자를 위한 대체 동작 안내
            </div>
            <p className="text-sm text-[#51483F] leading-relaxed">
              {pose.beginnerTip}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onStartCameraCoaching(pose)}
              className="min-h-[50px] flex-1 px-5 rounded-2xl bg-[#C3D3B5] hover:bg-[#b6c8a6] text-sm font-semibold text-[#51483F] inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Camera className="w-4 h-4" />
              <span>이 동작 AI 자세 분석 시작</span>
            </button>
            <button
              type="button"
              onClick={onBackToRoutine}
              className="min-h-[50px] px-5 rounded-2xl bg-[#F0E7DB] hover:bg-[#e5d9c9] text-sm font-medium text-[#51483F] transition-colors"
            >
              맞춤 루틴 보기
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
