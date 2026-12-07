import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { buildAppTutorialVideo } from './src/server/appTutorialsBuilder';
import { buildCoachTutorialVideo } from './src/server/coachTutorialBuilder';
import { buildGestionTutorialVideo } from './src/server/gestionTutorialBuilder';
import { buildScannerTutorialVideo } from './src/server/scannerTutorialBuilder';
import { buildSetupTutorialVideo } from './src/server/setupTutorialBuilder';
import { buildNarratedSpotVideo } from './src/server/spotAudioBuilder';
import { buildToroPromoVideo } from './src/server/toroPromoVideoBuilder';
import {
  TORO_PROMO_VIDEO_META_FILE,
  TORO_PROMO_VIDEO_MP4_FILE,
  TORO_PROMO_VIDEO_POSTER_FILE,
  TORO_PROMO_VIDEO_WEBM_FILE,
} from './src/utils/zoneSignageCatalog';
import {
  getPublicPushConfig,
  handleSendPushRequest,
  type SendPushRequestBody,
} from './src/server/webPushHandler';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), payment=(), usb=(), camera=(self), microphone=(self)');
    next();
  });
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/push/public-key', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(getPublicPushConfig());
  });

  app.post('/api/push/send', async (req, res) => {
    const result = await handleSendPushRequest({
      authHeader: typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined,
      body: (req.body || {}) as SendPushRequestBody,
    });
    res.status(result.status).json(result.payload);
  });

  app.get('/api/spot/status', (_req, res) => {
    const videoPath = path.join(__dirname, 'public', 'dossier', 'Video-Demo-Movil-FitnessDreams.webm');
    const setupVideoPath = path.join(
      __dirname,
      'public',
      'dossier',
      'Video-Tutorial-Conexion-PC-y-Movil-Lector-QR.webm'
    );
    const coachVideoPath = path.join(
      __dirname,
      'public',
      'dossier',
      'Video-Tutorial-Coach-Rutina-Movil-Enceladus.webm'
    );
    res.json({
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
      videoExists: fs.existsSync(videoPath),
      videoSizeBytes: fs.existsSync(videoPath) ? fs.statSync(videoPath).size : 0,
      setupVideoExists: fs.existsSync(setupVideoPath),
      setupVideoSizeBytes: fs.existsSync(setupVideoPath) ? fs.statSync(setupVideoPath).size : 0,
      coachVideoExists: fs.existsSync(coachVideoPath),
      coachVideoSizeBytes: fs.existsSync(coachVideoPath) ? fs.statSync(coachVideoPath).size : 0,
    });
  });

  app.post('/api/spot/build-audio-video', async (req, res) => {
    try {
      const requestedVoice = req.body?.voice === 'Erinome' ? 'Erinome' : 'Enceladus';
      const forceRegenerate = Boolean(req.body?.forceRegenerate);
      const result = await buildNarratedSpotVideo(__dirname, requestedVoice, forceRegenerate);
      res.json({ ok: true, ...result });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      res.status(500).json({ ok: false, error: message });
    }
  });

  app.post('/api/setup-video/build', async (req, res) => {
    try {
      const forceRegenerate = Boolean(req.body?.forceRegenerate);
      const result = await buildSetupTutorialVideo(__dirname, forceRegenerate);
      res.json({ ok: true, ...result });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      res.status(500).json({ ok: false, error: message });
    }
  });

  app.post('/api/coach-video/build', async (req, res) => {
    try {
      const forceRegenerate = Boolean(req.body?.forceRegenerate);
      const result = await buildCoachTutorialVideo(__dirname, forceRegenerate);
      res.json({ ok: true, ...result });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      res.status(500).json({ ok: false, error: message });
    }
  });

  app.post('/api/gestion-video/build', async (req, res) => {
    try {
      const forceRegenerate = Boolean(req.body?.forceRegenerate);
      const result = await buildGestionTutorialVideo(__dirname, forceRegenerate);
      res.json({ ok: true, ...result });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      res.status(500).json({ ok: false, error: message });
    }
  });

  app.post('/api/scanner-video/build', async (req, res) => {
    try {
      const forceRegenerate = Boolean(req.body?.forceRegenerate);
      const result = await buildScannerTutorialVideo(__dirname, forceRegenerate);
      res.json({ ok: true, ...result });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      res.status(500).json({ ok: false, error: message });
    }
  });

  app.get('/api/promo-video/status', (_req, res) => {
    const dossierDir = path.join(__dirname, 'public', 'dossier');
    const mp4File = path.join(dossierDir, TORO_PROMO_VIDEO_MP4_FILE);
    const webmFile = path.join(dossierDir, TORO_PROMO_VIDEO_WEBM_FILE);
    const posterFile = path.join(dossierDir, TORO_PROMO_VIDEO_POSTER_FILE);
    const metaFile = path.join(dossierDir, TORO_PROMO_VIDEO_META_FILE);
    let meta: Record<string, unknown> | null = null;
    if (fs.existsSync(metaFile)) {
      try {
        meta = JSON.parse(fs.readFileSync(metaFile, 'utf8')) as Record<string, unknown>;
      } catch {
        meta = null;
      }
    }
    res.json({
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
      mp4Exists: fs.existsSync(mp4File),
      mp4SizeBytes: fs.existsSync(mp4File) ? fs.statSync(mp4File).size : 0,
      webmExists: fs.existsSync(webmFile),
      webmSizeBytes: fs.existsSync(webmFile) ? fs.statSync(webmFile).size : 0,
      posterExists: fs.existsSync(posterFile),
      mp4Url: `/dossier/${TORO_PROMO_VIDEO_MP4_FILE}`,
      webmUrl: `/dossier/${TORO_PROMO_VIDEO_WEBM_FILE}`,
      posterUrl: `/dossier/${TORO_PROMO_VIDEO_POSTER_FILE}`,
      meta,
    });
  });

  app.post('/api/promo-video/build', async (req, res) => {
    try {
      const forceRegenerate = Boolean(req.body?.forceRegenerate);
      const result = await buildToroPromoVideo(__dirname, forceRegenerate);
      res.json({ ok: true, ...result });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      res.status(500).json({ ok: false, error: message });
    }
  });

  app.post('/api/app-tutorials/build', async (req, res) => {
    try {
      const rawKey = req.body?.appKey;
      if (rawKey === 'gestion') {
        const forceRegenerate = Boolean(req.body?.forceRegenerate);
        const result = await buildGestionTutorialVideo(__dirname, forceRegenerate);
        res.json({ ok: true, ...result });
        return;
      }
      if (rawKey === 'lector-qr') {
        const forceRegenerate = Boolean(req.body?.forceRegenerate);
        const result = await buildScannerTutorialVideo(__dirname, forceRegenerate);
        res.json({ ok: true, ...result });
        return;
      }
      if (rawKey !== 'socio' && rawKey !== 'coach' && rawKey !== 'direccion') {
        res.status(400).json({
          ok: false,
          error: 'appKey inválido (usa socio, coach, direccion, gestion o lector-qr).',
        });
        return;
      }
      const forceRegenerate = Boolean(req.body?.forceRegenerate);
      const result = await buildAppTutorialVideo(__dirname, rawKey, forceRegenerate);
      res.json({ ok: true, ...result });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      res.status(500).json({ ok: false, error: message });
    }
  });

  // Alias legacy scanner video URL to the new Enceladus video so unrefreshed tabs/PWAs never hit SPA 404 HTML
  app.get('/dossier/Video-Instalacion-Lector-QR-Tera-HW0001.webm', (req, res) => {
    const filePath = path.join(
      __dirname,
      'public',
      'dossier',
      'Video-Instalacion-Lector-QR-Tera-HW0001-Enceladus.webm'
    );
    if (req.query.download === '1') {
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="Video-Instalacion-Lector-QR-Tera-HW0001-Enceladus.webm"'
      );
    }
    res.sendFile(filePath);
  });

  // Always serve /dossier directly with proper MIME types, byte-range streaming, and optional attachment download
  app.use('/dossier', (req, res, next) => {
    if (req.query.download === '1') {
      const safeBase = path.basename(req.path || '').replace(/[^a-zA-Z0-9._-]/g, '');
      if (safeBase) {
        res.setHeader('Content-Disposition', `attachment; filename="${safeBase}"`);
      }
    }
    next();
  });
  app.use('/dossier', express.static(path.join(__dirname, 'public', 'dossier')));

  if (process.env.NODE_ENV !== 'production') {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: hmrDisabled ? false : undefined,
      },
      appType: 'spa',
    });

    if (hmrDisabled) {
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(`const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay extends HTMLElement {}
`);
      });
    }

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`FitnessDreams server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
