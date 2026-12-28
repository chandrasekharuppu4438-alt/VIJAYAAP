import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { createCh7Router } from '../api/ch7Router';

export interface Ch7ServerOptions {
  allowedOrigins?: string[];
  rateLimitMax?: number;
  rateLimitWindowMs?: number;
  aiTimeoutMs?: number;
  isProduction?: boolean;
}

export function resolveCh7AllowedOrigins(options?: Ch7ServerOptions): string[] {
  const isProd = options?.isProduction ?? process.env.NODE_ENV === 'production';
  const configured = new Set<string>();

  if (options?.allowedOrigins) {
    for (const o of options.allowedOrigins) {
      const trimmed = o.trim();
      if (trimmed) configured.add(trimmed);
    }
  }

  const rawMulti = process.env.CH7_ALLOWED_ORIGINS || '';
  for (const part of rawMulti.split(',')) {
    const trimmed = part.trim();
    if (trimmed) configured.add(trimmed);
  }

  if (process.env.CH7_ALLOWED_ORIGIN?.trim()) {
    configured.add(process.env.CH7_ALLOWED_ORIGIN.trim());
  }
  if (process.env.APP_URL?.trim()) {
    configured.add(process.env.APP_URL.trim());
  }

  // Only include localhost origins outside production
  if (!isProd) {
    configured.add('http://localhost:3070');
    configured.add('http://localhost:3000');
    configured.add('http://localhost:5173');
  }

  return [...configured];
}

export function createCh7ExpressApp(
  workspaceRoot: string = process.cwd(),
  options?: Ch7ServerOptions
): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    })
  );

  const allowedOrigins = resolveCh7AllowedOrigins(options);
  app.use(
    cors({
      origin(origin, callback) {
        // Allow same-origin / server-to-server requests without an Origin header
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      methods: ['GET', 'POST'],
      optionsSuccessStatus: 204,
    })
  );

  app.use(express.json({ limit: '512kb' }));

  const limiter = rateLimit({
    windowMs: options?.rateLimitWindowMs ?? 60 * 1000,
    max: options?.rateLimitMax ?? 180,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Rate limit exceeded. Please retry after one minute.' },
  });
  app.use('/api/ch7', limiter);

  const { router } = createCh7Router(workspaceRoot, {
    aiTimeoutMs: options?.aiTimeoutMs,
  });
  app.use('/api/ch7', router);

  // Serve built Chapter 7 standalone web bundle if present
  const ch7DistDir = path.resolve(workspaceRoot, 'ch7/dist');
  if (fs.existsSync(ch7DistDir)) {
    app.use(express.static(ch7DistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(ch7DistDir, 'index.html'));
    });
  }

  // Sanitized 404 for unknown API paths
  app.use('/api/ch7', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  // Sanitized Express error handler (payload size, malformed JSON, unexpected errors)
  app.use(
    (
      err: Error & { status?: number; type?: string },
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      if (err.type === 'entity.too.large' || err.status === 413) {
        res.status(413).json({ error: 'Request payload exceeds 512 KB limit' });
        return;
      }
      if (err instanceof SyntaxError && err.status === 400) {
        res.status(400).json({ error: 'Malformed JSON request body' });
        return;
      }
      res.status(500).json({ error: 'Internal server error' });
    }
  );

  return app;
}

// Only start HTTP listener when executed directly (never when imported by tests)
const isDirectRun =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  path.resolve(process.argv[1]).endsWith(path.join('ch7', 'server', 'ch7Server.ts'));

if (isDirectRun) {
  const port = Number(process.env.CH7_PORT || 3070);
  const host = process.env.CH7_HOST || '0.0.0.0';
  const app = createCh7ExpressApp(process.cwd());
  const server = app.listen(port, host, () => {
    console.log(`[VIJAYAAP Ch7] Isolated Decision-Support Server listening on http://${host}:${port}`);
  });

  const shutdown = () => {
    server.close(() => {
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}
