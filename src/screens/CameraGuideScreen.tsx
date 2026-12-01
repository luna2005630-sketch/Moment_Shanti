import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Compass,
  Maximize2,
  Ruler,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SafeImage } from '../components/common/SafeImage';
import {
  getPoseCameraSetupGuide,
  hasCameraRecordingConsent,
  saveCameraRecordingConsent,
  speakKorean,
  stopKoreanSpeech,
} from '../services/cameraGuidance';
import type { YogaPose, YogaSessionMode } from '../types/yoga';

interface CameraGuideScreenProps {
  userId: string;
  pose: YogaPose;
  totalPosesCount: number;
  voiceGuideEnabled: boolean;
  cameraEnabled?: boolean;
  saveVideoEnabled?: boolean;
  onBack: () => void;
  onProceedToCamera: (mode: YogaSessionMode) => void;
}

export function CameraGuideScreen({
  userId,
  pose,
  totalPosesCount,
  voiceGuideEnabled,
  cameraEnabled = true,
  saveVideoEnabled = true,
  onBack,
  onProceedToCamera,
}: CameraGuideScreenProps) {
  const guide = getPoseCameraSetupGuide(pose);
  const [alreadyConsented] = useState<boolean>(() =>
    hasCameraRecordingConsent(userId)
  );
  const [consentChecked, setConsentChecked] = useState<boolean>(alreadyConsented);
  const [consentError, setConsentError] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      stopKoreanSpeech();
    };
  }, []);

  const handleToggleVoiceGuide = () => {
    if (isSpeaking) {
      stopKoreanSpeech();
      setIsSpeaking(false);
      return;
    }
    setIsSpeaking(true);
    speakKorean(guide.voiceScript, true);
    window.setTimeout(() => setIsSpeaking(false), 12000);
  };

  const handleStartWithCamera = () => {
    if (!alreadyConsented && !consentChecked) {
      setConsentError(
        '카메라 촬영과 영상 임시 저장에 동의해 주셔야 실시간 자세 인식을 시작할 수 있어요.'
      );
      return;
    }
    if (!alreadyConsented && consentChecked) {
      saveCameraRecordingConsent(userId);
    }
    stopKoreanSpeech();
    onProceedToCamera('camera');
  };

  const handleStartWithoutCamera = () => {
    stopKoreanSpeech();
    onProceedToCamera('no-camera');
  };

  return (
    <div className="min-h-dvh bg-[#FAF7F2] text-[#51483F] flex flex-col">
      <header className="w-full max-w-3xl mx-auto px-5 pt-5 pb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            stopKoreanSpeech();
            onBack();
          }}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-2.5 rounded-2xl text-sm font-medium hover:bg-[#F0E7DB]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>이전</span>
        </button>
        <span className="text-sm font-semibold">카메라 설치 가이드</span>
        <button
          type="button"
          onClick={handleToggleVoiceGuide}
          className="min-h-[44px] px-3 rounded-2xl bg-[#F0E7DB] hover:bg-[#e5d9c9] text-xs font-semibold text-[#51483F] inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          {isSpeaking ? (
            <>
              <VolumeX className="w-4 h-4 text-[#829675]" />
              <span>안내 멈춤</span>
            </>
          ) : (
            <>
              <Volume2 className="w-4 h-4 text-[#829675]" />
              <span>음성 안내</span>
            </>
          )}
        </button>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-5 py-4 space-y-5 pb-10">
        {/* Pose Context Header */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#5B6D4F]">
            첫 동작 · {pose.koreanName} ({guide.framingBadge}) · 총 {totalPosesCount}개 동작
          </p>
          <h1 className="font-serif-healing text-2xl font-bold text-[#51483F] leading-snug">
            동작에 맞게 카메라 자리를 살짝 맞춰볼까요?
          </h1>
          <p className="text-sm text-[#6E6256] leading-relaxed">
            {voiceGuideEnabled
              ? '오른쪽 위 음성 안내를 누르시면 아래 설치 방법을 소리로 들려드려요.'
              : '글과 그림을 보며 편안한 위치에 스마트폰을 세워주세요.'}
          </p>
        </div>

        {/* Pose-Specific Visual Framing Illustration + Reference Photo */}
        <div className="rounded-3xl bg-[#F0E7DB]/70 border border-[#E4DACD] p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
            <div className="sm:col-span-6">
              <div className="aspect-[4/3] rounded-2xl bg-[#FAF7F2] border border-dashed border-[#829675] flex flex-col items-center justify-center p-4 text-center">
                {guide.framingType === 'standing' && (
                  <svg viewBox="0 0 220 140" className="w-full h-full max-h-36" aria-hidden="true">
                    <rect x="44" y="10" width="132" height="118" rx="12" fill="none" stroke="#829675" strokeWidth="1.5" strokeDasharray="4 4" />
                    <rect x="64" y="114" width="92" height="8" rx="4" fill="#C3D3B5" />
                    {/* Standing Person */}
                    <circle cx="110" cy="36" r="9" fill="#EBCDD2" stroke="#51483F" strokeWidth="1.6" />
                    <path d="M110 46 L110 78 M86 58 L110 52 L134 58 M96 114 L110 78 L124 114" stroke="#51483F" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                    {/* Phone Icon on left */}
                    <rect x="12" y="54" width="14" height="24" rx="3" fill="#FAF7F2" stroke="#829675" strokeWidth="1.8" />
                    <path d="M28 66 L44 66" stroke="#829675" strokeWidth="1.5" strokeDasharray="2 2" />
                    <text x="19" y="92" fontSize="9" fill="#5B6D4F" textAnchor="middle">2.0m</text>
                  </svg>
                )}

                {guide.framingType === 'seated_front' && (
                  <svg viewBox="0 0 220 140" className="w-full h-full max-h-36" aria-hidden="true">
                    <rect x="44" y="12" width="132" height="116" rx="12" fill="none" stroke="#829675" strokeWidth="1.5" strokeDasharray="4 4" />
                    <rect x="64" y="110" width="92" height="8" rx="4" fill="#C3D3B5" />
                    {/* Seated Person */}
                    <circle cx="110" cy="48" r="9" fill="#EBCDD2" stroke="#51483F" strokeWidth="1.6" />
                    <path d="M110 58 L110 92 M90 74 L110 66 L130 74 M82 108 L110 92 L138 108" stroke="#51483F" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                    <rect x="12" y="76" width="14" height="24" rx="3" fill="#FAF7F2" stroke="#829675" strokeWidth="1.8" />
                    <path d="M28 88 L44 88" stroke="#829675" strokeWidth="1.5" strokeDasharray="2 2" />
                    <text x="19" y="114" fontSize="9" fill="#5B6D4F" textAnchor="middle">1.6m</text>
                  </svg>
                )}

                {guide.framingType === 'floor_side' && (
                  <svg viewBox="0 0 220 140" className="w-full h-full max-h-36" aria-hidden="true">
                    <rect x="38" y="14" width="166" height="112" rx="12" fill="none" stroke="#829675" strokeWidth="1.5" strokeDasharray="4 4" />
                    <rect x="52" y="106" width="138" height="8" rx="4" fill="#C3D3B5" />
                    {/* Side-view Mat Pose (Cat-Cow / Plank / Floor) */}
                    <circle cx="76" cy="64" r="8" fill="#EBCDD2" stroke="#51483F" strokeWidth="1.6" />
                    <path d="M84 68 Q115 62 142 72 M86 70 L84 106 M142 72 L144 106 L162 106" stroke="#51483F" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                    {/* Horizontal Phone */}
                    <rect x="8" y="82" width="22" height="14" rx="3" fill="#FAF7F2" stroke="#829675" strokeWidth="1.8" />
                    <text x="19" y="110" fontSize="9" fill="#5B6D4F" textAnchor="middle">측면 2m</text>
                  </svg>
                )}

                <span className="text-[11px] font-medium text-[#6E6256] mt-1">
                  {guide.fullBodyRequirement}
                </span>
              </div>
            </div>

            <div className="sm:col-span-6 space-y-3">
              <div className="rounded-2xl overflow-hidden border border-[#E4DACD] bg-[#FAF7F2] flex items-center gap-3 p-2.5">
                <SafeImage
                  src={pose.imageUrl}
                  alt={pose.koreanName}
                  className="w-20 h-16 rounded-xl object-cover shrink-0"
                  fallbackTitle={pose.koreanName}
                />
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#5B6D4F]">
                    예시 자세
                  </div>
                  <div className="text-sm font-bold text-[#51483F] truncate">
                    {pose.koreanName}
                  </div>
                  <div className="text-xs text-[#6E6256]">
                    {pose.targetArea} · {pose.durationSec}초
                  </div>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-[#51483F] leading-relaxed bg-[#FAF7F2]/80 rounded-2xl p-3.5 border border-[#E4DACD]">
                창문을 등지기보다는 얼굴과 몸에 고르게 빛이 들어오는 자리에 서시면
                실시간 관절점 인식이 훨씬 안정적이에요.
              </p>
            </div>
          </div>
        </div>

        {/* 4 Setup Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACD] p-4 flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#F0E7DB] flex items-center justify-center shrink-0 text-[#829675]">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-semibold text-[#5B6D4F]">카메라 위치·높이</div>
              <div className="text-sm font-bold text-[#51483F] mt-0.5">
                {guide.cameraPosition}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACD] p-4 flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#F0E7DB] flex items-center justify-center shrink-0 text-[#829675]">
              <Ruler className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-semibold text-[#5B6D4F]">권장 촬영 거리</div>
              <div className="text-sm font-bold text-[#51483F] mt-0.5">
                {guide.cameraDistance}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACD] p-4 flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#F0E7DB] flex items-center justify-center shrink-0 text-[#829675]">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-semibold text-[#5B6D4F]">촬영 방향</div>
              <div className="text-sm font-bold text-[#51483F] mt-0.5">
                {guide.cameraDirection}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACD] p-4 flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#F0E7DB] flex items-center justify-center shrink-0 text-[#829675]">
              <Maximize2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-semibold text-[#5B6D4F]">전신 인식 여부</div>
              <div className="text-sm font-bold text-[#51483F] mt-0.5">
                머리~발끝 전신이 점선 안에 들어가야 인식돼요
              </div>
            </div>
          </div>
        </div>

        {/* First-Time-Only Camera & Video Saving Consent */}
        {!alreadyConsented ? (
          <div className="rounded-3xl bg-[#EBCDD2]/30 border border-[#c99ca4] p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#51483F]">
              <ShieldCheck className="w-4 h-4 text-[#829675]" />
              <span>처음 촬영 전 안내 및 동의 (최초 1회)</span>
            </div>
            <p className="text-xs sm:text-sm text-[#51483F] leading-relaxed">
              실시간 관절점(스켈레톤) 추적과 수련 동작별 영상 확인을 위해 카메라 접근 및
              브라우저 내 영상 임시 저장이 필요합니다. 촬영 영상은 사용자 기기 안에서만
              관리되며 외부로 무단 전송되지 않습니다.
            </p>
            <label className="flex items-start gap-3 cursor-pointer rounded-2xl bg-[#FAF7F2]/90 border border-[#E4DACD] p-3.5">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => {
                  setConsentChecked(e.target.checked);
                  if (e.target.checked) setConsentError('');
                }}
                className="w-5 h-5 mt-0.5 accent-[#829675] shrink-0"
              />
              <span className="text-xs sm:text-sm font-medium text-[#51483F] leading-relaxed">
                [필수] 카메라 사용 및 동작별 수련 영상·관절점 데이터 임시 저장에 동의합니다.
              </span>
            </label>
            {consentError && (
              <p role="alert" className="text-xs font-semibold text-[#9c4c53]">
                {consentError}
              </p>
            )}
          </div>
        ) : (
          <div className="rounded-2xl bg-[#C3D3B5]/25 border border-[#C3D3B5] px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm text-[#51483F]">
            <CheckCircle2 className="w-4 h-4 text-[#5B6D4F] shrink-0" />
            <span>
              {saveVideoEnabled
                ? '카메라 사용 및 브라우저 내 영상 저장 동의가 완료되어 바로 촬영을 시작할 수 있어요.'
                : '프로필 설정에서 영상 저장이 꺼져 있어 이번 수련은 촬영 영상을 남기지 않고 자세만 분석해요.'}
            </span>
          </div>
        )}

        {!cameraEnabled && (
          <div className="rounded-2xl bg-[#F0E7DB]/80 border border-[#E4DACD] px-4 py-3 text-xs sm:text-sm text-[#51483F]">
            프로필 설정에서 카메라 사용이 꺼져 있어요. 아래 &apos;카메라 없이 요가하기&apos;로 바로 시작하거나, 이번 수련만 카메라로 시작할 수 있습니다.
          </div>
        )}

        {/* Action Buttons: Camera Mode vs No-Camera Mode */}
        <div className="pt-1 space-y-2.5">
          <button
            type="button"
            onClick={handleStartWithCamera}
            className={`w-full min-h-[54px] px-6 rounded-2xl font-bold text-base inline-flex items-center justify-center gap-2 transition-colors ${
              cameraEnabled
                ? 'bg-[#C3D3B5] hover:bg-[#b5c8a5] text-[#51483F]'
                : 'bg-[#FAF7F2] hover:bg-[#F0E7DB] border border-[#E4DACD] text-[#51483F]'
            }`}
          >
            <Camera className="w-5 h-5" />
            <span>카메라로 요가 시작하기</span>
          </button>

          <button
            type="button"
            onClick={handleStartWithoutCamera}
            className={`w-full min-h-[50px] px-5 rounded-2xl font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors ${
              cameraEnabled
                ? 'bg-[#F0E7DB] hover:bg-[#e5d9c9] text-[#51483F]'
                : 'bg-[#C3D3B5] hover:bg-[#b5c8a5] text-[#51483F] font-bold'
            }`}
          >
            <Sparkles className="w-4 h-4 text-[#829675]" />
            <span>카메라 없이 요가하기 (음성·타이머 가이드 모드)</span>
          </button>
        </div>
      </main>
    </div>
  );
}
