import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { verifyFirebaseRequestAuth } from './server/firebaseAuth.ts';
import {
  handlePoseAnalyze,
  handleRoutineRecommend,
} from './server/geminiService.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '5mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.post('/api/routine/recommend', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const authResult = await verifyFirebaseRequestAuth(req.headers.authorization);
    if (authResult.ok === false) {
      return res.status(authResult.status).json({ error: authResult.error });
    }
    const result = await handleRoutineRecommend(req.body, authResult.uid);
    return res.status(result.status).json(result.payload);
  });

  app.post('/api/pose/analyze', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const authResult = await verifyFirebaseRequestAuth(req.headers.authorization);
    if (authResult.ok === false) {
      return res.status(authResult.status).json({ error: authResult.error });
    }
    const result = await handlePoseAnalyze(req.body, authResult.uid);
    return res.status(result.status).json(result.payload);
  });

  const publicMediapipeDir = path.resolve(__dirname, 'public/mediapipe');
  if (fs.existsSync(publicMediapipeDir)) {
    app.use(
      '/mediapipe',
      express.static(publicMediapipeDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.wasm')) {
            res.setHeader('Content-Type', 'application/wasm');
          } else if (filePath.endsWith('.task')) {
            res.setHeader('Content-Type', 'application/octet-stream');
          }
        },
      })
    );
  }

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const publicVideosDir = path.resolve(__dirname, 'public/videos');
    if (fs.existsSync(publicVideosDir)) {
      app.use('/videos', express.static(publicVideosDir));
    }
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Moment Shanti server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
