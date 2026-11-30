const crypto = require('crypto');

const COOKIE_NAME = 'kira_disk_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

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

  function isAuthenticated(req) {
    if (!isPasswordProtected()) return true;
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[COOKIE_NAME];
    const payload = verifyToken(token);
    return Boolean(payload && payload.scope === 'owner');
  }

  function issueSessionCookie(res) {
    const token = signToken({ scope: 'owner', iat: Date.now(), exp: Date.now() + SESSION_TTL_MS });
    res.setHeader(
      'Set-Cookie',
      `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
    );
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
