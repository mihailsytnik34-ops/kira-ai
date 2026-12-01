const BIO_CRED_KEY = 'kira_disk_bio_cred_id';

function b64urlEncode(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(str) {
  const pad = '='.repeat((4 - (str.length % 4)) % 4);
  const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export async function isBiometricsSupported() {
  try {
    if (!window.PublicKeyCredential || !navigator.credentials) return false;
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function isBiometricsRegistered() {
  return Boolean(localStorage.getItem(BIO_CRED_KEY));
}

export function removeBiometrics() {
  localStorage.removeItem(BIO_CRED_KEY);
}

export async function registerBiometrics(username = 'Kira Disk Owner') {
  const supported = await isBiometricsSupported();
  if (!supported) {
    throw new Error('Отпечаток пальца / Face ID не поддерживается на этом устройстве или требуется HTTPS');
  }
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const userId = crypto.getRandomValues(new Uint8Array(16));

  const cred = await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: 'Kira Диск' },
      user: {
        id: userId,
        name: username,
        displayName: username
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 }, // ES256
        { type: 'public-key', alg: -257 } // RS256
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required'
      },
      timeout: 60000
    }
  });

  if (!cred || !cred.rawId) throw new Error('Не удалось зарегистрировать биометрию');
  localStorage.setItem(BIO_CRED_KEY, b64urlEncode(cred.rawId));
  return true;
}

export async function verifyBiometrics() {
  const rawIdB64 = localStorage.getItem(BIO_CRED_KEY);
  if (!rawIdB64) throw new Error('Биометрия не настроена');

  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge,
      allowCredentials: [
        {
          id: b64urlDecode(rawIdB64),
          type: 'public-key'
        }
      ],
      userVerification: 'required',
      timeout: 60000
    }
  });

  if (!assertion) throw new Error('Проверка биометрии отменена');
  return true;
}
