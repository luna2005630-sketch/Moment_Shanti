import { verifyFirebaseRequestAuth } from '../../server/firebaseAuth.ts';
import { handleRoutineRecommend } from '../../server/geminiService.ts';
import {
  applyApiSecurityHeaders,
  parseJsonBody,
  type ApiRequestLike,
  type ApiResponseLike,
} from '../../server/httpHelpers.ts';

export default async function handler(
  req: ApiRequestLike,
  res: ApiResponseLike
): Promise<void> {
  applyApiSecurityHeaders(res);

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    res.status(405).json({ error: 'POST 요청만 지원합니다.' });
    return;
  }

  const authResult = await verifyFirebaseRequestAuth(req.headers?.authorization);
  if (authResult.ok === false) {
    res.status(authResult.status).json({ error: authResult.error });
    return;
  }

  try {
    const body = await parseJsonBody(req);
    const result = await handleRoutineRecommend(body, authResult.uid);
    res.status(result.status).json(result.payload);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : '요청 본문을 읽을 수 없습니다.';
    res.status(400).json({ error: message });
  }
}
