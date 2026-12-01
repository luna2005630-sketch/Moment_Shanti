import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveFirebaseProjectId(): string {
  const fromEnv = process.env.FIREBASE_PROJECT_ID?.trim();
  if (fromEnv) return fromEnv;

  const candidatePaths = [
    path.resolve(__dirname, '../firebase-applet-config.json'),
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
  ];

  for (const cfgPath of candidatePaths) {
    try {
      if (fs.existsSync(cfgPath)) {
        const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
          projectId?: string;
        };
        if (parsed.projectId?.trim()) {
          return parsed.projectId.trim();
        }
      }
    } catch {
      // Fallback below
    }
  }

  return 'sport-ai-makers-6a6ff';
}

function getFirebaseAdminApp(): App {
  if (getApps().length > 0) {
    return getApp();
  }
  const projectId = resolveFirebaseProjectId();
  return initializeApp({ projectId });
}

export type AuthVerifyResult =
  | { ok: true; uid: string; email: string | null }
  | { ok: false; status: number; error: string };

export async function verifyFirebaseRequestAuth(
  authorizationHeader?: string | string[]
): Promise<AuthVerifyResult> {
  const rawHeader = Array.isArray(authorizationHeader)
    ? authorizationHeader[0]
    : authorizationHeader;

  if (!rawHeader || typeof rawHeader !== 'string') {
    return {
      ok: false,
      status: 401,
      error:
        'AI 맞춤 루틴 및 자세 분석 기능은 Firebase 로그인 인증 후 이용할 수 있습니다.',
    };
  }

  const match = /^Bearer\s+(.+)$/i.exec(rawHeader.trim());
  const idToken = match?.[1]?.trim();

  if (!idToken) {
    return {
      ok: false,
      status: 401,
      error: '인증 토큰 형식이 올바르지 않습니다. 다시 로그인해 주세요.',
    };
  }

  try {
    const app = getFirebaseAdminApp();
    const decoded = await getAuth(app).verifyIdToken(idToken);
    if (!decoded.uid) {
      return {
        ok: false,
        status: 401,
        error: '사용자 인증 정보를 확인할 수 없습니다. 다시 로그인해 주세요.',
      };
    }
    return {
      ok: true,
      uid: decoded.uid,
      email: decoded.email ?? null,
    };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: string }).code)
        : '';

    if (code === 'auth/id-token-expired') {
      return {
        ok: false,
        status: 401,
        error: '로그인 인증이 만료되었습니다. 새로고침 후 다시 시도해 주세요.',
      };
    }

    return {
      ok: false,
      status: 401,
      error: '유효하지 않은 로그인 인증입니다. 다시 로그인한 뒤 시도해 주세요.',
    };
  }
}
