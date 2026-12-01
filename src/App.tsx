import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { AttendanceCelebration } from './components/common/AttendanceCelebration';
import { AppShell } from './components/layout/AppShell';
import {
  DEMO_ATTENDANCE_RECORDS,
  DEMO_FEEDBACK_REPORT,
  DEMO_INITIAL_CONDITION,
  DEMO_USER,
  INITIAL_REGISTERED_ACCOUNTS,
  YOGA_POSES,
  YOGA_ROUTINES,
} from './data/demoData';
import { VERIFIED_YOGA_POSES } from './data/yogaPoseDb';
import { CalendarScreen } from './screens/CalendarScreen';
import { CameraGuideScreen } from './screens/CameraGuideScreen';
import { ConditionModal } from './screens/ConditionModal';
import { FeedbackScreen } from './screens/FeedbackScreen';
import { HomeScreen } from './screens/HomeScreen';
import { LoginScreen } from './screens/LoginScreen';
import { PoseCameraScreen } from './screens/PoseCameraScreen';
import { PoseDetailScreen } from './screens/PoseDetailScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { RecordsScreen } from './screens/RecordsScreen';
import { RoutineScreen } from './screens/RoutineScreen';
import { SignupScreen } from './screens/SignupScreen';
import { SplashScreen } from './screens/SplashScreen';
import { buildHomeRoutinePresentation } from './services/conditionHomeBuilder';
import {
  buildDailyLogDocId,
  getUserDailyLogs,
  loadAllDailyLogs,
  saveAllDailyLogs,
} from './services/dailyLogStore';
import { onAuthStateChanged } from 'firebase/auth';
import {
  auth,
  deleteAccountFromFirebase,
  deletePracticeRecordsFromFirestore,
  fetchUserProfileFromFirestore,
  loadUserDailyLogsFromFirestore,
  loadUserPracticeRecordsFromFirestore,
  loginWithFirebaseEmail,
  registerUserWithFirebaseAuth,
  sendFirebasePasswordReset,
  signOutFirebase,
  syncDailyLogToFirestore,
  syncPracticeRecordToFirestore,
  syncUserProfileToFirestore,
  translateFirebaseAuthError,
} from './services/firebaseClient';
import {
  buildPoseVideoKey,
  deleteUserPoseVideos,
  savePoseVideoBlob,
} from './services/localVideoStore';
import type {
  AiRoutineRecommendation,
  AttendanceRecord,
  DailyCondition,
  DailyLogDocument,
  PoseFeedbackReport,
  PosePostureAnalysis,
  PostureMetric,
  PracticeRecord,
  RecordedPoseSessionItem,
  RegisteredAccount,
  ScreenId,
  UserProfile,
  VerifiedYogaPose,
  YogaPose,
  YogaRoutine,
  YogaSessionMode,
} from './types/yoga';
import { getKstDateString, getKstTimeLabel } from './utils/dateKst';

const STORAGE_ACCOUNTS_KEY = 'moment_shanti_accounts_v1';
const STORAGE_SESSION_KEY = 'moment_shanti_session_id_v1';

const SCREEN_TITLES: Record<ScreenId, string> = {
  splash: '모먼트샨티',
  signup: '회원가입',
  login: '로그인',
  home: '홈',
  calendar: '출석 달력',
  routine: 'AI 맞춤형 요가 루틴',
  poseDetail: '요가 동작 소개',
  cameraGuide: '카메라 설치 가이드',
  poseCamera: '자세 촬영',
  feedback: 'AI 자세 피드백',
  records: '나의 기록들',
  profile: '프로필 및 설정',
};

function loadInitialAccounts(): RegisteredAccount[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_ACCOUNTS_KEY);
    if (raw === null) return INITIAL_REGISTERED_ACCOUNTS;
    const parsed = JSON.parse(raw) as RegisteredAccount[];
    if (!Array.isArray(parsed)) {
      return INITIAL_REGISTERED_ACCOUNTS;
    }
    return parsed;
  } catch {
    return INITIAL_REGISTERED_ACCOUNTS;
  }
}

function toLegacyYogaPose(vp: VerifiedYogaPose): YogaPose {
  return {
    id: vp.id,
    koreanName: vp.koreanName,
    sanskritName: vp.sanskritName,
    durationSec: vp.defaultDurationSec,
    difficulty: vp.difficulty,
    targetArea: vp.targetArea,
    imageUrl: vp.imageUrl,
    videoUrl: vp.videoUrl,
    summary: vp.summary,
    breathingGuide: vp.breathingGuide,
    steps: vp.steps,
    cautions: vp.cautions,
    beginnerTip: vp.easierAlternativeGuide,
    videoPreviewDurationSec: Math.min(60, vp.defaultDurationSec),
  };
}

