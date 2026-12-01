const crypto = require('crypto');

const COOKIE_NAME = 'kira_disk_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_MS = 1000 * 60 * 3; // 3 minutes

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!password || !storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function parseCookies(cookieHeader = '') {
  const result = {};
  if (!cookieHeader) return result;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

function createAuthManager(store) {
  const loginAttempts = new Map(); // ip -> { count, lockedUntil }

  function getClientKey(req) {
    return (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown')
      .toString()
      .split(',')[0]
      .trim();
  }

  function checkRateLimit(req) {
    const key = getClientKey(req);
    const rec = loginAttempts.get(key);
    if (!rec) return { allowed: true };
    if (rec.lockedUntil && Date.now() < rec.lockedUntil) {
      const retryAfterSec = Math.ceil((rec.lockedUntil - Date.now()) / 1000);
      return { allowed: false, retryAfterSec };
    }
    if (rec.lockedUntil && Date.now() >= rec.lockedUntil) {
      loginAttempts.delete(key);
    }
    return { allowed: true };
  }

  function recordFailedAttempt(req) {
    const key = getClientKey(req);
    const rec = loginAttempts.get(key) || { count: 0, lockedUntil: 0 };
    rec.count += 1;
    if (rec.count >= MAX_LOGIN_ATTEMPTS) {
      rec.lockedUntil = Date.now() + LOCKOUT_MS;
    }
    loginAttempts.set(key, rec);
    return {
      remaining: Math.max(0, MAX_LOGIN_ATTEMPTS - rec.count),
      lockedUntil: rec.lockedUntil
    };
  }

  function clearAttempts(req) {
    loginAttempts.delete(getClientKey(req));
  }

  function getSecret() {
    if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
      return process.env.SESSION_SECRET;
    }
    return store.getSessionSecret();
  }

  function isPasswordProtected() {
    if (process.env.AUTH_PASSWORD && process.env.AUTH_PASSWORD.trim().length > 0) {
      return true;
    }
    return Boolean(store.getSettings().passwordHash);
  }

  function checkMasterPassword(password) {
    if (process.env.AUTH_PASSWORD && process.env.AUTH_PASSWORD.trim().length > 0) {
      const a = Buffer.from(String(password));
      const b = Buffer.from(process.env.AUTH_PASSWORD.trim());
      if (a.length !== b.length) return false;
      return crypto.timingSafeEqual(a, b);
    }
    const storedHash = store.getSettings().passwordHash;
    if (!storedHash) return true;
    return verifyPassword(password, storedHash);
  }

  function signToken(payloadObj) {
    const data = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
    const sig = crypto.createHmac('sha256', getSecret()).update(data).digest('base64url');
    return `${data}.${sig}`;
  }

  function verifyToken(token) {
    if (!token || typeof token !== 'string' || !token.includes('.')) return null;
    const [data, sig] = token.split('.');
    const expected = crypto.createHmac('sha256', getSecret()).update(data).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    try {
      const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
      if (payload.exp && Date.now() > payload.exp) return null;
      return payload;
    } catch {
      return null;
    }
  }

  function extractToken(req) {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7).trim();
    }
    if (req.query && typeof req.query.auth === 'string' && req.query.auth) {
      return req.query.auth;
    }
    const cookies = parseCookies(req.headers.cookie);
    return cookies[COOKIE_NAME] || null;
  }

  function isAuthenticated(req) {
    if (!isPasswordProtected()) return true;
    const token = extractToken(req);
    const payload = verifyToken(token);
    return Boolean(payload && payload.scope === 'owner');
  }

  function createSessionToken() {
    return signToken({ scope: 'owner', iat: Date.now(), exp: Date.now() + SESSION_TTL_MS });
  }

  function issueSessionCookie(res) {
    const token = createSessionToken();
    res.setHeader(
      'Set-Cookie',
      `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
    );
    return token;
  }

  function clearSessionCookie(res) {
    res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
  }

  function issueShareAccessToken(shareToken) {
    return signToken({ scope: 'share', shareToken, exp: Date.now() + 1000 * 60 * 60 * 12 });
  }

  function verifyShareAccessToken(accessToken, shareToken) {
    const payload = verifyToken(accessToken);
    return Boolean(payload && payload.scope === 'share' && payload.shareToken === shareToken);
  }

  function requireAuth(req, res, next) {
    if (isAuthenticated(req)) return next();
    return res.status(401).json({ error: 'Требуется авторизация', authRequired: true });
  }

  return {
    hashPassword,
    verifyPassword,
    isPasswordProtected,
    checkMasterPassword,
    checkRateLimit,
    recordFailedAttempt,
    clearAttempts,
    isAuthenticated,
    issueSessionCookie,
    clearSessionCookie,
    issueShareAccessToken,
    verifyShareAccessToken,
    requireAuth
  };
}

module.exports = {
  hashPassword,
  verifyPassword,
  createAuthManager
};
