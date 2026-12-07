// Pure browser Web Crypto RFC 6238 TOTP (Google Authenticator compatible, zero external server)

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function decodeBase32(secret) {
  const clean = String(secret || '').toUpperCase().replace(/\s+/g, '').replace(/=+$/, '');
  if (!clean || /[^A-Z2-7]/.test(clean) || clean.length < 2) {
    throw new Error('Неверный секрет Base32');
  }
  let bits = '';
  for (const ch of clean) {
    const val = BASE32_ALPHABET.indexOf(ch);
    if (val === -1) continue;
    bits += val.toString(2).padStart(5, '0');
  }
  const bytes = new Uint8Array(Math.floor(bits.length / 8));
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  }
  return bytes;
}

export function parseOtpAuthUri(input) {
  const str = String(input || '').trim();
  if (str.toLowerCase().startsWith('otpauth://')) {
    let u;
    try { u = new URL(str); } catch { throw new Error('Неверный формат otpauth-ссылки'); }
    if (u.hostname.toLowerCase() !== 'totp') throw new Error('Поддерживаются только TOTP-ссылки, не HOTP');
    if ((u.searchParams.get('algorithm') || 'SHA1').toUpperCase() !== 'SHA1' ||
        Number(u.searchParams.get('digits') || 6) !== 6 || Number(u.searchParams.get('period') || 30) !== 30) {
      throw new Error('Поддерживаются только TOTP SHA1 с 6 цифрами и периодом 30 секунд');
    }
    const label = decodeURIComponent(u.pathname.replace(/^\//, ''));
    const secret = u.searchParams.get('secret') || '';
    const issuer = u.searchParams.get('issuer') || (label.includes(':') ? label.split(':')[0] : 'Сервис');
    const account = label.includes(':') ? label.split(':').slice(1).join(':') : label;
    decodeBase32(secret);
    return { issuer: issuer.trim(), account: account.trim(), secret: secret.replace(/\s+/g, '').toUpperCase() };
  }
  decodeBase32(str);
  return { issuer: '', account: '', secret: str.replace(/\s+/g, '').toUpperCase() };
}

export async function generateTotpCode(secret, stepSeconds = 30, digits = 6) {
  const keyBytes = decodeBase32(secret);
  if (!keyBytes.length) return { code: '------', remaining: stepSeconds };

  const nowSec = Math.floor(Date.now() / 1000);
  const counter = Math.floor(nowSec / stepSeconds);
  const remaining = stepSeconds - (nowSec % stepSeconds);

  const counterBuf = new ArrayBuffer(8);
  const view = new DataView(counterBuf);
  view.setUint32(0, Math.floor(counter / 0x100000000));
  view.setUint32(4, counter >>> 0);

  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign']
  );

  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, counterBuf));
  const offset = sig[sig.length - 1] & 0x0f;
  const binCode =
    ((sig[offset] & 0x7f) << 24) |
    ((sig[offset + 1] & 0xff) << 16) |
    ((sig[offset + 2] & 0xff) << 8) |
    (sig[offset + 3] & 0xff);

  const code = String(binCode % 10 ** digits).padStart(digits, '0');
  return { code, remaining };
}
