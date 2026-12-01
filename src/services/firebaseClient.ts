import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  DailyLogDocument,
  PracticeRecord,
  RegisteredAccount,
  UserProfile,
} from '../types/yoga';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

function clampStr(value: string | undefined, maxLen: number): string {
  return (value ?? '').trim().slice(0, maxLen);
}

function clampStringArray(
  arr: string[] | undefined,
  maxItems = 10,
  maxItemLen = 80
): string[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .slice(0, maxItems)
    .map((v) => v.trim().slice(0, maxItemLen));
}

function sanitizeUserProfilePayload(
  profile: UserProfile,
  uid: string
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: uid,
    loginId: clampStr(profile.loginId, 40),
    name: clampStr(profile.name, 60) || '회원',
    email: clampStr(profile.email, 120),
    experienceLevel: profile.experienceLevel,
    medicalConditions: clampStringArray(profile.medicalConditions, 10, 80),
    painAreas: clampStringArray(profile.painAreas, 10, 80),
    focusAreas: clampStringArray(profile.focusAreas, 10, 80),
    goals: clampStringArray(profile.goals, 10, 80),
    flexibilityLevel: clampStr(profile.flexibilityLevel, 40) || '보통',
    weeklyFrequency: clampStr(profile.weeklyFrequency, 40) || '주 3~4회',
    preferredIntensity:
      clampStr(profile.preferredIntensity, 40) || '부드러운 움직임',
    availableEquipment: clampStringArray(profile.availableEquipment, 10, 80),
    ageGroup: clampStr(profile.ageGroup, 20) || '30대',
    healthConsentAgreed: Boolean(profile.healthConsentAgreed),
    preferredMinutes: profile.preferredMinutes,
    weeklyTargetDays: Math.min(7, Math.max(1, Number(profile.weeklyTargetDays) || 3)),
    voiceGuideEnabled: Boolean(profile.voiceGuideEnabled),
    reminderEnabled: Boolean(profile.reminderEnabled),
    reminderTime: clampStr(profile.reminderTime, 16) || '21:00',
    dataSource: profile.dataSource === 'demo' ? 'demo' : 'session',
  };

  if (profile.medicalNote?.trim()) {
    payload.medicalNote = clampStr(profile.medicalNote, 400);
  }
  if (profile.precautions?.trim()) {
    payload.precautions = clampStr(profile.precautions, 400);
  }
  if (profile.healthConsentAt?.trim()) {
    payload.healthConsentAt = clampStr(profile.healthConsentAt, 30);
  }
  if (profile.fontSizePreference) {
    payload.fontSizePreference = profile.fontSizePreference;
  }
  if (typeof profile.cameraEnabled === 'boolean') {
    payload.cameraEnabled = profile.cameraEnabled;
  }
  if (typeof profile.saveVideoEnabled === 'boolean') {
    payload.saveVideoEnabled = profile.saveVideoEnabled;
  }

  return payload;
}

function sanitizeDailyLogPayload(
  logDoc: DailyLogDocument,
  uid: string
): Record<string, unknown> {
  const cond: Record<string, unknown> = {
    date: clampStr(logDoc.condition.date, 10),
    muscleSoreness: Math.min(
      10,
      Math.max(0, Number(logDoc.condition.muscleSoreness) || 0)
    ),
    availableMinutes: Math.min(
      120,
      Math.max(5, Number(logDoc.condition.availableMinutes) || 15)
    ),
    mood: clampStr(logDoc.condition.mood, 30) || '보통',
    symptoms: clampStringArray(logDoc.condition.symptoms, 10, 80),
    soreArea: clampStr(logDoc.condition.soreArea, 30) || '전신 순환',
    updatedAt: clampStr(logDoc.condition.updatedAt, 30),
    dataSource: logDoc.condition.dataSource === 'demo' ? 'demo' : 'session',
  };

  if (logDoc.condition.otherSymptomNote?.trim()) {
    cond.otherSymptomNote = clampStr(logDoc.condition.otherSymptomNote, 200);
  }

  const payload: Record<string, unknown> = {
    docId: clampStr(logDoc.docId, 160),
    userId: uid,
    kstDate: clampStr(logDoc.kstDate, 10),
    attended: Boolean(logDoc.attended),
    attendedAt: clampStr(logDoc.attendedAt, 30),
    workoutCompleted: Boolean(logDoc.workoutCompleted),
    condition: cond,
    dataSource: logDoc.dataSource === 'demo' ? 'demo' : 'session',
  };

  if (logDoc.workoutTitle?.trim()) {
    payload.workoutTitle = clampStr(logDoc.workoutTitle, 120);
  }
  if (typeof logDoc.workoutMinutes === 'number') {
    payload.workoutMinutes = Math.min(
      180,
      Math.max(0, Math.round(logDoc.workoutMinutes))
    );
  }

  return payload;
}

