// Enkripsi sisi klien (AES-256-GCM) menggunakan Web Crypto API bawaan browser
const ENCRYPTION_PREFIX = 'SAKEENA_E2E_V1:';
const APP_PEPPER = 'sakeena-couple-vault-2026';

async function deriveFamilyKey(
  familyId: string,
  secretPart: string
): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(`${familyId}:${secretPart}:${APP_PEPPER}`),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: enc.encode(`salt-${familyId}`),
      iterations: 100_000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function encryptCouplePayload(
  plainJson: string,
  familyId: string,
  secretPart: string = familyId
): Promise<string> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    return plainJson;
  }

  const key = await deriveFamilyKey(familyId, secretPart || familyId);
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plainJson);

  const cipherBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoded
  );

  return `${ENCRYPTION_PREFIX}${bytesToBase64(iv)}:${bytesToBase64(
    new Uint8Array(cipherBuffer)
  )}`;
}

export async function decryptCouplePayload(
  storedText: string,
  familyId: string,
  legacySecrets: string | string[] = []
): Promise<string> {
  if (!storedText.startsWith(ENCRYPTION_PREFIX)) {
    return storedText;
  }

  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    throw new Error('Web Crypto tidak tersedia');
  }

  const rawPart = storedText.slice(ENCRYPTION_PREFIX.length);
  const [ivB64, cipherB64] = rawPart.split(':');
  if (!ivB64 || !cipherB64) {
    throw new Error('Format sandi tidak valid');
  }

  const iv = base64ToBytes(ivB64);
  const cipherBytes = base64ToBytes(cipherB64);

  const normalizedLegacy = Array.isArray(legacySecrets)
    ? legacySecrets
    : [legacySecrets];

  // Urutan kunci yang dicoba: familyId standar dulu, lalu fallback kunci lama jika ada
  const candidateSecrets = Array.from(
    new Set([familyId, ...normalizedLegacy.filter(Boolean)])
  );

  for (const secret of candidateSecrets) {
    try {
      const key = await deriveFamilyKey(familyId, secret);
      const plainBuffer = await window.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: iv as BufferSource },
        key,
        cipherBytes as BufferSource
      );
      return new TextDecoder().decode(plainBuffer);
    } catch {
      // Coba kandidat kunci berikutnya
    }
  }

  throw new Error('LEGACY_KEY_MISMATCH');
}