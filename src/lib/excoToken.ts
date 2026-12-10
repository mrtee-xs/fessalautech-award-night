import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const EXCO_COOKIE_NAME = 'fessa_exco_session';
export const EXCO_SESSION_TTL_MS = 24 * 60 * 60 * 1000;

function sha256(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

function getSessionSecret(): string {
  const explicit = process.env.EXCO_SESSION_SECRET?.trim();
  if (explicit) return explicit;

  const excoPassword = process.env.EXCO_PASSWORD?.trim() || '';
  const supabaseKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    'fessa-2026';

  return createHash('sha256')
    .update(`${excoPassword}:${supabaseKey}:fessa-award-night`, 'utf8')
    .digest('hex');
}

export function isExcoPasswordConfigured(): boolean {
  return Boolean(process.env.EXCO_PASSWORD && process.env.EXCO_PASSWORD.trim().length > 0);
}

export function verifyExcoPassword(candidate: string): boolean {
  const expected = process.env.EXCO_PASSWORD?.trim();
  if (!expected || !candidate) return false;

  const expectedDigest = sha256(expected);
  const candidateDigest = sha256(candidate.trim());
  return timingSafeEqual(expectedDigest, candidateDigest);
}

export function createExcoSessionToken(nowMs?: number): string {
  const currentMs = nowMs ?? Date.now();
  const payload = Buffer.from(
    JSON.stringify({
      role: 'exco',
      exp: currentMs + EXCO_SESSION_TTL_MS,
    }),
    'utf8'
  ).toString('base64url');

  const sig = createHmac('sha256', getSessionSecret()).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

export function verifyExcoSessionToken(token: string | undefined, nowMs?: number): boolean {
  if (!token || !isExcoPasswordConfigured()) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;

  const [payloadB64, sigHex] = parts;
  if (!payloadB64 || !sigHex) return false;

  const expectedSigHex = createHmac('sha256', getSessionSecret()).update(payloadB64).digest('hex');
  const expectedBuf = Buffer.from(expectedSigHex, 'utf8');
  const actualBuf = Buffer.from(sigHex, 'utf8');

  if (expectedBuf.length !== actualBuf.length || !timingSafeEqual(expectedBuf, actualBuf)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    const currentMs = nowMs ?? Date.now();
    return parsed.role === 'exco' && typeof parsed.exp === 'number' && parsed.exp > currentMs;
  } catch {
    return false;
  }
}

export function isHttpsRequest(request: Request): boolean {
  const forwardedProto = request.headers.get('x-forwarded-proto');
  if (forwardedProto) {
    return forwardedProto.split(',')[0].trim() === 'https';
  }
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return process.env.NODE_ENV === 'production';
  }
}

export function getExcoCookieOptions(secure = process.env.NODE_ENV === 'production') {
  return {
    name: EXCO_COOKIE_NAME,
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    secure,
    maxAge: EXCO_SESSION_TTL_MS / 1000,
  };
}
