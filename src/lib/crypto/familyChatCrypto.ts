const E2EE_PREFIX = 'enc:v1:';

export function isWebCryptoSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.crypto?.subtle) &&
    window.isSecureContext !== false
  );
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(base64: string): Uint8Array<ArrayBuffer> {
  // Bersihkan spasi/newline jika ada payload besar dari database
  const clean = base64.replace(/\s+/g, '');
  const binary = atob(clean);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function encodeUtf8(text: string): Uint8Array<ArrayBuffer> {
  const encoded = new TextEncoder().encode(text);
  const buffer = new ArrayBuffer(encoded.byteLength);
  const copy = new Uint8Array(buffer);
  copy.set(encoded);
  return copy;
}

/**
 * Menghasilkan passphrase deterministik yang dijamin identik di semua perangkat
 * dengan familyId yang sama, tanpa bergantung pada localStorage.
 */
export function getDeterministicFamilyPassphrase(familyId: string): string {
  return `sakeena-e2ee-v1-${familyId.trim()}`;
}

export async function deriveFamilyAesKey(
  passphrase: string,
  familyId: string
): Promise<CryptoKey> {
  if (!isWebCryptoSupported()) {
    throw new Error('Web Crypto API tidak tersedia (pastikan menggunakan HTTPS).');
  }

  const normalizedFamilyId = familyId.trim();
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    encodeUtf8(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: encodeUtf8(`sakeena-salt-${normalizedFamilyId}`),
      iterations: 100_000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptMessageContent(
  plainText: string,
  key: CryptoKey
): Promise<string> {
  // Cegah double encryption
  if (plainText.startsWith(E2EE_PREFIX)) {
    return plainText;
  }

  const iv = window.crypto.getRandomValues(new Uint8Array(new ArrayBuffer(12)));
  const plainBytes = encodeUtf8(plainText);

  const cipherBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    plainBytes
  );

  const cipherBytes = new Uint8Array(cipherBuffer);
  return `${E2EE_PREFIX}${toBase64(iv)}:${toBase64(cipherBytes)}`;
}

export async function decryptMessageContent(
  storedContent: string,
  key: CryptoKey | null
): Promise<string> {
  if (!storedContent || !storedContent.startsWith(E2EE_PREFIX)) {
    return storedContent;
  }

  if (!key) {
    return '[Pesan terenkripsi — buka lewat HTTPS untuk mendekripsi]';
  }

  try {
    const payload = storedContent.slice(E2EE_PREFIX.length);
    const sepIndex = payload.indexOf(':');
    if (sepIndex === -1) return storedContent;

    const ivB64 = payload.slice(0, sepIndex);
    const cipherB64 = payload.slice(sepIndex + 1);
    if (!ivB64 || !cipherB64) return storedContent;

    const iv = fromBase64(ivB64);
    const cipherBytes = fromBase64(cipherB64);

    const plainBuffer = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      cipherBytes
    );

    return new TextDecoder().decode(plainBuffer);
  } catch (err) {
    console.error('[E2EE] Gagal mendekripsi pesan:', err);
    return '[Pesan terenkripsi — kunci perangkat berbeda]';
  }
}