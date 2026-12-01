import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  Pause,
  Play,
  RefreshCw,
  SkipForward,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import { SafeImage } from '../components/common/SafeImage';
import {
  POSE_SKELETON_CONNECTIONS,
  evaluatePoseLandmarks,
  speakKorean,
  stopKoreanSpeech,
  type FramingEvaluation,
} from '../services/cameraGuidance';
import {
  computePoseKinematics,
  evaluateRealtimePostureCue,
  type RealtimePostureCue,
} from '../services/poseFeedbackAnalyzer';
import type {
  PoseLandmarkFrame,
  PoseLandmarkPoint,
  RecordedPoseSessionItem,
  YogaPose,
  YogaSessionMode,
} from '../types/yoga';

type CameraPhase =
  | 'introPopup'
  | 'ready'
  | 'countdown'
  | 'recording'
  | 'paused'
  | 'completed';

interface PoseCameraScreenProps {
  poses: YogaPose[];
  initialPoseIndex?: number;
  initialMode: YogaSessionMode;
  initialVoiceEnabled: boolean;
  saveVideoEnabled?: boolean;
  onExit: () => void;
  onCompleteWorkout: (items: RecordedPoseSessionItem[]) => void;
}

function formatClock(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function captureVideoSnapshot(video: HTMLVideoElement): string | null {
  if (!video || video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) {
    return null;
  }
  try {
    const targetWidth = Math.min(480, video.videoWidth);
    const scale = targetWidth / video.videoWidth;
    const targetHeight = Math.max(1, Math.round(video.videoHeight * scale));
    const offscreen = document.createElement('canvas');
    offscreen.width = targetWidth;
    offscreen.height = targetHeight;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
    return offscreen.toDataURL('image/jpeg', 0.72);
  } catch {
    return null;
  }
}

export function PoseCameraScreen({
  poses,
  initialPoseIndex = 0,
  initialMode,
  initialVoiceEnabled,
  saveVideoEnabled = true,
  onExit,
  onCompleteWorkout,
}: PoseCameraScreenProps) {
  const safePoses = poses.length > 0 ? poses : [];
  const [currentIndex, setCurrentIndex] = useState<number>(() =>
    Math.min(Math.max(0, initialPoseIndex), Math.max(0, safePoses.length - 1))
  );
  const currentPose = safePoses[currentIndex];

  const [mode, setMode] = useState<YogaSessionMode>(initialMode);
  const [phase, setPhase] = useState<CameraPhase>('introPopup');
  const [countdownSec, setCountdownSec] = useState(5);
  const [remainingSec, setRemainingSec] = useState<number>(
    currentPose?.durationSec ?? 60
  );
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(initialVoiceEnabled);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');

  const [cameraStatus, setCameraStatus] = useState<
    'idle' | 'initializing' | 'ready' | 'error'
  >('idle');
  const [cameraError, setCameraError] = useState('');
  const [modelStatus, setModelStatus] = useState<
    'idle' | 'loading' | 'ready' | 'error'
  >('idle');

  const [framing, setFraming] = useState<FramingEvaluation>({
    hasPerson: false,
    fullBodyInFrame: false,
    avgVisibility: 0,
    statusLevel: 'missing',
    guidanceMessage: '카메라와 AI 관절점 인식을 준비하고 있어요.',
  });
  const [realtimeCue, setRealtimeCue] = useState<RealtimePostureCue>({
    level: 'adjust',
    text: '카메라 안에 전신이 들어오도록 편하게 서거나 앉아 주세요.',
  });

  const [recordedItems, setRecordedItems] = useState<RecordedPoseSessionItem[]>(
    []
  );
  const recordedItemsRef = useRef<RecordedPoseSessionItem[]>([]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const activeMimeTypeRef = useRef<string>('video/webm');

  const poseFramesRef = useRef<PoseLandmarkFrame[]>([]);
  const poseSnapshotsRef = useRef<string[]>([]);
  const recentCentersRef = useRef<Array<{ x: number; y: number }>>([]);
  const lastSampleTimeRef = useRef<number>(0);
  const lastSnapshotTimeRef = useRef<number>(0);
  const lastVoiceCueAtRef = useRef<number>(0);
  const lastSpokenCueRef = useRef<string>('');
  const poseStartedAtRef = useRef<number>(0);
  const isFinalizingRef = useRef<boolean>(false);

  const phaseRef = useRef<CameraPhase>(phase);
  phaseRef.current = phase;
  const voiceEnabledRef = useRef<boolean>(voiceEnabled);
  voiceEnabledRef.current = voiceEnabled;
  const currentPoseRef = useRef<YogaPose | undefined>(currentPose);
  currentPoseRef.current = currentPose;

  // Cleanup on unmount and browser pagehide/beforeunload
  useEffect(() => {
    const releaseCameraHardware = () => {
      stopKoreanSpeech();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== 'inactive'
      ) {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore
        }
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };

    window.addEventListener('pagehide', releaseCameraHardware);
    window.addEventListener('beforeunload', releaseCameraHardware);

    return () => {
      window.removeEventListener('pagehide', releaseCameraHardware);
      window.removeEventListener('beforeunload', releaseCameraHardware);
      releaseCameraHardware();
      if (landmarkerRef.current) {
        try {
          landmarkerRef.current.close();
          landmarkerRef.current = null;
        } catch {
          // Ignore
        }
      }
    };
  }, []);

  // Initialize camera stream & MediaPipe PoseLandmarker when mode === 'camera'
  useEffect(() => {
    if (mode !== 'camera') {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      setCameraStatus('idle');
      return;
    }

    let cancelled = false;

    async function setupCameraAndMediaPipe() {
      if (
        typeof window !== 'undefined' &&
        !window.isSecureContext &&
        window.location.hostname !== 'localhost' &&
        window.location.hostname !== '127.0.0.1'
      ) {
        setCameraStatus('error');
        setCameraError(
          '모바일 및 PC 브라우저 보안 정책상 카메라 기능은 HTTPS 보안 연결 환경에서만 작동합니다. HTTPS 주소로 접속하거나 카메라 없이 요가하기 모드로 진행해 주세요.'
        );
        return;
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraStatus('error');
        setCameraError(
          '이 브라우저에서는 카메라 API를 지원하지 않아 카메라 없이 요가하기 모드로 전환할 수 있어요.'
        );
        return;
      }

      setCameraStatus('initializing');
      setCameraError('');

      try {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: facingMode },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        } catch (constraintErr) {
          if (
            constraintErr instanceof Error &&
            (constraintErr.name === 'OverconstrainedError' ||
              constraintErr.name === 'ConstraintNotSatisfiedError')
          ) {
            stream = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false,
            });
          } else {
            throw constraintErr;
          }
        }

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraStatus('ready');
      } catch (err) {
        if (cancelled) return;
        const errName = err instanceof Error ? err.name : '';
        let msg =
          '연결된 카메라를 찾을 수 없거나 사용할 수 없어요. 카메라 없이 요가하기 모드로도 모든 동작을 따라 할 수 있어요.';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          msg =
            '카메라 접근 권한이 거부되었어요. 브라우저 주소창 또는 기기 설정에서 카메라 권한을 허용한 뒤 다시 시도하거나, 카메라 없이 요가하기 모드를 이용해 주세요.';
        } else if (
          errName === 'NotReadableError' ||
          errName === 'TrackStartError'
        ) {
          msg =
            '다른 앱이나 브라우저 탭에서 카메라를 사용 중이어서 열 수 없어요. 다른 앱을 종료한 뒤 다시 시도해 주세요.';
        } else if (errName === 'SecurityError') {
          msg =
            '보안 연결(HTTPS) 또는 브라우저 권한 설정 문제로 카메라를 열 수 없어요. 카메라 없이 요가하기 모드로 계속할 수 있습니다.';
        }
        setCameraStatus('error');
        setCameraError(msg);
        return;
      }

      // Initialize MediaPipe PoseLandmarker if not yet created
      if (!landmarkerRef.current) {
        setModelStatus('loading');
        try {
          const { FilesetResolver, PoseLandmarker } = await import(
            '@mediapipe/tasks-vision'
          );
          const vision = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm');
          let detector: PoseLandmarker;
          try {
            detector = await PoseLandmarker.createFromOptions(vision, {
              baseOptions: {
                modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
                delegate: 'GPU',
              },
              runningMode: 'VIDEO',
              numPoses: 1,
              minPoseDetectionConfidence: 0.45,
              minPosePresenceConfidence: 0.45,
              minTrackingConfidence: 0.45,
            });
          } catch {
            detector = await PoseLandmarker.createFromOptions(vision, {
              baseOptions: {
                modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
                delegate: 'CPU',
              },
              runningMode: 'VIDEO',
              numPoses: 1,
              minPoseDetectionConfidence: 0.45,
              minPosePresenceConfidence: 0.45,
              minTrackingConfidence: 0.45,
            });
          }

          if (cancelled) {
            detector.close();
            return;
          }
          landmarkerRef.current = detector;
          setModelStatus('ready');
        } catch {
          if (!cancelled) {
            setModelStatus('error');
            setCameraError(
              '실시간 관절점 추적 모델을 불러오는 중 문제가 발생했어요. 촬영이나 카메라 없이 모드로 계속 진행할 수 있습니다.'
            );
          }
        }
      } else {
        setModelStatus('ready');
      }
    }

    void setupCameraAndMediaPipe();

    return () => {
      cancelled = true;
    };
  }, [mode, facingMode]);

  // Real-time MediaPipe detection + honest canvas skeleton rendering loop
  useEffect(() => {
    if (mode !== 'camera' || cameraStatus !== 'ready') return;

    let active = true;

    const renderLoop = () => {
      if (!active) return;

      const video = videoRef.current;
      const canvas = canvasRef.current;
      const landmarker = landmarkerRef.current;

      if (video && canvas && video.readyState >= 2 && video.videoWidth > 0) {
        if (
          canvas.width !== video.videoWidth ||
          canvas.height !== video.videoHeight
        ) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          if (landmarker && video.currentTime !== lastVideoTimeRef.current) {
            lastVideoTimeRef.current = video.currentTime;
            try {
              const result = landmarker.detectForVideo(
                video,
                performance.now()
              );
              const rawLandmarks = result.landmarks?.[0] as
                | PoseLandmarkPoint[]
                | undefined;

              const evalResult = evaluatePoseLandmarks(rawLandmarks);
              setFraming(evalResult);

              // 실제 인식된 관절점이 있을 때만 캔버스에 스켈레톤 그리기 (가짜 스켈레톤 절대 미생성)
              if (rawLandmarks && rawLandmarks.length > 0 && evalResult.hasPerson) {
                const torsoPts = [
                  rawLandmarks[11],
                  rawLandmarks[12],
                  rawLandmarks[23],
                  rawLandmarks[24],
                ].filter((p) => p && (p.visibility ?? 0) >= 0.45);
                if (torsoPts.length >= 2) {
                  const cx =
                    torsoPts.reduce((sum, p) => sum + p.x, 0) / torsoPts.length;
                  const cy =
                    torsoPts.reduce((sum, p) => sum + p.y, 0) / torsoPts.length;
                  recentCentersRef.current.push({ x: cx, y: cy });
                  if (recentCentersRef.current.length > 8) {
                    recentCentersRef.current.shift();
                  }
                }

                // 연결선 그리기
                ctx.lineWidth = Math.max(3, canvas.width * 0.004);
                ctx.lineCap = 'round';
                ctx.strokeStyle =
                  evalResult.statusLevel === 'ok' ? '#C3D3B5' : '#EBCDD2';

                for (const [startIdx, endIdx] of POSE_SKELETON_CONNECTIONS) {
                  const a = rawLandmarks[startIdx];
                  const b = rawLandmarks[endIdx];
                  if (
                    a &&
                    b &&
                    (a.visibility ?? 0) >= 0.45 &&
                    (b.visibility ?? 0) >= 0.45
                  ) {
                    ctx.beginPath();
                    ctx.moveTo(a.x * canvas.width, a.y * canvas.height);
                    ctx.lineTo(b.x * canvas.width, b.y * canvas.height);
                    ctx.stroke();
                  }
                }

                // 관절점 그리기
                const dotRadius = Math.max(4.5, canvas.width * 0.006);
                for (let idx = 0; idx < rawLandmarks.length; idx++) {
                  const pt = rawLandmarks[idx];
                  if (!pt || (pt.visibility ?? 0) < 0.45) continue;
                  // 얼굴 세부 점(1~10)은 생략해 깔끔하게 코(0)와 주요 신체 관절만 표시
                  if (idx >= 1 && idx <= 10) continue;

                  const cx = pt.x * canvas.width;
                  const cy = pt.y * canvas.height;
                  ctx.beginPath();
                  ctx.arc(cx, cy, dotRadius, 0, Math.PI * 2);
                  ctx.fillStyle = '#FAF7F2';
                  ctx.fill();
                  ctx.lineWidth = 2.5;
                  ctx.strokeStyle =
                    evalResult.statusLevel === 'ok' ? '#829675' : '#c99ca4';
                  ctx.stroke();
                }

                // 녹화 중일 때 실제 관절 프레임 샘플링 (500ms 간격) 및 대표 영상 스냅샷 캡처 (최대 2장)
                const now = Date.now();
                if (
                  phaseRef.current === 'recording' &&
                  now - lastSampleTimeRef.current >= 500
                ) {
                  lastSampleTimeRef.current = now;
                  poseFramesRef.current.push({
                    timestampMs: now - poseStartedAtRef.current,
                    landmarks: rawLandmarks.map((p) => ({
                      x: Number(p.x.toFixed(4)),
                      y: Number(p.y.toFixed(4)),
                      z: Number((p.z ?? 0).toFixed(4)),
                      visibility: Number((p.visibility ?? 0).toFixed(3)),
                    })),
                    avgVisibility: Number(evalResult.avgVisibility.toFixed(3)),
                    fullBodyInFrame: evalResult.fullBodyInFrame,
                  });

                  if (
                    poseSnapshotsRef.current.length < 2 &&
                    now - poseStartedAtRef.current >= 1500 &&
                    now - lastSnapshotTimeRef.current >= 5000
                  ) {
                    const snap = captureVideoSnapshot(video);
                    if (snap) {
                      poseSnapshotsRef.current.push(snap);
                      lastSnapshotTimeRef.current = now;
                    }
                  }
                }
              } else {
                recentCentersRef.current = [];
              }

              // 실시간 자세 피드백 평가 및 음성 안내
              const cue = evaluateRealtimePostureCue(
                currentPoseRef.current?.id || '',
                rawLandmarks,
                evalResult,
                recentCentersRef.current
              );
              setRealtimeCue((prev) =>
                prev.level === cue.level && prev.text === cue.text ? prev : cue
              );

              if (voiceEnabledRef.current) {
                const now = Date.now();
                if (
                  phaseRef.current === 'ready' &&
                  evalResult.statusLevel !== 'ok' &&
                  now - lastVoiceCueAtRef.current >= 9000
                ) {
                  lastVoiceCueAtRef.current = now;
                  lastSpokenCueRef.current = evalResult.guidanceMessage;
                  speakKorean(evalResult.guidanceMessage, true);
                } else if (
                  phaseRef.current === 'recording' &&
                  now - lastVoiceCueAtRef.current >= 8500 &&
                  (cue.level !== 'good' || cue.text !== lastSpokenCueRef.current)
                ) {
                  lastVoiceCueAtRef.current = now;
                  lastSpokenCueRef.current = cue.text;
                  speakKorean(cue.text, true);
                }
              }
            } catch {
              // Ignore single-frame detection errors
            }
          }
        }
      }

      rafRef.current = requestAnimationFrame(renderLoop);
    };

    rafRef.current = requestAnimationFrame(renderLoop);

    return () => {
      active = false;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [mode, cameraStatus, modelStatus]);

  // Start MediaRecorder ONLY after 5-second countdown completes (and only if saveVideoEnabled)
  const startMediaRecorder = useCallback(() => {
    if (!saveVideoEnabled || mode !== 'camera' || !streamRef.current) return;
    if (typeof MediaRecorder === 'undefined') return;

    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore stale recorder
      }
      mediaRecorderRef.current = null;
    }

    recordedChunksRef.current = [];
    const candidateMimeTypes = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
      'video/mp4',
    ];
    const supportedType =
      typeof MediaRecorder.isTypeSupported === 'function'
        ? candidateMimeTypes.find((t) => MediaRecorder.isTypeSupported(t))
        : undefined;
    activeMimeTypeRef.current = supportedType || 'video/webm';

    try {
      const recorder = supportedType
        ? new MediaRecorder(streamRef.current, { mimeType: supportedType })
        : new MediaRecorder(streamRef.current);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(500);
    } catch {
      mediaRecorderRef.current = null;
    }
  }, [mode, saveVideoEnabled]);

  const stopMediaRecorderAndBuildUrl = useCallback(async (): Promise<{
    videoBlobUrl?: string;
    videoMimeType?: string;
    videoSizeBytes?: number;
  }> => {
    const buildFromChunks = (): {
      videoBlobUrl?: string;
      videoMimeType?: string;
      videoSizeBytes?: number;
    } => {
      const chunks = [...recordedChunksRef.current];
      recordedChunksRef.current = [];
      if (chunks.length === 0) {
        return {};
      }
      const blob = new Blob(chunks, {
        type: activeMimeTypeRef.current,
      });
      if (blob.size <= 0) {
        return {};
      }
      const url = URL.createObjectURL(blob);
      return {
        videoBlobUrl: url,
        videoMimeType: blob.type || activeMimeTypeRef.current,
        videoSizeBytes: blob.size,
      };
    };

    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      mediaRecorderRef.current = null;
      return buildFromChunks();
    }

    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        mediaRecorderRef.current = null;
        resolve(buildFromChunks());
      };

      const fallbackTimer = window.setTimeout(finish, 1800);
      recorder.addEventListener(
        'stop',
        () => {
          window.clearTimeout(fallbackTimer);
          window.setTimeout(finish, 60);
        },
        { once: true }
      );
      try {
        if (recorder.state === 'recording' || recorder.state === 'paused') {
          try {
            recorder.requestData();
          } catch {
            // Some browsers throw if requestData is called while paused
          }
        }
        recorder.stop();
      } catch {
        window.clearTimeout(fallbackTimer);
        finish();
      }
    });
  }, []);

  const finalizeCurrentPose = useCallback(
    async ({
      completed,
      skipped,
    }: {
      completed: boolean;
      skipped: boolean;
    }): Promise<RecordedPoseSessionItem[]> => {
      if (!currentPose || isFinalizingRef.current) {
        return recordedItemsRef.current;
      }
      isFinalizingRef.current = true;

      try {
        // 녹화 종료 직전까지 대표 스냅샷이 0장이면 현재 비디오 프레임을 1장 캡처
        if (
          mode === 'camera' &&
          !skipped &&
          poseSnapshotsRef.current.length === 0 &&
          videoRef.current
        ) {
          const fallbackSnap = captureVideoSnapshot(videoRef.current);
          if (fallbackSnap) {
            poseSnapshotsRef.current.push(fallbackSnap);
          }
        }

        const videoData = saveVideoEnabled
          ? await stopMediaRecorderAndBuildUrl()
          : {};
        const frames = [...poseFramesRef.current];
        const snapshots = [...poseSnapshotsRef.current];
        const wallElapsed =
          poseStartedAtRef.current > 0
            ? Math.round((Date.now() - poseStartedAtRef.current) / 1000)
            : 0;
        const timerElapsed = Math.max(0, currentPose.durationSec - remainingSec);
        const elapsedForPose = skipped
          ? 0
          : Math.min(
              currentPose.durationSec,
              Math.max(1, wallElapsed, timerElapsed)
            );
        poseStartedAtRef.current = 0;

        const avgConfidence =
          mode === 'camera' && frames.length > 0
            ? Math.round(
                (frames.reduce((sum, f) => sum + f.avgVisibility, 0) /
                  frames.length) *
                  100
              )
            : null;

        const fullBodyRatio =
          mode === 'camera' && frames.length > 0
            ? Math.round(
                (frames.filter((f) => f.fullBodyInFrame).length /
                  frames.length) *
                  100
              )
            : null;

        const kinematics =
          mode === 'camera' && !skipped ? computePoseKinematics(frames) : undefined;

        const item: RecordedPoseSessionItem = {
          order: currentIndex + 1,
          poseId: currentPose.id,
          poseName: currentPose.koreanName,
          sanskritName: currentPose.sanskritName,
          referenceImageUrl: currentPose.imageUrl,
          targetDurationSec: currentPose.durationSec,
          actualDurationSec: elapsedForPose,
          completed,
          skipped,
          mode,
          ...videoData,
          snapshotDataUrls: snapshots.length > 0 ? snapshots : undefined,
          landmarkFrames: frames,
          avgConfidence,
          fullBodyRatio,
          kinematics,
          recordedAt: new Date().toLocaleTimeString('ko-KR', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        };

        const nextItems = [...recordedItemsRef.current, item];
        recordedItemsRef.current = nextItems;
        setRecordedItems(nextItems);
        poseFramesRef.current = [];
        poseSnapshotsRef.current = [];
        return nextItems;
      } finally {
        isFinalizingRef.current = false;
      }
    },
    [
      currentIndex,
      currentPose,
      mode,
      remainingSec,
      saveVideoEnabled,
      stopMediaRecorderAndBuildUrl,
    ]
  );

  // 5-Second Start Countdown Effect
  useEffect(() => {
    if (phase !== 'countdown') return;

    if (countdownSec <= 0) {
      poseFramesRef.current = [];
      poseSnapshotsRef.current = [];
      recentCentersRef.current = [];
      lastSpokenCueRef.current = '';
      poseStartedAtRef.current = Date.now();
      lastSampleTimeRef.current = 0;
      lastSnapshotTimeRef.current = 0;
      setRemainingSec(currentPose?.durationSec ?? 60);
      setPhase('recording');
      startMediaRecorder();
      if (currentPose) {
        speakKorean(
          `${currentPose.koreanName} 시작합니다. ${currentPose.breathingGuide}`,
          voiceEnabledRef.current
        );
      }
      return;
    }

    speakKorean(String(countdownSec), voiceEnabledRef.current);
    const timer = window.setTimeout(() => {
      setCountdownSec((prev) => prev - 1);
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [phase, countdownSec, currentPose, startMediaRecorder]);

  // Pose Remaining Time Countdown Effect during 'recording'
  useEffect(() => {
    if (phase !== 'recording') return;

    if (remainingSec <= 0) {
      if (isFinalizingRef.current) return;
      let cancelled = false;
      void (async () => {
        await finalizeCurrentPose({ completed: true, skipped: false });
        if (cancelled) return;
        if (currentIndex < safePoses.length - 1) {
          const nextIdx = currentIndex + 1;
          setCurrentIndex(nextIdx);
          setRemainingSec(safePoses[nextIdx].durationSec);
          setPhase('introPopup');
          speakKorean(
            `${currentPose?.koreanName || '동작'}을 마쳤습니다. 다음 동작 안내를 확인해 주세요.`,
            voiceEnabledRef.current
          );
        } else {
          setPhase('completed');
          speakKorean(
            '오늘의 모든 요가 동작을 마쳤습니다. 수고하셨습니다.',
            voiceEnabledRef.current
          );
        }
      })();
      return () => {
        cancelled = true;
      };
    }

    // Midpoint gentle breathing voice cue
    if (
      currentPose &&
      remainingSec === Math.floor(currentPose.durationSec / 2) &&
      remainingSec >= 10
    ) {
      speakKorean(
        '절반 지났어요. 어깨의 긴장을 풀고 호흡을 고르게 이어가세요.',
        voiceEnabledRef.current
      );
    }

    const timer = window.setTimeout(() => {
      setRemainingSec((prev) => prev - 1);
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [
    phase,
    remainingSec,
    currentIndex,
    safePoses,
    currentPose,
    finalizeCurrentPose,
  ]);

  const handleCloseIntroPopup = () => {
    setRemainingSec(currentPose?.durationSec ?? 60);
    setPhase('ready');
    if (currentPose) {
      speakKorean(
        `${currentPose.koreanName} 촬영 준비 화면입니다. 자세를 맞춘 뒤 시작 버튼을 눌러주세요.`,
        voiceEnabled
      );
    }
  };

  const handleStartCountdown = () => {
    if (phase !== 'ready') return;
    setCountdownSec(5);
    setPhase('countdown');
  };

  const handlePause = () => {
    if (phase !== 'recording') return;
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state === 'recording'
    ) {
      try {
        mediaRecorderRef.current.pause();
      } catch {
        // Ignore
      }
    }
    setPhase('paused');
    stopKoreanSpeech();
  };

  const handleResume = () => {
    if (phase !== 'paused') return;
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state === 'paused'
    ) {
      try {
        mediaRecorderRef.current.resume();
      } catch {
        // Ignore
      }
    }
    setPhase('recording');
  };

  const handleNextPose = async () => {
    if (isFinalizingRef.current) return;
    stopKoreanSpeech();
    const didStartOrPause =
      phase === 'recording' ||
      phase === 'paused' ||
      recordedChunksRef.current.length > 0 ||
      poseFramesRef.current.length > 0;
    const items = await finalizeCurrentPose({
      completed: didStartOrPause,
      skipped: !didStartOrPause,
    });
    if (currentIndex < safePoses.length - 1) {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);
      setRemainingSec(safePoses[nextIdx].durationSec);
      setPhase('introPopup');
      speakKorean(
        `다음 동작 ${safePoses[nextIdx].koreanName} 안내입니다. 확인을 누른 뒤 시작 버튼으로 촬영해 주세요.`,
        voiceEnabledRef.current
      );
    } else {
      recordedItemsRef.current = items;
      setPhase('completed');
      speakKorean(
        '오늘의 모든 요가 동작을 마쳤습니다. 수고하셨습니다.',
        voiceEnabledRef.current
      );
    }
  };

  const handleSkipPose = async () => {
    if (isFinalizingRef.current) return;
    stopKoreanSpeech();
    const items = await finalizeCurrentPose({
      completed: false,
      skipped: true,
    });
    if (currentIndex < safePoses.length - 1) {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);
      setRemainingSec(safePoses[nextIdx].durationSec);
      setPhase('introPopup');
    } else {
      recordedItemsRef.current = items;
      setPhase('completed');
    }
  };

  const handleStopEarlyAndFinish = async () => {
    if (isFinalizingRef.current) return;
    stopKoreanSpeech();
    let finalItems = recordedItemsRef.current;
    if (
      phase === 'recording' ||
      phase === 'paused' ||
      recordedChunksRef.current.length > 0 ||
      poseFramesRef.current.length > 0
    ) {
      finalItems = await finalizeCurrentPose({
        completed: true,
        skipped: false,
      });
    }
    onCompleteWorkout(finalItems);
  };

  const handleFinishAllPoses = () => {
    stopKoreanSpeech();
    onCompleteWorkout(recordedItemsRef.current);
  };

  if (!currentPose) {
    return null;
  }

  const totalCount = safePoses.length;
  const completedCount = recordedItems.length;
  const progressPct =
    phase === 'completed'
      ? 100
      : Math.min(100, Math.round((currentIndex / Math.max(1, totalCount)) * 100));

  return (
    <div className="min-h-dvh bg-[#FAF7F2] text-[#51483F] flex flex-col">
      {/* Compact Header */}
      <header className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-4 pb-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            stopKoreanSpeech();
            onExit();
          }}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-2xl bg-[#F0E7DB]/80 hover:bg-[#e5d9c9] text-sm font-medium text-[#51483F]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>나가기</span>
        </button>

        <div className="text-center min-w-0">
          <div className="text-[11px] font-medium text-[#5B6D4F]">
            {mode === 'camera'
              ? '실시간 카메라 · MediaPipe 관절점 추적'
              : '카메라 없이 요가하기 모드'}
          </div>
          <div className="text-sm sm:text-base font-bold text-[#51483F] truncate">
            {currentIndex + 1} / {totalCount}. {currentPose.koreanName}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {mode === 'camera' && (
            <button
              type="button"
              onClick={() =>
                setFacingMode((prev) =>
                  prev === 'user' ? 'environment' : 'user'
                )
              }
              aria-label="카메라 전후면 전환"
              className="min-h-[44px] px-3 rounded-2xl bg-[#F0E7DB] hover:bg-[#e5d9c9] text-xs font-semibold text-[#51483F] inline-flex items-center gap-1"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#829675]" />
              <span className="hidden sm:inline">화면 전환</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const next = !voiceEnabled;
              setVoiceEnabled(next);
              if (!next) stopKoreanSpeech();
            }}
            aria-label={voiceEnabled ? '음성 안내 끄기' : '음성 안내 켜기'}
            className={`min-h-[44px] px-3 rounded-2xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              voiceEnabled
                ? 'bg-[#C3D3B5]/70 border-[#829675] text-[#51483F]'
                : 'bg-[#F0E7DB] border-[#E4DACD] text-[#6E6256]'
            }`}
          >
            {voiceEnabled ? (
              <Volume2 className="w-4 h-4 text-[#5B6D4F]" />
            ) : (
              <VolumeX className="w-4 h-4 text-[#8C7E70]" />
            )}
            <span>음성 안내</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-3 flex flex-col gap-4 pb-8">
        {/* Overall Routine Progress Bar */}
        <div className="rounded-2xl bg-[#F0E7DB]/70 border border-[#E4DACD] px-4 py-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-[#51483F] tabular-nums">
            <span>
              전체 동작 진행률 · {Math.min(currentIndex + 1, totalCount)} / {totalCount} 동작 (기록 {completedCount}개)
            </span>
            <span className="text-[#5B6D4F]">{progressPct}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#FAF7F2] overflow-hidden">
            <div
              className="h-full bg-[#829675] transition-all duration-300 rounded-full"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Camera Error / Fallback Offer */}
        {mode === 'camera' && cameraStatus === 'error' && (
          <div
            role="alert"
            className="rounded-2xl bg-[#EBCDD2]/50 border border-[#c99ca4] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 text-xs sm:text-sm text-[#51483F]">
              <AlertCircle className="w-5 h-5 text-[#9c4c53] shrink-0 mt-0.5" />
              <span>{cameraError}</span>
            </div>
            <button
              type="button"
              onClick={() => setMode('no-camera')}
              className="min-h-[42px] px-4 rounded-xl bg-[#FAF7F2] border border-[#E4DACD] text-xs font-bold text-[#51483F] whitespace-nowrap shrink-0"
            >
              카메라 없이 계속하기
            </button>
          </div>
        )}

        {/* Main Viewport: Real Camera + Real MediaPipe Canvas OR No-Camera Guided View */}
        <div className="relative rounded-3xl overflow-hidden bg-[#F0E7DB] border border-[#E4DACD] aspect-[4/3] lg:aspect-[16/9] flex items-center justify-center">
          {mode === 'camera' ? (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover ${
                  facingMode === 'user' ? 'scale-x-[-1]' : ''
                }`}
              />
              {/* MediaPipe Real Skeleton Overlay Canvas (Draws ONLY real detected landmarks) */}
              <canvas
                ref={canvasRef}
                className={`absolute inset-0 w-full h-full object-cover pointer-events-none ${
                  facingMode === 'user' ? 'scale-x-[-1]' : ''
                }`}
              />
            </>
          ) : (
            <div className="w-full h-full relative">
              {currentPose.videoUrl ? (
                <video
                  key={currentPose.videoUrl}
                  src={currentPose.videoUrl}
                  poster={currentPose.imageUrl}
                  autoPlay={phase === 'recording'}
                  loop
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <SafeImage
                  src={currentPose.imageUrl}
                  alt={currentPose.koreanName}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
          )}

          {/* Subtle Scrim for Text Legibility */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#51483F]/25 via-transparent to-[#51483F]/45 pointer-events-none" />

          {/* Top HUD: Remaining Time + Recording Badge + Framing Confidence */}
          <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
            <div className="rounded-2xl bg-[#FAF7F2]/92 backdrop-blur-sm px-4 py-2 flex items-center gap-2.5 text-xs sm:text-sm font-bold text-[#51483F] tabular-nums">
              {phase === 'recording' && mode === 'camera' && (
                <span className="inline-flex items-center gap-1.5 text-[#b5474e]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#b5474e] animate-pulse" />
                  녹화 중
                </span>
              )}
              {phase === 'paused' && (
                <span className="text-[#8C7E70]">일시정지</span>
              )}
              {phase === 'ready' && (
                <span className="text-[#5B6D4F]">촬영 준비</span>
              )}
              <span>남은 시간 {formatClock(remainingSec)}</span>
            </div>

            {mode === 'camera' && (
              <div
                className={`rounded-2xl backdrop-blur-sm px-3.5 py-2 text-xs font-semibold tabular-nums ${
                  modelStatus === 'loading' || cameraStatus === 'initializing'
                    ? 'bg-[#FAF7F2]/90 text-[#6E6256]'
                    : framing.statusLevel === 'ok'
                    ? 'bg-[#C3D3B5]/92 text-[#51483F]'
                    : 'bg-[#EBCDD2]/92 text-[#51483F]'
                }`}
              >
                {cameraStatus === 'initializing'
                  ? '카메라 연결 중...'
                  : modelStatus === 'loading'
                  ? '관절점 모델 준비 중...'
                  : framing.hasPerson
                  ? `관절점 인식 ${Math.round(framing.avgVisibility * 100)}%`
                  : '인식 대기 중'}
              </div>
            )}
          </div>

          {/* 5-Second Start Countdown Overlay */}
          {phase === 'countdown' && (
            <div className="absolute inset-0 bg-[#51483F]/45 backdrop-blur-[2px] flex flex-col items-center justify-center text-center p-6">
              <p className="text-sm sm:text-base font-semibold text-[#FAF7F2] mb-2">
                {mode === 'camera'
                  ? '잠시 후 촬영과 관절점 기록이 시작돼요'
                  : '잠시 후 요가 타이머가 시작돼요'}
              </p>
              <div className="w-24 h-24 rounded-full bg-[#FAF7F2] text-[#51483F] flex items-center justify-center text-5xl font-bold tabular-nums shadow-md">
                {countdownSec}
              </div>
              <p className="text-xs text-[#FAF7F2]/90 mt-3">
                {currentPose.koreanName} 자세로 편히 자리 잡아 주세요
              </p>
            </div>
          )}

          {/* Completed Last Pose Overlay */}
          {phase === 'completed' && (
            <div className="absolute inset-0 bg-[#FAF7F2]/92 backdrop-blur-sm flex flex-col items-center justify-center text-center p-6 space-y-4">
              <div className="w-14 h-14 rounded-full bg-[#C3D3B5] flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8 text-[#51483F]" />
              </div>
              <div className="space-y-1">
                <h2 className="font-serif-healing text-2xl font-bold text-[#51483F]">
                  오늘의 모든 요가 동작을 마쳤어요
                </h2>
                <p className="text-sm text-[#6E6256]">
                  총 {recordedItems.length}개 동작의 수련 기록이 순서대로 정리되었어요.
                </p>
              </div>
              <button
                type="button"
                onClick={handleFinishAllPoses}
                className="min-h-[54px] px-8 rounded-2xl bg-[#C3D3B5] hover:bg-[#b5c8a5] text-[#51483F] font-bold text-base inline-flex items-center gap-2 transition-colors"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>오늘 요가 끝</span>
              </button>
            </div>
          )}

          {/* Bottom Real-Time Posture Feedback / Breathing Guidance Bar */}
          {phase !== 'completed' && (
            <div className="absolute bottom-3 left-3 right-3 rounded-2xl bg-[#51483F]/84 backdrop-blur-sm text-[#FAF7F2] px-4 py-3 flex items-start gap-2.5">
              <Sparkles
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  mode === 'camera' && realtimeCue.level !== 'good'
                    ? 'text-[#EBCDD2]'
                    : 'text-[#C3D3B5]'
                }`}
              />
              <div className="text-xs sm:text-sm leading-relaxed space-y-0.5">
                {mode === 'camera' ? (
                  <>
                    <p
                      className={`font-semibold ${
                        realtimeCue.level === 'good'
                          ? 'text-[#C3D3B5]'
                          : 'text-[#EBCDD2]'
                      }`}
                    >
                      {realtimeCue.text}
                    </p>
                    {realtimeCue.level === 'good' && (
                      <p className="text-[11px] sm:text-xs text-[#FAF7F2]/85">
                        {currentPose.breathingGuide}
                      </p>
                    )}
                  </>
                ) : (
                  <p>{currentPose.breathingGuide}</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Action Controls Bar */}
        {phase !== 'completed' && (
          <div className="rounded-3xl bg-[#F0E7DB]/70 border border-[#E4DACD] p-4 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              {phase === 'ready' && (
                <button
                  type="button"
                  onClick={handleStartCountdown}
                  className="min-h-[50px] flex-1 sm:flex-initial px-7 rounded-2xl bg-[#C3D3B5] hover:bg-[#b5c8a5] text-[#51483F] font-bold text-base inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    {mode === 'camera' ? '시작 (5초 후 녹화)' : '시작 (5초 카운트다운)'}
                  </span>
                </button>
              )}

              {phase === 'recording' && (
                <button
                  type="button"
                  onClick={handlePause}
                  className="min-h-[50px] px-5 rounded-2xl bg-[#FAF7F2] hover:bg-[#e8dfd2] border border-[#E4DACD] text-[#51483F] font-semibold text-sm inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Pause className="w-4 h-4" />
                  <span>일시정지</span>
                </button>
              )}

              {phase === 'paused' && (
                <button
                  type="button"
                  onClick={handleResume}
                  className="min-h-[50px] px-6 rounded-2xl bg-[#C3D3B5] hover:bg-[#b5c8a5] text-[#51483F] font-bold text-sm inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>재개</span>
                </button>
              )}

              {(phase === 'recording' || phase === 'paused') &&
                currentIndex < totalCount - 1 && (
                  <button
                    type="button"
                    onClick={() => void handleNextPose()}
                    className="min-h-[50px] px-5 rounded-2xl bg-[#829675] hover:bg-[#718465] text-[#FAF7F2] font-bold text-sm inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <span>다음 동작 넘어가기</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}

              {(phase === 'recording' || phase === 'paused') &&
                currentIndex === totalCount - 1 && (
                  <button
                    type="button"
                    onClick={() => void handleNextPose()}
                    className="min-h-[50px] px-5 rounded-2xl bg-[#829675] hover:bg-[#718465] text-[#FAF7F2] font-bold text-sm inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>마지막 동작 완료하기</span>
                  </button>
                )}

              {(phase === 'ready' ||
                phase === 'recording' ||
                phase === 'paused') && (
                <button
                  type="button"
                  onClick={() => void handleSkipPose()}
                  className="min-h-[50px] px-4 rounded-2xl bg-[#FAF7F2] hover:bg-[#e8dfd2] border border-[#E4DACD] text-[#51483F] font-medium text-sm inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <SkipForward className="w-4 h-4 text-[#829675]" />
                  <span>동작 건너뛰기</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {mode === 'camera' && (
                <button
                  type="button"
                  onClick={() => setMode('no-camera')}
                  className="min-h-[48px] px-3.5 rounded-2xl bg-[#FAF7F2]/80 border border-[#E4DACD] text-xs font-medium text-[#6E6256] whitespace-nowrap"
                >
                  카메라 없이 전환
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleStopEarlyAndFinish()}
                className="min-h-[50px] px-5 rounded-2xl bg-[#EBCDD2]/75 hover:bg-[#e2bcc3] text-[#51483F] font-semibold text-sm inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>종료</span>
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Pre-Pose Instruction Popup (Shown before every pose; closing moves to 'ready' without starting recording) */}
      {phase === 'introPopup' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pose-intro-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#51483F]/45 backdrop-blur-xs p-0 sm:p-4"
        >
          <div className="w-full sm:max-w-lg bg-[#FAF7F2] text-[#51483F] rounded-t-3xl sm:rounded-3xl border border-[#E4DACD] max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E4DACD] flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-[#5B6D4F]">
                  {currentIndex + 1} / {totalCount}번째 동작 안내 · {currentPose.durationSec}초
                </div>
                <h2 id="pose-intro-title" className="text-lg font-bold text-[#51483F] mt-0.5">
                  {currentPose.koreanName}
                </h2>
              </div>
              <span className="text-xs text-[#7C7065]">{currentPose.sanskritName}</span>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div className="rounded-2xl overflow-hidden bg-[#F0E7DB] border border-[#E4DACD]">
                <SafeImage
                  src={currentPose.imageUrl}
                  alt={currentPose.koreanName}
                  className="w-full aspect-[4/3] object-cover"
                  fallbackTitle={currentPose.koreanName}
                />
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-bold text-[#51483F]">수행 방법</h3>
                <ol className="space-y-1.5 text-sm text-[#51483F] leading-relaxed">
                  {currentPose.steps.map((line, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-bold text-[#5B6D4F] tabular-nums">
                        {idx + 1}.
                      </span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="rounded-2xl bg-[#F0E7DB]/70 p-3.5 flex items-start gap-2.5 text-xs sm:text-sm text-[#51483F]">
                <Wind className="w-4 h-4 text-[#829675] shrink-0 mt-0.5" />
                <span>{currentPose.breathingGuide}</span>
              </div>
            </div>

            <div className="p-5 border-t border-[#E4DACD] bg-[#FAF7F2]">
              <button
                type="button"
                onClick={handleCloseIntroPopup}
                className="w-full min-h-[52px] rounded-2xl bg-[#C3D3B5] hover:bg-[#b5c8a5] text-[#51483F] font-bold text-base flex items-center justify-center gap-2 transition-colors"
              >
                <Camera className="w-4 h-4" />
                <span>확인 · 촬영 준비 화면으로 이동</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
