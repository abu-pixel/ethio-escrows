import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import type { UserRecord, UserRole } from './types.ts';
import { getIdempotencyRecord, saveIdempotencyRecord } from './store.ts';

// Ephemeral fallback in memory if ETHIO_ESCROW_JWT_SECRET is not provided in env
const RUNTIME_JWT_SECRET =
  process.env.ETHIO_ESCROW_JWT_SECRET && process.env.ETHIO_ESCROW_JWT_SECRET.length >= 32
    ? process.env.ETHIO_ESCROW_JWT_SECRET
    : crypto.randomBytes(32).toString('hex');

const RUNTIME_WEBHOOK_SECRET =
  process.env.ETHIO_ESCROW_WEBHOOK_SECRET || crypto.randomBytes(32).toString('hex');

export interface AuthTokenPayload {
  userId: string;
  role: UserRole;
  kycTier: 0 | 1 | 2;
  exp: number;
}

export interface AuthedRequest extends Request {
  user?: AuthTokenPayload;
}

export const globalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Rate limit exceeded. Please retry shortly.' },
});

export const authRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please wait 60 seconds.' },
});

export const financialRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many financial mutations. Please wait 60 seconds.' },
});

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const pad = input.length % 4 === 0 ? '' : '='.repeat(4 - (input.length % 4));
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/') + pad;
  return Buffer.from(normalized, 'base64').toString('utf8');
}

export function signAuthToken(user: UserRecord): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadObj: AuthTokenPayload = {
    userId: user.id,
    role: user.role,
    kycTier: user.kycTier,
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 12, // 12h expiry
  };
  const payload = base64UrlEncode(JSON.stringify(payloadObj));
  const sig = base64UrlEncode(
    crypto.createHmac('sha256', RUNTIME_JWT_SECRET).update(`${header}.${payload}`).digest()
  );
  return `${header}.${payload}.${sig}`;
}

export function verifyAuthToken(token: string): AuthTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', RUNTIME_JWT_SECRET).update(`${header}.${payload}`).digest()
  );
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(base64UrlDecode(payload)) as AuthTokenPayload;
    if (!decoded.userId || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyAuthToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Session expired or invalid token.' });
  }
  req.user = payload;
  next();
}

export async function idempotencyGuard(req: AuthedRequest, res: Response, next: NextFunction) {
  const key = req.headers['idempotency-key'];
  if (typeof key !== 'string' || key.length < 16 || key.length > 128) {
    return res.status(400).json({ error: 'Valid Idempotency-Key header (16-128 chars) is required.' });
  }

  const userId = req.user?.userId || 'anon';
  const existing = getIdempotencyRecord(key);
  if (existing) {
    if (existing.userId !== userId || existing.endpoint !== req.originalUrl) {
      return res.status(409).json({ error: 'Idempotency-Key conflict with different request.' });
    }
    return res.status(existing.responseCode).json(existing.responseBody);
  }

  const originalJson = res.json.bind(res);
  res.json = ((body: unknown) => {
    if (res.statusCode >= 200 && res.statusCode < 500) {
      saveIdempotencyRecord({
        key,
        userId,
        endpoint: req.originalUrl,
        responseCode: res.statusCode,
        responseBody: body,
        createdAt: new Date().toISOString(),
      }).catch(() => undefined);
    }
    return originalJson(body);
  }) as typeof res.json;

  next();
}

export function computeCanonicalTermsHash(input: {
  title: string;
  nicheCategory: string;
  terms: Record<string, string>;
  currency: string;
  amount: number;
  buyerId: string;
  sellerId: string;
}): string {
  const sortedTerms = Object.keys(input.terms)
    .sort()
    .reduce<Record<string, string>>((acc, k) => {
      acc[k] = input.terms[k];
      return acc;
    }, {});

  const canonical = JSON.stringify({
    amount: input.amount.toFixed(8),
    buyerId: input.buyerId,
    currency: input.currency,
    nicheCategory: input.nicheCategory,
    sellerId: input.sellerId,
    terms: sortedTerms,
    title: input.title,
  });

  return '0x' + crypto.createHash('sha256').update(canonical).digest('hex');
}

export function verifyWebhookHmac(rawPayload: string, signatureHex: string): boolean {
  const cleanSig = signatureHex.trim().replace(/^sha256=/i, '');
  const expected = crypto
    .createHmac('sha256', RUNTIME_WEBHOOK_SECRET)
    .update(rawPayload)
    .digest('hex');
  const a = Buffer.from(cleanSig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifyWebhookSharedSecret(candidateSecret: string): boolean {
  const trimmed = candidateSecret.trim();
  if (!trimmed) return false;
  const a = crypto.createHash('sha256').update(trimmed).digest();
  const b = crypto.createHash('sha256').update(RUNTIME_WEBHOOK_SECRET).digest();
  return crypto.timingSafeEqual(a, b);
}

export function generateDemoTxHash(): string {
  return '0x' + crypto.randomBytes(32).toString('hex');
}

export function generateWalletAddress(): string {
  return '0x' + crypto.randomBytes(20).toString('hex');
}