function sanitizePracticeRecordPayload(
  record: PracticeRecord,
  uid: string
): Record<string, unknown> {
  const safeRecordedItems = record.recordedItems
    ?.slice(0, 30)
    .map(({ videoBlobUrl: _omit, snapshotDataUrls: _omitSnaps, ...rest }) => ({
      ...rest,
      landmarkFrames: [],
    }));

  const safeFeedbackReport = record.feedbackReport
    ? {
        ...record.feedbackReport,
        recordedItems: record.feedbackReport.recordedItems
          ?.slice(0, 30)
          .map(
            ({
              videoBlobUrl: _omit,
              snapshotDataUrls: _omitSnaps,
              ...rest
            }) => ({
              ...rest,
              landmarkFrames: [],
            })
          ),
      }
    : undefined;

  const stripUndefined = (obj: unknown): unknown => {
    if (Array.isArray(obj)) {
      return obj.map(stripUndefined);
    }
    if (obj && typeof obj === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(obj)) {
        if (v !== undefined) {
          out[k] = stripUndefined(v);
        }
      }
      return out;
    }
    return obj;
  };

  const payload: Record<string, unknown> = {
    id: clampStr(record.id, 128),
    userId: uid,
    dateLabel: clampStr(record.dateLabel, 60),
    isoDate: clampStr(record.isoDate, 10),
    routineTitle: clampStr(record.routineTitle, 120),
    poseName: clampStr(record.poseName, 80),
    durationMinutes: Math.min(
      180,
      Math.max(0, Math.round(record.durationMinutes))
    ),
    type: record.type === '루틴' ? '루틴' : '자세 분석',
    summaryNote: clampStr(record.summaryNote, 600),
    dataSource: record.dataSource === 'demo' ? 'demo' : 'session',
  };

  if (record.sessionId?.trim()) {
    payload.sessionId = clampStr(record.sessionId, 128);
  }
  if (record.completedTimeLabel?.trim()) {
    payload.completedTimeLabel = clampStr(record.completedTimeLabel, 30);
  }
  if (typeof record.actualDurationSec === 'number') {
    payload.actualDurationSec = Math.min(
      10800,
      Math.max(0, Math.round(record.actualDurationSec))
    );
  }
  if (record.goodPointsSummary?.trim()) {
    payload.goodPointsSummary = clampStr(record.goodPointsSummary, 400);
  }
  if (record.improvementSummary?.trim()) {
    payload.improvementSummary = clampStr(record.improvementSummary, 400);
  }
  if (typeof record.poseCount === 'number') {
    payload.poseCount = Math.min(30, Math.max(0, Math.round(record.poseCount)));
  }
  if (typeof record.score === 'number') {
    payload.score = Math.min(100, Math.max(0, Math.round(record.score)));
  }
  if (safeRecordedItems && safeRecordedItems.length > 0) {
    payload.recordedItems = stripUndefined(safeRecordedItems);
  }
  if (safeFeedbackReport) {
    payload.feedbackReport = stripUndefined(safeFeedbackReport);
  }

  return payload;
}

