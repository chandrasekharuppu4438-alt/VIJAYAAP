import 'dotenv/config';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp as createOriginalCh1to5App } from '../../server.ts';
import { createUnifiedV2Router } from './v2Router.ts';
import type { FirebaseTokenVerifier } from './authAdapter.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface UnifiedServerOptions {
  workspaceRoot?: string;
  aiTimeoutMs?: number;
  v2RateLimitMax?: number;
  v2AiRateLimitMax?: number;
  tokenVerifier?: FirebaseTokenVerifier;
  env?: NodeJS.ProcessEnv;
}

/**
 * Resolves strict CORS allowlist.
 * In production (NODE_ENV=production), localhost origins are automatically excluded.
 */
export function resolveUnifiedAllowedOrigins(env: NodeJS.ProcessEnv = process.env): Set<string> {
  const isProd = env.NODE_ENV === 'production';
  const origins = new Set<string>();
  const rawList = [
    env.CH9_ALLOWED_ORIGINS,
    env.CH7_ALLOWED_ORIGINS,
    env.ALLOWED_ORIGINS,
    env.APP_URL,
  ]
    .filter((v): v is string => Boolean(v && v.trim().length > 0))
    .join(',');

  for (const candidate of rawList.split(',')) {
    const trimmed = candidate.trim().replace(/\/+$/, '');
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        origins.add(parsed.origin);
      }
    } catch {
      // ignore invalid origin entries
    }
  }

  if (!isProd) {
    origins.add('http://localhost:3000');
    origins.add('http://127.0.0.1:3000');
    origins.add('http://localhost:3090');
    origins.add('http://127.0.0.1:3090');
    origins.add('http://localhost:5173');
  }

  return origins;
}

/**
 * Creates the Unified VIJAYAAP Enterprise Release Candidate Express application.
 *
 * Non-destructive composition:
 * - Mounts hardened versioned `/api/v2/*` routes backed by Chapter 6–8 official data & AI engines.
 * - Delegates all `/api/v1/*` routes verbatim to the unmodified original Chapters 1–5 `createApp()`.
 * - Serves `/ch9/dist/` unified SPA bundle when present, with strict `/api` JSON 404 isolation.
 */
export function createUnifiedApp(options: UnifiedServerOptions = {}): {
  app: Express;
  v2: ReturnType<typeof createUnifiedV2Router>;
  allowedOrigins: Set<string>;
} {
  const workspaceRoot = options.workspaceRoot ?? path.resolve(__dirname, '../..');
  const env = options.env ?? process.env;
  const allowedOrigins = resolveUnifiedAllowedOrigins(env);

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginEmbedderPolicy: false,
    })
  );

  app.use(
    '/api',
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '64kb' }));

  const v2GeneralLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: options.v2RateLimitMax ?? 180,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many unified v2 API requests. Please retry after a short pause.' },
  });

  const v2AiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: options.v2AiRateLimitMax ?? 25,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Unified AI workflow rate limit reached. Please retry shortly.' },
  });

  const v2 = createUnifiedV2Router({
    workspaceRoot,
    aiTimeoutMs: options.aiTimeoutMs,
    tokenVerifier: options.tokenVerifier,
  });

  app.use('/api/v2', v2GeneralLimiter);
  app.use('/api/v2/ai/tasks', v2AiLimiter);
  app.use('/api/v2', v2.router);

  // Delegate all original /api/v1/* endpoints verbatim to frozen Chapters 1–5 Express app
  const originalV1App = createOriginalCh1to5App({
    aiTimeoutMs: options.aiTimeoutMs,
  });
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/v1')) {
      originalV1App(req, res, next);
      return;
    }
    next();
  });

  // Explicit JSON 404 for unknown /api/* paths
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Unified API endpoint not found.' });
  });

  // Serve compiled Unified Release Candidate frontend bundle (/ch9/dist)
  const distDir = path.resolve(workspaceRoot, 'ch9/dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Sanitized error handler (no raw stack traces)
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (
      err instanceof SyntaxError &&
      'status' in err &&
      (err as { status?: number }).status === 400
    ) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    if (
      err &&
      typeof err === 'object' &&
      'type' in err &&
      (err as { type?: string }).type === 'entity.too.large'
    ) {
      res.status(413).json({ error: 'Request payload exceeds the 64 KB limit.' });
      return;
    }
    if (!res.headersSent) {
      res.status(500).json({ error: 'An unexpected unified server error occurred.' });
    }
  });

  return { app, v2, allowedOrigins };
}

const isDirectExecution =
  typeof process.argv[1] === 'string' && path.resolve(process.argv[1]) === __filename;

if (isDirectExecution) {
  const port = Number(process.env.CH9_PORT || 3090);
  const { app } = createUnifiedApp();
  const server = app.listen(port, '127.0.0.1', () => {
    console.log(
      `VIJAYAAP Unified Enterprise Release Candidate (Ch. 9) listening on http://127.0.0.1:${port}`
    );
  });

  let closing = false;
  const shutdown = (signal: string) => {
    if (closing) return;
    closing = true;
    console.log(`[ch9-server] Received ${signal}; closing gracefully.`);
    server.close(() => process.exit(0));
  };
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}
