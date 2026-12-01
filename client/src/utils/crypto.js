const PBKDF2_ITERATIONS = 150000;
const VAULT_MAGIC = 'KIRAVAULT1';

function toBase64(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < arr.length; i += chunk) {
    bin += String.fromCharCode(...arr.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function fromBase64(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function randomSaltBase64(len = 16) {
  const salt = crypto.getRandomValues(new Uint8Array(len));
  return toBase64(salt);
}

async function importPasswordKey(password) {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits', 'deriveKey']
  );
}

export async function hashPasswordPBKDF2(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const baseKey = await importPasswordKey(password);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    baseKey,
    256
  );
  return `pbkdf2:${PBKDF2_ITERATIONS}:${toBase64(salt)}:${toBase64(bits)}`;
}

async function legacySha256(str) {
  const buf = new TextEncoder().encode(str);
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyPasswordPBKDF2(password, storedHash) {
  if (!password || !storedHash) return false;
  if (!storedHash.startsWith('pbkdf2:')) {
    const legacy = await legacySha256(password);
    return legacy === storedHash;
  }
  const [, iterStr, saltB64, expectedB64] = storedHash.split(':');
  const iterations = Number(iterStr) || PBKDF2_ITERATIONS;
  const salt = fromBase64(saltB64);
  const baseKey = await importPasswordKey(password);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    baseKey,
    256
  );
  const actual = toBase64(bits);
  if (actual.length !== expectedB64.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) diff |= actual.charCodeAt(i) ^ expectedB64.charCodeAt(i);
  return diff === 0;
}

export async function deriveAesKey(password, saltBase64) {
  const salt = fromBase64(saltBase64);
  const baseKey = await importPasswordKey(password);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptBlobRecord(blob, aesKey) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plainBuf = await blob.arrayBuffer();
  const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, plainBuf);
  return {
    __encrypted: true,
    iv: toBase64(iv),
    type: blob.type || 'application/octet-stream',
    data: cipherBuf
  };
}

export async function decryptBlobRecord(record, aesKey) {
  if (!record) return null;
  if (record instanceof Blob) return record;
  if (record.__encrypted) {
    if (!aesKey) throw new Error('Хранилище заблокировано — введите пароль для расшифровки');
    const iv = fromBase64(record.iv);
    const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, aesKey, record.data);
    return new Blob([plainBuf], { type: record.type || 'application/octet-stream' });
  }
  return record;
}

export async function createEncryptedVaultBackup(payloadObj, backupPassword) {
  if (!backupPassword || backupPassword.length < 4) {
    throw new Error('Задайте пароль для резервной копии (минимум 4 символа)');
  }
  const saltB64 = randomSaltBase64(16);
  const key = await deriveAesKey(backupPassword, saltB64);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const jsonBytes = new TextEncoder().encode(JSON.stringify(payloadObj));
  const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, jsonBytes);

  const envelope = {
    magic: VAULT_MAGIC,
    createdAt: Date.now(),
    salt: saltB64,
    iv: toBase64(iv),
    cipher: toBase64(cipherBuf)
  };
  return new Blob([JSON.stringify(envelope)], { type: 'application/octet-stream' });
}

export async function decryptVaultBackup(file, backupPassword) {
  const text = await file.text();
  let envelope;
  try {
    envelope = JSON.parse(text);
  } catch {
    throw new Error('Неверный формат файла резервной копии');
  }
  if (!envelope || envelope.magic !== VAULT_MAGIC || !envelope.salt || !envelope.iv || !envelope.cipher) {
    throw new Error('Файл не является резервной копией Kira Диск (.kiravault)');
  }
  const key = await deriveAesKey(backupPassword, envelope.salt);
  try {
    const iv = fromBase64(envelope.iv);
    const cipherBytes = fromBase64(envelope.cipher);
    const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipherBytes);
    return JSON.parse(new TextDecoder().decode(plainBuf));
  } catch {
    throw new Error('Неверный пароль резервной копии или файл повреждён');
  }
}

export function blobToBase64(blob) {
  return blob.arrayBuffer().then((buf) => toBase64(buf));
}

export function base64ToBlob(b64, type = 'application/octet-stream') {
  return new Blob([fromBase64(b64)], { type });
}