export function translateFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code)
      : '';

  switch (code) {
    case 'auth/email-already-in-use':
      return '이미 Firebase Authentication에 등록된 이메일 주소입니다. 로그인 화면을 이용해 주세요.';
    case 'auth/invalid-email':
      return '이메일 주소 형식이 올바르지 않습니다.';
    case 'auth/weak-password':
      return '비밀번호는 보안을 위해 6자 이상(권장 8자 이상)으로 설정해 주세요.';
    case 'auth/operation-not-allowed':
      return 'Firebase 콘솔(Authentication → Sign-in method)에서 이메일/비밀번호 로그인 방식을 활성화해 주세요.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return '이메일 또는 비밀번호가 올바르지 않습니다. 다시 확인해 주세요.';
    case 'auth/too-many-requests':
      return '요청이 잠시 많아졌습니다. 잠시 후 다시 시도해 주세요.';
    case 'auth/network-request-failed':
      return '네트워크 연결이 원활하지 않습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.';
    case 'auth/requires-recent-login':
      return '보안을 위해 다시 로그인한 뒤 회원 탈퇴를 진행해 주세요.';
    default:
      return error instanceof Error
        ? error.message
        : 'Firebase 인증 처리 중 오류가 발생했습니다.';
  }
}

export async function isLoginIdAvailableInFirestore(
  loginId: string
): Promise<boolean> {
  const normalized = loginId.trim().toLowerCase();
  if (!/^[a-z0-9_]{4,40}$/.test(normalized)) return false;
  const path = `usernames/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'usernames', normalized));
    return !snap.exists();
  } catch {
    // Offline or rules check fallback handled gracefully during registration
    void path;
    return true;
  }
}

export async function registerUserWithFirebaseAuth(
  account: RegisteredAccount
): Promise<{
  firebaseUser: FirebaseUser;
  registeredAccount: RegisteredAccount;
}> {
  const email = account.profile.email.trim();
  const loginId = account.loginId.trim();
  const normalizedLoginId = loginId.toLowerCase();

  // Check duplicate username reservation first
  const usernamePath = `usernames/${normalizedLoginId}`;
  try {
    const existingUsername = await getDoc(doc(db, 'usernames', normalizedLoginId));
    if (existingUsername.exists()) {
      throw new Error('이미 사용 중인 아이디입니다. 다른 아이디를 입력해 주세요.');
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('이미 사용 중인 아이디')) {
      throw err;
    }
  }

  await setPersistence(auth, browserLocalPersistence).catch(() => {});

  const cred = await createUserWithEmailAndPassword(
    auth,
    email,
    account.password
  );
  const uid = cred.user.uid;

  await updateProfile(cred.user, {
    displayName: account.profile.name.trim(),
  }).catch(() => {});

  const nextProfile: UserProfile = {
    ...account.profile,
    id: uid,
    loginId,
    email,
    dataSource: 'session',
  };

  const userPath = `users/${uid}`;
  try {
    await setDoc(doc(db, 'users', uid), {
      ...sanitizeUserProfilePayload(nextProfile, uid),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  try {
    await setDoc(doc(db, 'usernames', normalizedLoginId), {
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, usernamePath);
  }

  return {
    firebaseUser: cred.user,
    registeredAccount: {
      ...account,
      profile: nextProfile,
    },
  };
}

export async function loginWithFirebaseEmail(
  email: string,
  password: string,
  keepLoggedIn: boolean
): Promise<{ firebaseUser: FirebaseUser; profile: UserProfile | null }> {
  await setPersistence(
    auth,
    keepLoggedIn ? browserLocalPersistence : browserSessionPersistence
  ).catch(() => {});

  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  const profile = await fetchUserProfileFromFirestore(cred.user.uid);
  return { firebaseUser: cred.user, profile };
}

export async function sendFirebasePasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function fetchUserProfileFromFirestore(
  uid: string
): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      id: String(data.id || uid),
      loginId: String(data.loginId || ''),
      name: String(data.name || ''),
      email: String(data.email || ''),
      experienceLevel: (data.experienceLevel as UserProfile['experienceLevel']) || '초보자',
      medicalConditions: Array.isArray(data.medicalConditions)
        ? (data.medicalConditions as string[])
        : ['없음'],
      medicalNote:
        typeof data.medicalNote === 'string' ? data.medicalNote : undefined,
      painAreas: Array.isArray(data.painAreas)
        ? (data.painAreas as string[])
        : ['해당 없음'],
      focusAreas: Array.isArray(data.focusAreas)
        ? (data.focusAreas as UserProfile['focusAreas'])
        : ['전신 순환'],
      goals: Array.isArray(data.goals) ? (data.goals as string[]) : ['힐링'],
      flexibilityLevel: String(data.flexibilityLevel || '보통'),
      weeklyFrequency: String(data.weeklyFrequency || '주 3~4회'),
      preferredIntensity: String(data.preferredIntensity || '부드러운 움직임'),
      availableEquipment: Array.isArray(data.availableEquipment)
        ? (data.availableEquipment as string[])
        : ['요가 매트'],
      ageGroup: String(data.ageGroup || '30대'),
      precautions:
        typeof data.precautions === 'string' ? data.precautions : undefined,
      healthConsentAgreed: Boolean(data.healthConsentAgreed),
      healthConsentAt:
        typeof data.healthConsentAt === 'string'
          ? data.healthConsentAt
          : undefined,
      preferredMinutes:
        (data.preferredMinutes as UserProfile['preferredMinutes']) || 15,
      weeklyTargetDays: Number(data.weeklyTargetDays) || 3,
      voiceGuideEnabled: Boolean(data.voiceGuideEnabled),
      reminderEnabled: Boolean(data.reminderEnabled),
      reminderTime: String(data.reminderTime || '21:00'),
      fontSizePreference:
        (data.fontSizePreference as UserProfile['fontSizePreference']) ||
        'normal',
      cameraEnabled:
        typeof data.cameraEnabled === 'boolean' ? data.cameraEnabled : true,
      saveVideoEnabled:
        typeof data.saveVideoEnabled === 'boolean' ? data.saveVideoEnabled : true,
      dataSource: data.dataSource === 'demo' ? 'demo' : 'session',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function syncUserProfileToFirestore(
  profile: UserProfile
): Promise<void> {
  const currentUid = auth.currentUser?.uid;
  if (!currentUid || currentUid !== profile.id) return;

  const userRef = doc(db, 'users', currentUid);
  const path = `users/${currentUid}`;
  const sanitized = sanitizeUserProfilePayload(profile, currentUid);

  try {
    const existingSnap = await getDoc(userRef);
    if (!existingSnap.exists()) {
      await setDoc(userRef, {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const {
        id: _omitId,
        loginId: _omitLoginId,
        healthConsentAgreed: _omitConsent,
        healthConsentAt: _omitConsentAt,
        dataSource: _omitSource,
        ...mutableFields
      } = sanitized;
      await updateDoc(userRef, {
        ...mutableFields,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncDailyLogToFirestore(
  logDoc: DailyLogDocument
): Promise<void> {
  const currentUid = auth.currentUser?.uid;
  if (!currentUid || currentUid !== logDoc.userId) return;

  const docRef = doc(db, 'users', currentUid, 'dailyLogs', logDoc.kstDate);
  const path = `users/${currentUid}/dailyLogs/${logDoc.kstDate}`;
  const sanitized = sanitizeDailyLogPayload(logDoc, currentUid);

  try {
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      await setDoc(docRef, {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const {
        docId: _omitDocId,
        userId: _omitUserId,
        kstDate: _omitKstDate,
        dataSource: _omitSource,
        ...mutableFields
      } = sanitized;
      await updateDoc(docRef, {
        ...mutableFields,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncPracticeRecordToFirestore(
  userId: string,
  record: PracticeRecord
): Promise<void> {
  const currentUid = auth.currentUser?.uid;
  if (!currentUid || currentUid !== userId) return;

  const docRef = doc(db, 'users', currentUid, 'practiceRecords', record.id);
  const path = `users/${currentUid}/practiceRecords/${record.id}`;
  const sanitized = sanitizePracticeRecordPayload(record, currentUid);

  try {
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      await setDoc(docRef, {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        summaryNote: sanitized.summaryNote,
        ...(sanitized.goodPointsSummary !== undefined
          ? { goodPointsSummary: sanitized.goodPointsSummary }
          : {}),
        ...(sanitized.improvementSummary !== undefined
          ? { improvementSummary: sanitized.improvementSummary }
          : {}),
        ...(sanitized.score !== undefined ? { score: sanitized.score } : {}),
        ...(sanitized.recordedItems !== undefined
          ? { recordedItems: sanitized.recordedItems }
          : {}),
        ...(sanitized.feedbackReport !== undefined
          ? { feedbackReport: sanitized.feedbackReport }
          : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserDailyLogsFromFirestore(
  uid: string
): Promise<DailyLogDocument[]> {
  const path = `users/${uid}/dailyLogs`;
  try {
    const q = query(
      collection(db, 'users', uid, 'dailyLogs'),
      where('userId', '==', uid)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as DailyLogDocument;
      return {
        docId: data.docId,
        userId: data.userId,
        kstDate: data.kstDate,
        attended: Boolean(data.attended),
        attendedAt: data.attendedAt,
        workoutCompleted: Boolean(data.workoutCompleted),
        workoutTitle: data.workoutTitle,
        workoutMinutes: data.workoutMinutes,
        condition: data.condition,
        dataSource: data.dataSource === 'demo' ? 'demo' : 'session',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadUserPracticeRecordsFromFirestore(
  uid: string
): Promise<PracticeRecord[]> {
  const path = `users/${uid}/practiceRecords`;
  try {
    const q = query(
      collection(db, 'users', uid, 'practiceRecords'),
      where('userId', '==', uid)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => {
      const data = d.data() as PracticeRecord;
      return {
        id: data.id,
        sessionId: data.sessionId,
        dateLabel: data.dateLabel,
        isoDate: data.isoDate,
        completedTimeLabel: data.completedTimeLabel,
        routineTitle: data.routineTitle,
        poseName: data.poseName,
        durationMinutes: data.durationMinutes,
        actualDurationSec: data.actualDurationSec,
        type: data.type,
        summaryNote: data.summaryNote,
        goodPointsSummary: data.goodPointsSummary,
        improvementSummary: data.improvementSummary,
        poseCount: data.poseCount,
        score: data.score,
        recordedItems: data.recordedItems,
        feedbackReport: data.feedbackReport,
        dataSource: data.dataSource === 'demo' ? 'demo' : 'session',
      } as PracticeRecord;
    });
    return list.sort((a, b) => b.isoDate.localeCompare(a.isoDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deletePracticeRecordsFromFirestore(
  uid: string
): Promise<void> {
  const currentUid = auth.currentUser?.uid;
  if (!currentUid || currentUid !== uid) return;

  const recordsPath = `users/${uid}/practiceRecords`;
  try {
    const q = query(
      collection(db, 'users', uid, 'practiceRecords'),
      where('userId', '==', uid)
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      await deleteDoc(doc(db, 'users', uid, 'practiceRecords', d.id));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, recordsPath);
  }

  const logsPath = `users/${uid}/dailyLogs`;
  try {
    const qLogs = query(
      collection(db, 'users', uid, 'dailyLogs'),
      where('userId', '==', uid)
    );
    const snapLogs = await getDocs(qLogs);
    for (const d of snapLogs.docs) {
      await updateDoc(doc(db, 'users', uid, 'dailyLogs', d.id), {
        workoutCompleted: false,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, logsPath);
  }
}

export async function deleteAccountFromFirebase(
  profile: UserProfile
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== profile.id) return;
  const uid = currentUser.uid;

  try {
    const qRecs = query(
      collection(db, 'users', uid, 'practiceRecords'),
      where('userId', '==', uid)
    );
    const recsSnap = await getDocs(qRecs);
    for (const d of recsSnap.docs) {
      await deleteDoc(doc(db, 'users', uid, 'practiceRecords', d.id));
    }

    const qLogs = query(
      collection(db, 'users', uid, 'dailyLogs'),
      where('userId', '==', uid)
    );
    const logsSnap = await getDocs(qLogs);
    for (const d of logsSnap.docs) {
      await deleteDoc(doc(db, 'users', uid, 'dailyLogs', d.id));
    }

    if (profile.loginId) {
      await deleteDoc(
        doc(db, 'usernames', profile.loginId.trim().toLowerCase())
      ).catch(() => {});
    }

    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }

  await deleteUser(currentUser);
}