export default function App() {
  const [accounts, setAccounts] = useState<RegisteredAccount[]>(loadInitialAccounts);

  const initialSessionAccount = useMemo(() => {
    try {
      const savedId = window.localStorage.getItem(STORAGE_SESSION_KEY);
      if (!savedId) return null;
      return (
        accounts.find(
          (acc) => acc.loginId.toLowerCase() === savedId.toLowerCase()
        ) ?? null
      );
    } catch {
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [screen, setScreen] = useState<ScreenId>(
    initialSessionAccount ? 'home' : 'splash'
  );
  const [history, setHistory] = useState<ScreenId[]>([]);

  const [user, setUser] = useState<UserProfile>(
    initialSessionAccount ? initialSessionAccount.profile : DEMO_USER
  );

  // 대한민국 표준시(Asia/Seoul) 기준 오늘 날짜 및 일별 로그 저장소
  const todayKstDate = getKstDateString();
  const [dailyLogs, setDailyLogs] = useState<Record<string, DailyLogDocument>>(
    loadAllDailyLogs
  );
  const [isConditionModalOpen, setIsConditionModalOpen] = useState(false);
  const [autoPromptedKey, setAutoPromptedKey] = useState<string | null>(null);

  // D+N & 하트 비행 애니메이션 상태
  const mobileCalendarIconRef = useRef<HTMLButtonElement | null>(null);
  const desktopCalendarIconRef = useRef<HTMLButtonElement | null>(null);
  const [celebrationState, setCelebrationState] = useState<{
    visible: boolean;
    cumulativeDays: number;
    targetRect: DOMRect | null;
  }>({
    visible: false,
    cumulativeDays: 1,
    targetRect: null,
  });
  const [calendarPulse, setCalendarPulse] = useState(false);

  // Gemini AI 맞춤형 요가 루틴 상태 (서버사이드 /api/routine/recommend 연동)
  const [aiRoutine, setAiRoutine] = useState<AiRoutineRecommendation | null>(null);
  const [isRoutineLoading, setIsRoutineLoading] = useState(false);
  const [routineError, setRoutineError] = useState('');
  const [excludedPoseIds, setExcludedPoseIds] = useState<string[]>([]);
  const [preferEasier, setPreferEasier] = useState(false);
  const lastRecommendedPoseIdsRef = useRef<string[]>([]);

  const [selectedRoutineId, setSelectedRoutineId] = useState<string>(
    YOGA_ROUTINES[0].id
  );
  const [selectedPose, setSelectedPose] = useState<YogaPose>(() =>
    toLegacyYogaPose(VERIFIED_YOGA_POSES[0])
  );
  const [cameraSessionMode, setCameraSessionMode] =
    useState<YogaSessionMode>('camera');
  const [cameraRoutinePoses, setCameraRoutinePoses] = useState<YogaPose[]>(() =>
    VERIFIED_YOGA_POSES.slice(0, 4).map(toLegacyYogaPose)
  );
  const [cameraInitialIndex, setCameraInitialIndex] = useState<number>(0);
  const lastSessionItemsRef = useRef<RecordedPoseSessionItem[]>([]);

  const [records, setRecords] = useState<PracticeRecord[]>(() => {
    try {
      const uid = initialSessionAccount?.profile.id || DEMO_USER.id;
      const raw = window.localStorage.getItem(`moment_shanti_records_${uid}_v1`);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as PracticeRecord[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [latestFeedback, setLatestFeedback] = useState<PoseFeedbackReport>(
    DEMO_FEEDBACK_REPORT
  );
  const [feedbackCardIndex, setFeedbackCardIndex] = useState<number>(0);
  const [savedReportIds, setSavedReportIds] = useState<string[]>([]);
  const [syncErrorMessage, setSyncErrorMessage] = useState<string | null>(null);
  const isSigningUpRef = useRef<boolean>(false);
  const isRoutineRequestInFlightRef = useRef<boolean>(false);
  const isPoseAnalysisInFlightRef = useRef<boolean>(false);
  const screenRef = useRef<ScreenId>(screen);
  screenRef.current = screen;

  const getFirebaseAuthHeaders = useCallback(async (): Promise<
    Record<string, string>
  > => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error(
        'AI 맞춤형 루틴 및 자세 분석 기능은 Firebase 회원 로그인 후 이용할 수 있습니다. 회원가입 또는 이메일 로그인을 진행해 주세요.'
      );
    }
    const idToken = await currentUser.getIdToken();
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    };
  }, []);

  const userDailyLogs = useMemo(
    () => getUserDailyLogs(dailyLogs, user.id),
    [dailyLogs, user.id]
  );

  const todayDocId = buildDailyLogDocId(user.id, todayKstDate);
  const todayLog = dailyLogs[todayDocId];
  const hasCheckedInToday = Boolean(todayLog?.attended);

  const activeCondition: DailyCondition = useMemo(() => {
    if (todayLog?.condition) return todayLog.condition;
    return {
      ...DEMO_INITIAL_CONDITION,
      date: todayKstDate,
    };
  }, [todayLog, todayKstDate]);

  const attendanceRecords: AttendanceRecord[] = useMemo(() => {
    const baseDemo =
      user.dataSource === 'demo' ? DEMO_ATTENDANCE_RECORDS : [];
    const mergedMap = new Map<string, AttendanceRecord>();

    for (const item of baseDemo) {
      mergedMap.set(item.date, item);
    }

    for (const log of userDailyLogs) {
      if (!log.attended) continue;
      mergedMap.set(log.kstDate, {
        date: log.kstDate,
        routineTitle: log.workoutTitle || '오늘의 컨디션 체크 출석',
        durationMinutes: log.workoutMinutes ?? 0,
        moodAfter: `오늘의 컨디션: ${log.condition.mood}`,
        workoutCompleted: log.workoutCompleted,
        dataSource: log.dataSource,
      });
    }

    return Array.from(mergedMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    );
  }, [user.dataSource, userDailyLogs]);

  const cumulativeAttendanceDays = attendanceRecords.length;

  const homePresentation = useMemo(
    () =>
      buildHomeRoutinePresentation(
        user,
        activeCondition,
        hasCheckedInToday,
        aiRoutine
      ),
    [user, activeCondition, hasCheckedInToday, aiRoutine]
  );

  const homePreviewPoses: YogaPose[] = useMemo(
    () => homePresentation.previewPoses.map(toLegacyYogaPose),
    [homePresentation]
  );

  const cameraSelectablePoses: YogaPose[] = useMemo(() => {
    if (aiRoutine && aiRoutine.steps.length > 0 && !aiRoutine.safetyPaused) {
      return aiRoutine.steps.map((s) => ({
        ...toLegacyYogaPose(s.pose),
        durationSec: s.durationSec,
      }));
    }
    return YOGA_POSES;
  }, [aiRoutine]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [screen]);

  // 글자 크기 설정 반영 (보통 / 크게 / 아주 크게)
  useEffect(() => {
    const pref = user.fontSizePreference ?? 'normal';
    const px = pref === 'xlarge' ? '18.5px' : pref === 'large' ? '17px' : '16px';
    document.documentElement.style.fontSize = px;
  }, [user.fontSizePreference]);

  // 사용자 전환 시 해당 사용자의 로컬 수련 기록 로드
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(
        `moment_shanti_records_${user.id}_v1`
      );
      if (!raw) {
        setRecords([]);
        return;
      }
      const parsed = JSON.parse(raw) as PracticeRecord[];
      setRecords(Array.isArray(parsed) ? parsed : []);
    } catch {
      setRecords([]);
    }
  }, [user.id]);

  // Firebase Auth 상태 구독 및 Firestore 사용자 데이터 동기화
  const hydrateUserFromFirestore = useCallback(
    async (uid: string, fallbackEmail?: string | null, fallbackName?: string | null) => {
      try {
        const [remoteProfile, remoteLogs, remoteRecords] = await Promise.all([
          fetchUserProfileFromFirestore(uid),
          loadUserDailyLogsFromFirestore(uid),
          loadUserPracticeRecordsFromFirestore(uid),
        ]);

        const resolvedProfile: UserProfile | null = remoteProfile
          ? remoteProfile
          : fallbackEmail
          ? {
              ...DEMO_USER,
              id: uid,
              loginId: fallbackEmail.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '_') || `user_${uid.slice(0, 6)}`,
              name: fallbackName || fallbackEmail.split('@')[0] || '회원',
              email: fallbackEmail,
              dataSource: 'session',
            }
          : null;

        if (remoteLogs.length > 0) {
          setDailyLogs((prev) => {
            const merged = { ...prev };
            for (const log of remoteLogs) {
              merged[buildDailyLogDocId(uid, log.kstDate)] = log;
            }
            saveAllDailyLogs(merged);
            return merged;
          });
        }

        if (remoteProfile !== null) {
          try {
            window.localStorage.setItem(
              `moment_shanti_records_${uid}_v1`,
              JSON.stringify(remoteRecords)
            );
          } catch {
            // Ignore storage quota errors
          }
          setRecords(remoteRecords);
        } else if (remoteRecords.length > 0) {
          try {
            window.localStorage.setItem(
              `moment_shanti_records_${uid}_v1`,
              JSON.stringify(remoteRecords)
            );
          } catch {
            // Ignore storage quota errors
          }
          setRecords(remoteRecords);
        }

        setSyncErrorMessage(null);

        if (resolvedProfile) {
          setUser(resolvedProfile);
          setAccounts((prev) => {
            const exists = prev.some(
              (acc) =>
                acc.profile.id === resolvedProfile.id ||
                acc.profile.email.toLowerCase() === resolvedProfile.email.toLowerCase()
            );
            const next = exists
              ? prev.map((acc) =>
                  acc.profile.id === resolvedProfile.id ||
                  acc.profile.email.toLowerCase() === resolvedProfile.email.toLowerCase()
                    ? { ...acc, loginId: resolvedProfile.loginId, profile: resolvedProfile }
                    : acc
                )
              : [
                  ...prev,
                  {
                    loginId: resolvedProfile.loginId,
                    password: '',
                    profile: resolvedProfile,
                  },
                ];
            try {
              window.localStorage.setItem(
                STORAGE_ACCOUNTS_KEY,
                JSON.stringify(next)
              );
            } catch {
              // Ignore storage quota errors
            }
            return next;
          });
        }
      } catch (err) {
        console.error('Firestore hydrate error:', err);
        setSyncErrorMessage(
          '저장된 수련 기록을 불러오는 중 연결 오류가 발생했습니다. 네트워크 상태를 확인한 뒤 새로고침해 주세요.'
        );
      }
    },
    []
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (!firebaseUser || isSigningUpRef.current) return;
      void (async () => {
        await hydrateUserFromFirestore(
          firebaseUser.uid,
          firebaseUser.email,
          firebaseUser.displayName
        );
        if (
          screenRef.current === 'splash' ||
          screenRef.current === 'login' ||
          screenRef.current === 'signup'
        ) {
          setHistory([]);
          setScreen('home');
        }
      })();
    });
    return () => unsubscribe();
  }, [hydrateUserFromFirestore]);

  // 로그인 후 홈 진입 시 Asia/Seoul 기준 오늘 컨디션이 아직 입력되지 않았으면 즉시 팝업 표시 (하루 1회)
  useEffect(() => {
    if (screen !== 'home') return;
    const promptKey = `${user.id}_${todayKstDate}`;
    if (hasCheckedInToday) {
      setAutoPromptedKey(promptKey);
      return;
    }
    if (autoPromptedKey !== promptKey) {
      setAutoPromptedKey(promptKey);
      setIsConditionModalOpen(true);
    }
  }, [screen, user.id, todayKstDate, hasCheckedInToday, autoPromptedKey]);

  const requestAiRoutine = useCallback(
    async (options?: {
      excludedIds?: string[];
      preferEasier?: boolean;
      overrideCondition?: DailyCondition;
    }) => {
      if (isRoutineRequestInFlightRef.current) return;
      isRoutineRequestInFlightRef.current = true;

      const nextExcluded = options?.excludedIds ?? excludedPoseIds;
      const nextEasier = options?.preferEasier ?? preferEasier;
      const condToUse = options?.overrideCondition ?? activeCondition;

      setExcludedPoseIds(nextExcluded);
      setPreferEasier(nextEasier);
      setIsRoutineLoading(true);
      setRoutineError('');

      try {
        const headers = await getFirebaseAuthHeaders();
        const res = await fetch('/api/routine/recommend', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            user,
            condition: condToUse,
            excludedPoseIds: nextExcluded,
            previousPoseIds: lastRecommendedPoseIdsRef.current,
            preferEasier: nextEasier,
          }),
        });

        const rawBody = await res.text();
        let payload: (AiRoutineRecommendation & { error?: string }) | null = null;
        try {
          payload = JSON.parse(rawBody) as AiRoutineRecommendation & {
            error?: string;
          };
        } catch {
          payload = null;
        }

        if (!res.ok) {
          throw new Error(
            payload?.error ||
              '맞춤형 루틴 생성 요청에 실패했습니다. 잠시 후 다시 시도해 주세요.'
          );
        }

        if (!payload) {
          throw new Error('서버 응답 형식을 확인할 수 없습니다.');
        }

        if (!payload.safetyPaused && Array.isArray(payload.steps)) {
          lastRecommendedPoseIdsRef.current = payload.steps.map(
            (s) => s.pose.id
          );
        }
        setAiRoutine(payload);
      } catch (err) {
        setRoutineError(
          err instanceof Error
            ? err.message
            : '서버 연결 중 오류가 발생했습니다.'
        );
      } finally {
        isRoutineRequestInFlightRef.current = false;
        setIsRoutineLoading(false);
      }
    },
    [activeCondition, excludedPoseIds, getFirebaseAuthHeaders, preferEasier, user]
  );

  const persistAccounts = (nextAccounts: RegisteredAccount[]) => {
    setAccounts(nextAccounts);
    try {
      window.localStorage.setItem(
        STORAGE_ACCOUNTS_KEY,
        JSON.stringify(nextAccounts)
      );
    } catch {
      // Ignore storage quota errors
    }
  };

  const navigate = (nextScreen: ScreenId) => {
    if (nextScreen === 'routine') {
      if (nextScreen !== screen) {
        setHistory((prev) => [...prev.slice(-10), screen]);
        setScreen('routine');
      }
      void requestAiRoutine();
      return;
    }

    if (nextScreen === screen) return;
    setHistory((prev) => [...prev.slice(-10), screen]);
    setScreen(nextScreen);
  };

  const goBack = () => {
    setHistory((prev) => {
      if (prev.length === 0) {
        setScreen('home');
        return [];
      }
      const next = prev[prev.length - 1];
      setScreen(next);
      return prev.slice(0, -1);
    });
  };

  const selectedRoutine: YogaRoutine = useMemo(() => {
    return (
      YOGA_ROUTINES.find((r) => r.focusArea === activeCondition.soreArea) ??
      YOGA_ROUTINES.find((r) => r.id === selectedRoutineId) ??
      YOGA_ROUTINES[0]
    );
  }, [selectedRoutineId, activeCondition.soreArea]);

  const getVisibleCalendarRect = (): DOMRect | null => {
    const mobileEl = mobileCalendarIconRef.current;
    if (mobileEl) {
      const rect = mobileEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) return rect;
    }
    const desktopEl = desktopCalendarIconRef.current;
    if (desktopEl) {
      const rect = desktopEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) return rect;
    }
    return null;
  };

  const handleSaveCondition = (nextCondition: DailyCondition) => {
    const docId = buildDailyLogDocId(user.id, todayKstDate);
    const existing = dailyLogs[docId];
    const alreadyAttendedToday = Boolean(existing?.attended);

    const nextDoc: DailyLogDocument = {
      docId,
      userId: user.id,
      kstDate: todayKstDate,
      attended: true,
      attendedAt: existing?.attendedAt || getKstTimeLabel(),
      workoutCompleted: existing?.workoutCompleted ?? false,
      workoutTitle: existing?.workoutTitle,
      workoutMinutes: existing?.workoutMinutes,
      condition: nextCondition,
      dataSource: 'session',
    };

    const nextLogs = {
      ...dailyLogs,
      [docId]: nextDoc,
    };
    setDailyLogs(nextLogs);
    saveAllDailyLogs(nextLogs);
    if (auth.currentUser?.uid === user.id) {
      void syncDailyLogToFirestore(nextDoc).catch(() => {
        setSyncErrorMessage(
          '오늘의 컨디션 및 출석 기록을 클라우드에 저장하는 중 오류가 발생했습니다. 네트워크 연결을 확인해 주세요.'
        );
      });
    }

    const matchingRoutine =
      YOGA_ROUTINES.find((r) => r.focusArea === nextCondition.soreArea) ??
      YOGA_ROUTINES[0];
    setSelectedRoutineId(matchingRoutine.id);

    // 컨디션 변경 시 이전 필터는 초기화하고 직전 추천 포즈 ID는 유지해 새로운 조합을 추천받도록 설정
    setExcludedPoseIds([]);
    setPreferEasier(false);
    setAiRoutine(null);
    if (screen === 'routine') {
      void requestAiRoutine({
        excludedIds: [],
        preferEasier: false,
        overrideCondition: nextCondition,
      });
    }

    if (!alreadyAttendedToday) {
      const nextCumulative = cumulativeAttendanceDays + 1;
      const targetRect = getVisibleCalendarRect();
      setCelebrationState({
        visible: true,
        cumulativeDays: nextCumulative,
        targetRect,
      });
    }
  };

  const handleReplacePoseWithAlternative = (
    stepOrder: number,
    altPose: VerifiedYogaPose
  ) => {
    setAiRoutine((prev) => {
      if (!prev) return prev;
      const updatedSteps = prev.steps.map((s) =>
        s.order === stepOrder
          ? {
              ...s,
              pose: altPose,
              aiCoachingTip: `부담을 줄이기 위해 쉬운 대체 동작(${altPose.koreanName})으로 변경되었어요.`,
            }
          : s
      );
      return { ...prev, steps: updatedSteps };
    });
  };

  const handleCelebrationEnd = useCallback(() => {
    setCelebrationState((prev) => ({ ...prev, visible: false }));
    setCalendarPulse(true);
    window.setTimeout(() => setCalendarPulse(false), 700);
  }, []);

  const handleSelectPose = (pose: YogaPose) => {
    setSelectedPose(pose);
    navigate('poseDetail');
  };

  const handleStartCameraFromPose = (pose?: YogaPose) => {
    const target = pose ?? selectedPose;
    setSelectedPose(target);
    const existingIdx = cameraSelectablePoses.findIndex(
      (p) => p.id === target.id
    );
    if (existingIdx >= 0) {
      setCameraRoutinePoses(cameraSelectablePoses);
      setCameraInitialIndex(existingIdx);
    } else {
      setCameraRoutinePoses([target]);
      setCameraInitialIndex(0);
    }
    navigate('cameraGuide');
  };

  const handleStartTodayYogaFromRoutine = (firstPose: VerifiedYogaPose) => {
    const legacyFirst = toLegacyYogaPose(firstPose);
    setSelectedPose(legacyFirst);
    if (aiRoutine && aiRoutine.steps.length > 0 && !aiRoutine.safetyPaused) {
      const routineList = aiRoutine.steps.map((s) => ({
        ...toLegacyYogaPose(s.pose),
        durationSec: s.durationSec,
      }));
      const foundIdx = routineList.findIndex((p) => p.id === firstPose.id);
      setCameraRoutinePoses(routineList);
      setCameraInitialIndex(foundIdx >= 0 ? foundIdx : 0);
    } else {
      setCameraRoutinePoses([legacyFirst]);
      setCameraInitialIndex(0);
    }
    navigate('cameraGuide');
  };

  const runPosePostureAnalysis = useCallback(
    async (items: RecordedPoseSessionItem[], baseReport: PoseFeedbackReport) => {
      const analyzableItems = items.filter(
        (item) =>
          !item.skipped &&
          item.mode === 'camera' &&
          item.actualDurationSec >= 2 &&
          (item.landmarkFrames.length >= 2 ||
            (item.snapshotDataUrls?.length ?? 0) > 0)
      );

      if (analyzableItems.length === 0) {
        setLatestFeedback({
          ...baseReport,
          overallScore: null,
          metrics: [],
          overallGoodPoints: [],
          overallRiskPoints: [],
          analysisStatus: 'insufficient',
          analysisError:
            '전신이 카메라 안에 들어온 상태에서 2초 이상 촬영된 동작이 부족해 자세 분석을 진행하지 않았어요. 다시 촬영하거나 분석을 재시도해 주세요.',
        });
        return;
      }

      if (isPoseAnalysisInFlightRef.current) return;
      isPoseAnalysisInFlightRef.current = true;

      setLatestFeedback({
        ...baseReport,
        analysisStatus: 'analyzing',
        analysisError: undefined,
      });

      try {
        const headers = await getFirebaseAuthHeaders();
        const res = await fetch('/api/pose/analyze', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            user: {
              id: user.id,
              experienceLevel: user.experienceLevel,
              painAreas: user.painAreas,
              medicalConditions: user.medicalConditions,
              precautions: user.precautions,
            },
            items: analyzableItems.map((item) => ({
              order: item.order,
              poseId: item.poseId,
              poseName: item.poseName,
              targetDurationSec: item.targetDurationSec,
              actualDurationSec: item.actualDurationSec,
              snapshotDataUrls: item.snapshotDataUrls,
              kinematics: item.kinematics,
            })),
          }),
        });

        const raw = await res.text();
        let data: {
          error?: string;
          overallAccuracyScore?: number;
          overallBalanceText?: string;
          warmComment?: string;
          nextSuggestion?: string;
          analysisConfidenceSummary?: string;
          measurementLimitations?: string;
          overallGoodPoints?: string[];
          overallRiskPoints?: string[];
          metrics?: PostureMetric[];
          poseAnalyses?: Array<{
            order: number;
            poseId: string;
            accuracyScore: number;
            accuracyLabel: string;
            goodPoints: string[];
            riskOrCorrections: string[];
            improvementMethods?: string[];
            cautions?: string[];
            confidenceAndLimitations?: string;
            coachingAdvice: string;
          }>;
        } | null = null;

        try {
          data = JSON.parse(raw);
        } catch {
          data = null;
        }

        if (!res.ok || !data) {
          throw new Error(
            data?.error ||
              '촬영한 동작의 자세 분석 요청에 실패했습니다. 잠시 후 다시 시도해 주세요.'
          );
        }

        const analysisByOrder = new Map<number, PosePostureAnalysis>();
        for (const pa of data.poseAnalyses ?? []) {
          analysisByOrder.set(pa.order, {
            accuracyScore:
              typeof pa.accuracyScore === 'number'
                ? Math.max(0, Math.min(100, Math.round(pa.accuracyScore)))
                : null,
            accuracyLabel: pa.accuracyLabel || '',
            goodPoints: Array.isArray(pa.goodPoints) ? pa.goodPoints : [],
            riskOrCorrections: Array.isArray(pa.riskOrCorrections)
              ? pa.riskOrCorrections
              : [],
            improvementMethods: Array.isArray(pa.improvementMethods)
              ? pa.improvementMethods
              : [],
            cautions: Array.isArray(pa.cautions) ? pa.cautions : [],
            confidenceAndLimitations: pa.confidenceAndLimitations || '',
            criteriaSource: '모먼트샨티 검증 요가 자세 데이터베이스',
            coachingAdvice: pa.coachingAdvice || '',
          });
        }

        const enrichedItems = items.map((item) => {
          const matched = analysisByOrder.get(item.order);
          return matched ? { ...item, postureAnalysis: matched } : item;
        });

        setLatestFeedback({
          ...baseReport,
          overallScore:
            typeof data.overallAccuracyScore === 'number'
              ? Math.max(0, Math.min(100, Math.round(data.overallAccuracyScore)))
              : null,
          overallBalanceText:
            data.overallBalanceText || '자세 정렬 및 동작 일치도 분석 완료',
          warmComment: data.warmComment || baseReport.warmComment,
          nextSuggestion: data.nextSuggestion || baseReport.nextSuggestion,
          analysisConfidenceSummary: data.analysisConfidenceSummary || '',
          measurementLimitations: data.measurementLimitations || '',
          overallGoodPoints: Array.isArray(data.overallGoodPoints)
            ? data.overallGoodPoints
            : [],
          overallRiskPoints: Array.isArray(data.overallRiskPoints)
            ? data.overallRiskPoints
            : [],
          metrics: Array.isArray(data.metrics) ? data.metrics : [],
          recordedItems: enrichedItems,
          analysisStatus: 'completed',
          analysisError: undefined,
        });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : '자세 분석 중 오류가 발생했습니다.';
        setLatestFeedback({
          ...baseReport,
          overallScore: null,
          metrics: [],
          overallGoodPoints: [],
          overallRiskPoints: [],
          analysisStatus: 'error',
          analysisError: message,
        });
      } finally {
        isPoseAnalysisInFlightRef.current = false;
      }
    },
    [
      getFirebaseAuthHeaders,
      user.experienceLevel,
      user.id,
      user.medicalConditions,
      user.painAreas,
      user.precautions,
    ]
  );

  const handleFinishCameraSession = (items: RecordedPoseSessionItem[]) => {
    const sessionId = `sess-${Date.now()}`;
    const shouldSaveVideo = user.saveVideoEnabled !== false;

    const sessionItems: RecordedPoseSessionItem[] = items.map((item) => {
      const storageKey =
        shouldSaveVideo && item.videoBlobUrl
          ? buildPoseVideoKey(user.id, sessionId, item.order, item.poseId)
          : undefined;
      return {
        ...item,
        sessionId,
        videoStorageKey: storageKey,
      };
    });

    // 로컬 IndexedDB에 동작별 촬영 영상 저장 (Firebase 연동 전 브라우저 내 임시 보관)
    if (shouldSaveVideo) {
      for (const item of sessionItems) {
        if (!item.videoBlobUrl || !item.videoStorageKey) continue;
        const blobUrl = item.videoBlobUrl;
        const key = item.videoStorageKey;
        const mimeType = item.videoMimeType || 'video/webm';
        void fetch(blobUrl)
          .then((res) => res.blob())
          .then((blob) =>
            savePoseVideoBlob({
              key,
              userId: user.id,
              sessionId,
              order: item.order,
              poseId: item.poseId,
              blob,
              mimeType,
            })
          )
          .catch(() => {});
      }
    }

    lastSessionItemsRef.current = sessionItems;
    const totalSec = sessionItems.reduce(
      (sum, item) => sum + item.actualDurationSec,
      0
    );
    const mins = Math.max(1, Math.round(totalSec / 60));
    const routineTitle = aiRoutine?.title || selectedRoutine.title;
    const completedItems = sessionItems.filter((item) => item.completed);
    const cameraItems = sessionItems.filter((item) => item.mode === 'camera');
    const analyzableItems = sessionItems.filter(
      (item) =>
        !item.skipped &&
        item.mode === 'camera' &&
        item.actualDurationSec >= 2 &&
        (item.landmarkFrames.length >= 2 ||
          (item.snapshotDataUrls?.length ?? 0) > 0)
    );

    const sessionMode: YogaSessionMode =
      sessionItems.length > 0 && cameraItems.length === 0
        ? 'no-camera'
        : cameraSessionMode;

    const primaryPoseName =
      completedItems[0]?.poseName ||
      sessionItems[0]?.poseName ||
      selectedPose.koreanName;

    const willAnalyze = analyzableItems.length > 0;
    const initialStatus: PoseFeedbackReport['analysisStatus'] = willAnalyze
      ? 'analyzing'
      : sessionMode === 'no-camera'
      ? 'completed'
      : 'insufficient';

    const warmComment = willAnalyze
      ? '촬영한 영상과 신체 정렬 각도를 바탕으로 추천 동작과의 자세 일치 정확도, 잘한 부분, 개선 방법을 분석하고 있어요.'
      : sessionMode === 'no-camera'
      ? `카메라 없이 가이드 모드로 총 ${sessionItems.length}개 중 ${completedItems.length}개 동작(${totalSec}초)을 차분히 수련했어요.`
      : '전신이 카메라 안에 들어온 상태로 2초 이상 촬영된 동작이 부족해 자세 분석을 진행하지 않았어요.';

    const overallBalanceText = willAnalyze
      ? '촬영 영상 기반 AI 자세 분석 중...'
      : sessionMode === 'no-camera'
      ? '음성·타이머 가이드 수련을 마쳤어요'
      : '자세 분석 데이터 부족';

    const nextReport: PoseFeedbackReport = {
      id: `session-feedback-${Date.now()}`,
      sessionId,
      isoDate: todayKstDate,
      poseId: sessionItems[0]?.poseId || selectedPose.id,
      poseName: primaryPoseName,
      routineTitle,
      durationMinutes: mins,
      actualDurationSec: totalSec,
      completedAt: `${getKstTimeLabel()} 완료`,
      overallScore: null,
      overallBalanceText,
      metrics: [],
      warmComment,
      nextSuggestion:
        completedItems.length > 0
          ? '수분 한 모금 마신 뒤 호흡을 고르게 정리하며 휴식해 주세요.'
          : '컨디션이 편안한 시간에 다시 가볍게 시작해 보세요.',
      analysisStatus: initialStatus,
      analysisError:
        initialStatus === 'insufficient'
          ? '전신이 카메라 안에 들어온 상태에서 2초 이상 동작을 촬영해 주시면 자세 피드백을 받을 수 있어요.'
          : undefined,
      mode: sessionMode,
      recordedItems: sessionItems,
      dataSource: 'session',
    };

    setFeedbackCardIndex(0);
    setLatestFeedback(nextReport);
    navigate('feedback');

    if (willAnalyze) {
      void runPosePostureAnalysis(sessionItems, nextReport);
    }
  };

  const handleSaveFeedbackToRecords = (report: PoseFeedbackReport) => {
    if (savedReportIds.includes(report.id)) return;
    setSavedReportIds((prev) => [...prev, report.id]);

    const compactItemsForState: RecordedPoseSessionItem[] | undefined =
      report.recordedItems?.map((item) => ({
        sessionId: item.sessionId || report.sessionId,
        order: item.order,
        poseId: item.poseId,
        poseName: item.poseName,
        sanskritName: item.sanskritName,
        referenceImageUrl: item.referenceImageUrl,
        targetDurationSec: item.targetDurationSec,
        actualDurationSec: item.actualDurationSec,
        completed: item.completed,
        skipped: item.skipped,
        mode: item.mode,
        videoBlobUrl: item.videoBlobUrl,
        videoStorageKey: item.videoStorageKey,
        videoMimeType: item.videoMimeType,
        videoSizeBytes: item.videoSizeBytes,
        landmarkFrames: [],
        avgConfidence: item.avgConfidence,
        fullBodyRatio: item.fullBodyRatio,
        kinematics: item.kinematics,
        postureAnalysis: item.postureAnalysis,
        recordedAt: item.recordedAt,
      }));

    const compactReport: PoseFeedbackReport = {
      ...report,
      recordedItems: compactItemsForState,
    };

    const goodPointsList =
      report.overallGoodPoints && report.overallGoodPoints.length > 0
        ? report.overallGoodPoints
        : (report.recordedItems ?? [])
            .flatMap((i) => i.postureAnalysis?.goodPoints ?? [])
            .slice(0, 2);

    const improvementList =
      report.overallRiskPoints && report.overallRiskPoints.length > 0
        ? report.overallRiskPoints
        : (report.recordedItems ?? [])
            .flatMap((i) => i.postureAnalysis?.riskOrCorrections ?? [])
            .slice(0, 2);

    const completedTimeLabel = getKstTimeLabel();
    const recordDate = report.isoDate || todayKstDate;

    const newRecord: PracticeRecord = {
      id: `session-rec-${Date.now()}`,
      sessionId: report.sessionId || report.id,
      dateLabel: `${recordDate} (오늘)`,
      isoDate: recordDate,
      completedTimeLabel,
      routineTitle: report.routineTitle,
      poseName: report.poseName,
      durationMinutes: report.durationMinutes,
      actualDurationSec: report.actualDurationSec,
      type: report.mode === 'no-camera' ? '루틴' : '자세 분석',
      summaryNote: report.warmComment,
      goodPointsSummary:
        goodPointsList.length > 0 ? goodPointsList.join(' / ') : undefined,
      improvementSummary:
        improvementList.length > 0 ? improvementList.join(' / ') : undefined,
      poseCount: report.recordedItems?.length,
      score:
        typeof report.overallScore === 'number'
          ? report.overallScore
          : undefined,
      recordedItems: compactItemsForState,
      feedbackReport: compactReport,
      dataSource: 'session',
    };
    setRecords((prev) => {
      const next = [newRecord, ...prev];
      try {
        const storageSafe = next.map((rec) => ({
          ...rec,
          recordedItems: rec.recordedItems?.map(({ videoBlobUrl: _omit, ...rest }) => rest),
          feedbackReport: rec.feedbackReport
            ? {
                ...rec.feedbackReport,
                recordedItems: rec.feedbackReport.recordedItems?.map(
                  ({ videoBlobUrl: _omit, ...rest }) => rest
                ),
              }
            : undefined,
        }));
        window.localStorage.setItem(
          `moment_shanti_records_${user.id}_v1`,
          JSON.stringify(storageSafe)
        );
      } catch {
        // Ignore storage quota error
      }
      return next;
    });

    const docId = buildDailyLogDocId(user.id, recordDate);
    const existing = dailyLogs[docId];
    const nextDoc: DailyLogDocument = {
      docId,
      userId: user.id,
      kstDate: recordDate,
      attended: true,
      attendedAt: existing?.attendedAt || completedTimeLabel,
      workoutCompleted: true,
      workoutTitle: report.routineTitle,
      workoutMinutes: report.durationMinutes,
      condition: existing?.condition || activeCondition,
      dataSource: 'session',
    };
    const nextLogs = { ...dailyLogs, [docId]: nextDoc };
    setDailyLogs(nextLogs);
    saveAllDailyLogs(nextLogs);

    if (auth.currentUser?.uid === user.id) {
      void Promise.all([
        syncPracticeRecordToFirestore(user.id, newRecord),
        syncDailyLogToFirestore(nextDoc),
      ]).catch(() => {
        setSyncErrorMessage(
          '운동 완료 및 AI 자세 피드백을 클라우드에 저장하는 중 오류가 발생했습니다. 네트워크 연결을 확인해 주세요.'
        );
      });
    }
  };

  const handleCloseFeedbackAndSaveToHome = () => {
    if (
      latestFeedback.analysisStatus === 'completed' ||
      latestFeedback.mode === 'no-camera' ||
      (latestFeedback.recordedItems?.some((item) => item.completed) ?? false)
    ) {
      handleSaveFeedbackToRecords(latestFeedback);
    }
    setHistory([]);
    setScreen('home');
  };

  const handleOpenSessionFeedback = (
    record: PracticeRecord,
    targetItem?: RecordedPoseSessionItem
  ) => {
    const reportToOpen: PoseFeedbackReport = record.feedbackReport ?? {
      id: `record-feedback-${record.id}`,
      sessionId: record.sessionId,
      isoDate: record.isoDate,
      poseId: targetItem?.poseId || record.recordedItems?.[0]?.poseId || selectedPose.id,
      poseName: record.poseName,
      routineTitle: record.routineTitle,
      durationMinutes: record.durationMinutes,
      actualDurationSec: record.actualDurationSec,
      completedAt: `${record.dateLabel} ${record.completedTimeLabel ?? ''}`.trim(),
      overallBalanceText:
        typeof record.score === 'number'
          ? `자세 일치도 ${record.score}%`
          : '수련 기록 요약',
      overallScore: typeof record.score === 'number' ? record.score : null,
      metrics: [],
      warmComment: record.summaryNote,
      nextSuggestion: '오늘도 몸의 호흡을 천천히 살피며 이어가 보세요.',
      analysisStatus: 'completed',
      mode: record.type === '루틴' ? 'no-camera' : 'camera',
      recordedItems: record.recordedItems,
      dataSource: record.dataSource,
    };

    const itemsList = reportToOpen.recordedItems ?? [];
    const targetIdx = targetItem
      ? itemsList.findIndex(
          (it) =>
            it.order === targetItem.order && it.poseId === targetItem.poseId
        )
      : 0;

    setSavedReportIds((prev) =>
      prev.includes(reportToOpen.id) ? prev : [...prev, reportToOpen.id]
    );
    setFeedbackCardIndex(targetIdx >= 0 ? targetIdx : 0);
    setLatestFeedback(reportToOpen);
    navigate('feedback');
  };

  const handleCompleteSignup = async (newAccount: RegisteredAccount) => {
    isSigningUpRef.current = true;
    try {
      const { registeredAccount } = await registerUserWithFirebaseAuth(newAccount);
      const safeCachedAccount: RegisteredAccount = {
        ...registeredAccount,
        password: '',
      };
      const nextAccounts = [...accounts, safeCachedAccount];
      persistAccounts(nextAccounts);
      setUser(registeredAccount.profile);
      setAiRoutine(null);
      const promptKey = `${registeredAccount.profile.id}_${todayKstDate}`;
      setAutoPromptedKey(promptKey);
      setIsConditionModalOpen(true);
      try {
        window.localStorage.setItem(
          STORAGE_SESSION_KEY,
          registeredAccount.loginId
        );
      } catch {
        // Ignore storage error
      }
      setHistory([]);
      setScreen('home');
    } catch (err) {
      throw new Error(translateFirebaseAuthError(err));
    } finally {
      isSigningUpRef.current = false;
    }
  };

  const handleFirebaseEmailLogin = async (
    email: string,
    password: string,
    keepLoggedIn: boolean
  ) => {
    try {
      const { firebaseUser, profile } = await loginWithFirebaseEmail(
        email,
        password,
        keepLoggedIn
      );
      await hydrateUserFromFirestore(
        firebaseUser.uid,
        firebaseUser.email,
        firebaseUser.displayName
      );
      const resolvedLoginId =
        profile?.loginId ||
        firebaseUser.email?.split('@')[0] ||
        firebaseUser.uid;
      const docId = buildDailyLogDocId(firebaseUser.uid, todayKstDate);
      const checkedToday = Boolean(dailyLogs[docId]?.attended);
      const promptKey = `${firebaseUser.uid}_${todayKstDate}`;
      setAutoPromptedKey(promptKey);
      if (!checkedToday) {
        setIsConditionModalOpen(true);
      }
      setAiRoutine(null);
      try {
        if (keepLoggedIn) {
          window.localStorage.setItem(STORAGE_SESSION_KEY, resolvedLoginId);
        } else {
          window.localStorage.removeItem(STORAGE_SESSION_KEY);
        }
      } catch {
        // Ignore storage error
      }
      setHistory([]);
      setScreen('home');
    } catch (err) {
      throw new Error(translateFirebaseAuthError(err));
    }
  };

  const handleSendFirebaseResetEmail = async (email: string) => {
    try {
      await sendFirebasePasswordReset(email);
    } catch (err) {
      throw new Error(translateFirebaseAuthError(err));
    }
  };

  const handleLoginSuccess = (
    matchedAccount: RegisteredAccount,
    keepLoggedIn: boolean
  ) => {
    setUser(matchedAccount.profile);
    setAiRoutine(null);
    const docId = buildDailyLogDocId(matchedAccount.profile.id, todayKstDate);
    const checkedToday = Boolean(dailyLogs[docId]?.attended);
    const promptKey = `${matchedAccount.profile.id}_${todayKstDate}`;
    setAutoPromptedKey(promptKey);
    if (!checkedToday) {
      setIsConditionModalOpen(true);
    }
    try {
      if (keepLoggedIn) {
        window.localStorage.setItem(
          STORAGE_SESSION_KEY,
          matchedAccount.loginId
        );
      } else {
        window.localStorage.removeItem(STORAGE_SESSION_KEY);
      }
    } catch {
      // Ignore storage error
    }
    setHistory([]);
    setScreen('home');
  };

  const handleResetPassword = (loginId: string, newPassword: string) => {
    const updated = accounts.map((acc) =>
      acc.loginId.toLowerCase() === loginId.toLowerCase()
        ? { ...acc, password: newPassword }
        : acc
    );
    persistAccounts(updated);
  };

  const handleUpdateUserProfile = (nextProfile: UserProfile) => {
    setUser(nextProfile);
    setAiRoutine(null);
    const updated = accounts.map((acc) =>
      acc.loginId.toLowerCase() === nextProfile.loginId.toLowerCase()
        ? { ...acc, profile: nextProfile }
        : acc
    );
    persistAccounts(updated);
    if (auth.currentUser?.uid === nextProfile.id) {
      void syncUserProfileToFirestore(nextProfile).catch(() => {
        setSyncErrorMessage(
          '프로필 변경 사항을 클라우드에 저장하는 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'
        );
      });
    }
  };

  const handleLogout = () => {
    void signOutFirebase().catch(() => {});
    try {
      window.localStorage.removeItem(STORAGE_SESSION_KEY);
    } catch {
      // Ignore storage error
    }
    setAiRoutine(null);
    setRecords([]);
    setSavedReportIds([]);
    setSyncErrorMessage(null);
    setIsConditionModalOpen(false);
    setAutoPromptedKey(null);
    setHistory([]);
    setUser(DEMO_USER);
    setScreen('splash');
  };

  const handleDeleteRecordedVideos = async (): Promise<number> => {
    const deletedCount = await deleteUserPoseVideos(user.id);
    setRecords((prev) => {
      const next = prev.map((rec) => {
        const cleanItems = rec.recordedItems?.map((item) => ({
          ...item,
          videoBlobUrl: undefined,
          videoStorageKey: undefined,
        }));
        const cleanFeedback = rec.feedbackReport
          ? {
              ...rec.feedbackReport,
              recordedItems: rec.feedbackReport.recordedItems?.map((item) => ({
                ...item,
                videoBlobUrl: undefined,
                videoStorageKey: undefined,
              })),
            }
          : undefined;
        return {
          ...rec,
          recordedItems: cleanItems,
          feedbackReport: cleanFeedback,
        };
      });
      try {
        window.localStorage.setItem(
          `moment_shanti_records_${user.id}_v1`,
          JSON.stringify(next)
        );
      } catch {
        // Ignore storage error
      }
      return next;
    });

    setLatestFeedback((prev) => ({
      ...prev,
      recordedItems: prev.recordedItems?.map((item) => ({
        ...item,
        videoBlobUrl: undefined,
        videoStorageKey: undefined,
      })),
    }));

    return deletedCount;
  };

  const handleDeletePracticeRecords = async (): Promise<void> => {
    await deleteUserPoseVideos(user.id);
    if (auth.currentUser?.uid === user.id) {
      await deletePracticeRecordsFromFirestore(user.id).catch(() => {
        setSyncErrorMessage(
          '클라우드 수련 기록 삭제 중 오류가 발생했습니다. 네트워크 연결을 확인한 뒤 다시 시도해 주세요.'
        );
      });
    }
    setRecords([]);
    setSavedReportIds([]);
    setLatestFeedback(DEMO_FEEDBACK_REPORT);
    try {
      window.localStorage.removeItem(`moment_shanti_records_${user.id}_v1`);
    } catch {
      // Ignore storage error
    }

    const updatedLogs: Record<string, DailyLogDocument> = {};
    for (const [docId, doc] of Object.entries(dailyLogs)) {
      if (doc.userId === user.id) {
        updatedLogs[docId] = {
          ...doc,
          workoutCompleted: false,
          workoutTitle: undefined,
          workoutMinutes: undefined,
        };
      } else {
        updatedLogs[docId] = doc;
      }
    }
    setDailyLogs(updatedLogs);
    saveAllDailyLogs(updatedLogs);
  };

  const handleDeleteAccount = async (): Promise<void> => {
    if (auth.currentUser?.uid === user.id) {
      await deleteAccountFromFirebase(user);
    }
    await deleteUserPoseVideos(user.id);
    try {
      window.localStorage.removeItem(`moment_shanti_records_${user.id}_v1`);
      window.localStorage.removeItem(
        `moment_shanti_camera_consent_v1_${user.id}`
      );
      window.localStorage.removeItem(STORAGE_SESSION_KEY);
    } catch {
      // Ignore storage error
    }

    const remainingLogs: Record<string, DailyLogDocument> = {};
    for (const [docId, doc] of Object.entries(dailyLogs)) {
      if (doc.userId !== user.id) {
        remainingLogs[docId] = doc;
      }
    }
    setDailyLogs(remainingLogs);
    saveAllDailyLogs(remainingLogs);

    const remainingAccounts = accounts.filter(
      (acc) => acc.profile.id !== user.id
    );
    persistAccounts(remainingAccounts);

    setRecords([]);
    setSavedReportIds([]);
    setAiRoutine(null);
    setIsConditionModalOpen(false);
    setAutoPromptedKey(null);
    setHistory([]);
    setUser(remainingAccounts[0]?.profile ?? DEMO_USER);
    setScreen('splash');
  };

  if (screen === 'splash') {
    return (
      <SplashScreen
        onStartSignup={() => navigate('signup')}
        onGoLogin={() => navigate('login')}
      />
    );
  }

  if (screen === 'signup') {
    return (
      <SignupScreen
        existingAccounts={accounts}
        onBack={goBack}
        onGoLogin={() => navigate('login')}
        onCompleteSignup={handleCompleteSignup}
      />
    );
  }

  if (screen === 'login') {
    return (
      <LoginScreen
        accounts={accounts}
        onBack={goBack}
        onGoSignup={() => navigate('signup')}
        onLoginSuccess={handleLoginSuccess}
        onFirebaseEmailLogin={handleFirebaseEmailLogin}
        onSendFirebaseResetEmail={handleSendFirebaseResetEmail}
        onResetPassword={handleResetPassword}
      />
    );
  }

  if (screen === 'cameraGuide') {
    const guidePoses =
      cameraRoutinePoses.length > 0 ? cameraRoutinePoses : cameraSelectablePoses;
    const safeIndex = Math.min(
      Math.max(0, cameraInitialIndex),
      Math.max(0, guidePoses.length - 1)
    );
    return (
      <CameraGuideScreen
        userId={user.id}
        pose={guidePoses[safeIndex] ?? selectedPose}
        totalPosesCount={guidePoses.length}
        voiceGuideEnabled={user.voiceGuideEnabled}
        cameraEnabled={user.cameraEnabled ?? true}
        saveVideoEnabled={user.saveVideoEnabled ?? true}
        onBack={goBack}
        onProceedToCamera={(mode) => {
          setCameraSessionMode(mode);
          navigate('poseCamera');
        }}
      />
    );
  }

  if (screen === 'poseCamera') {
    const activePoses =
      cameraRoutinePoses.length > 0 ? cameraRoutinePoses : cameraSelectablePoses;
    return (
      <PoseCameraScreen
        poses={activePoses}
        initialPoseIndex={cameraInitialIndex}
        initialMode={cameraSessionMode}
        initialVoiceEnabled={user.voiceGuideEnabled}
        saveVideoEnabled={user.saveVideoEnabled ?? true}
        onExit={goBack}
        onCompleteWorkout={handleFinishCameraSession}
      />
    );
  }

  const isDetailScreen =
    screen === 'poseDetail' || screen === 'feedback' || screen === 'records';

  return (
    <>
      <AppShell
        activeScreen={screen}
        pageTitle={SCREEN_TITLES[screen]}
        canGoBack={isDetailScreen}
        onBack={goBack}
        onNavigate={navigate}
        onOpenConditionModal={() => setIsConditionModalOpen(true)}
        userName={user.name}
        cumulativeAttendanceDays={cumulativeAttendanceDays}
        mobileCalendarIconRef={mobileCalendarIconRef}
        desktopCalendarIconRef={desktopCalendarIconRef}
        calendarPulse={calendarPulse}
        syncErrorMessage={syncErrorMessage}
        onDismissSyncError={() => setSyncErrorMessage(null)}
        topRightAction={
          screen === 'feedback' ? (
            <button
              type="button"
              onClick={handleCloseFeedbackAndSaveToHome}
              aria-label="피드백 닫고 홈으로 이동"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#51483F] hover:bg-[#F0E7DB]/70"
            >
              <X className="w-5 h-5" />
            </button>
          ) : undefined
        }
      >
        {screen === 'home' && (
          <HomeScreen
            user={user}
            condition={activeCondition}
            hasCheckedInToday={hasCheckedInToday}
            homePresentation={homePresentation}
            poses={homePreviewPoses}
            recordsCount={records.length}
            onOpenConditionModal={() => setIsConditionModalOpen(true)}
            onNavigate={navigate}
            onSelectPose={handleSelectPose}
          />
        )}

        {screen === 'calendar' && (
          <CalendarScreen
            attendance={attendanceRecords}
            userDailyLogs={userDailyLogs}
            cumulativeAttendanceDays={cumulativeAttendanceDays}
            weeklyTargetDays={user.weeklyTargetDays}
            onStartRoutine={() => navigate('routine')}
            onOpenConditionModal={() => setIsConditionModalOpen(true)}
          />
        )}

        {screen === 'routine' && (
          <RoutineScreen
            user={user}
            condition={activeCondition}
            recommendation={aiRoutine}
            isLoading={isRoutineLoading}
            errorMessage={routineError}
            excludedPoseIds={excludedPoseIds}
            preferEasier={preferEasier}
            onGenerateRoutine={requestAiRoutine}
            onReplacePoseWithAlternative={handleReplacePoseWithAlternative}
            onOpenConditionModal={() => setIsConditionModalOpen(true)}
            onStartTodayYoga={handleStartTodayYogaFromRoutine}
          />
        )}

        {screen === 'poseDetail' && (
          <PoseDetailScreen
            pose={selectedPose}
            onStartCameraCoaching={handleStartCameraFromPose}
            onBackToRoutine={() => navigate('routine')}
          />
        )}

        {screen === 'feedback' && (
          <FeedbackScreen
            report={latestFeedback}
            initialCardIndex={feedbackCardIndex}
            isSaved={savedReportIds.includes(latestFeedback.id)}
            onSaveToRecords={handleSaveFeedbackToRecords}
            onCloseToHome={handleCloseFeedbackAndSaveToHome}
            onRetryAnalysis={() => {
              if (lastSessionItemsRef.current.length > 0) {
                void runPosePostureAnalysis(
                  lastSessionItemsRef.current,
                  latestFeedback
                );
              }
            }}
            onNavigate={navigate}
          />
        )}

        {screen === 'records' && (
          <RecordsScreen
            records={records}
            attendance={attendanceRecords}
            userDailyLogs={userDailyLogs}
            onNavigate={navigate}
            onOpenSessionFeedback={handleOpenSessionFeedback}
          />
        )}

        {screen === 'profile' && (
          <ProfileScreen
            user={user}
            recordsCount={records.length}
            storedVideosCount={records.reduce(
              (sum, r) =>
                sum +
                (r.recordedItems?.filter((i) =>
                  Boolean(i.videoStorageKey || i.videoBlobUrl)
                ).length ?? 0),
              0
            )}
            onUpdateUser={handleUpdateUserProfile}
            onLogoutToSplash={handleLogout}
            onDeleteRecordedVideos={handleDeleteRecordedVideos}
            onDeletePracticeRecords={handleDeletePracticeRecords}
            onDeleteAccount={handleDeleteAccount}
          />
        )}
      </AppShell>

      <ConditionModal
        isOpen={isConditionModalOpen}
        isEditingExistingToday={hasCheckedInToday}
        todayKstDate={todayKstDate}
        initialCondition={activeCondition}
        onClose={() => setIsConditionModalOpen(false)}
        onSave={handleSaveCondition}
      />

      <AttendanceCelebration
        visible={celebrationState.visible}
        cumulativeDays={celebrationState.cumulativeDays}
        targetRect={celebrationState.targetRect}
        onAnimationEnd={handleCelebrationEnd}
      />
    </>
  );
}
