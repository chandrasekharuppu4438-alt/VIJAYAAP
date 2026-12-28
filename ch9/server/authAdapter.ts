import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { AuthenticatedPrincipal } from '../contracts/unifiedContracts.ts';

export const FIREBASE_PROJECT_ID = 'protean-cairn-24flp';
export const BOOTSTRAPPED_ADMIN_EMAIL = 'chandrasekharuppu4438@gmail.com';
const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

export type FirebaseTokenVerifier = (idToken: string) => Promise<AuthenticatedPrincipal>;

export interface AuthenticatedRequest extends Request {
  principal?: AuthenticatedPrincipal;
}

interface CertCache {
  certs: Record<string, string>;
  expiresAtMs: number;
}

let cachedCerts: CertCache | null = null;

function decodeBase64Url(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

async function fetchFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && cachedCerts.expiresAtMs > now) {
    return cachedCerts.certs;
  }
  const resp = await fetch(FIREBASE_CERTS_URL, {
    headers: { Accept: 'application/json' },
  });
  if (!resp.ok) {
    throw new Error(`Unable to fetch Firebase public certificates (HTTP ${resp.status})`);
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') ?? '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = {
    certs,
    expiresAtMs: now + Math.max(60, maxAgeSec) * 1000,
  };
  return certs;
}

/**
 * Cryptographically verifies a Firebase Auth RS256 ID token against Google's official
 * X.509 certificates for project `protean-cairn-24flp` without requiring Firebase Admin IAM.
 */
export async function verifyFirebaseIdToken(idToken: string): Promise<AuthenticatedPrincipal> {
  const trimmed = idToken.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase ID token.');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
    role?: string;
    admin?: boolean;
  };

  try {
    header = JSON.parse(decodeBase64Url(headerB64).toString('utf8'));
    payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf8'));
  } catch {
    throw new Error('Invalid Firebase ID token encoding.');
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported Firebase token signing algorithm.');
  }

  const certs = await fetchFirebasePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Unknown Firebase signing key identifier.');
  }

  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
  const signature = decodeBase64Url(signatureB64);
  const signatureValid = crypto.verify('RSA-SHA256', signingInput, certPem, signature);
  if (!signatureValid) {
    throw new Error('Firebase ID token signature verification failed.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;

  if (payload.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Firebase ID token audience mismatch.');
  }
  if (payload.iss !== expectedIssuer) {
    throw new Error('Firebase ID token issuer mismatch.');
  }
  if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128) {
    throw new Error('Firebase ID token subject missing.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Firebase ID token has expired.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Firebase ID token issued-at timestamp is invalid.');
  }
  if (payload.email_verified !== true || !payload.email) {
    throw new Error('Verified email address is required for VIJAYAAP access.');
  }

  const emailLower = payload.email.toLowerCase();
  const isAdmin =
    emailLower === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() ||
    payload.admin === true ||
    payload.role === 'admin';

  return {
    uid: payload.sub,
    email: payload.email,
    emailVerified: true,
    role: isAdmin ? 'admin' : 'analyst',
    displayName: payload.name || payload.email,
    authMode: 'firebase_id_token',
  };
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

/**
 * Rejects forged or malformed Authorization headers even on read-only endpoints,
 * while permitting anonymous read-only requests when no Authorization header is sent.
 */
export function createOptionalPrincipalMiddleware(
  verifier: FirebaseTokenVerifier = verifyFirebaseIdToken
) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      next();
      return;
    }
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({
        error: 'Invalid Authorization header format. Expected Bearer <Firebase ID token>.',
      });
      return;
    }
    try {
      req.principal = await verifier(token);
      next();
    } catch {
      res.status(401).json({
        error: 'Firebase authentication token is invalid, expired, or unverified.',
      });
    }
  };
}

/**
 * Enforces verified Firebase Authentication and strict Admin/Analyst RBAC.
 * Never bypasses authentication.
 */
export function createRoleGuard(
  allowedRoles: Array<'admin' | 'analyst'>,
  verifier: FirebaseTokenVerifier = verifyFirebaseIdToken
) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    let principal = req.principal;
    if (!principal) {
      const token = extractBearerToken(req);
      if (!token) {
        res.status(401).json({
          error: 'Authentication required. Sign in with a verified Google account to access this VIJAYAAP endpoint.',
        });
        return;
      }
      try {
        principal = await verifier(token);
        req.principal = principal;
      } catch {
        res.status(401).json({
          error: 'Firebase authentication token is invalid, expired, or unverified.',
        });
        return;
      }
    }

    if (!principal.emailVerified) {
      res.status(403).json({
        error: 'Email verification is required for VIJAYAAP enterprise operations.',
      });
      return;
    }

    if (!allowedRoles.includes(principal.role)) {
      res.status(403).json({
        error: `Insufficient role permissions. Required role: ${allowedRoles.join(' or ')}.`,
      });
      return;
    }

    next();
  };
}
