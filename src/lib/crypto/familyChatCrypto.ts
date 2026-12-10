const E2EE_PREFIX = 'enc:v1:';

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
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

export async function deriveFamilyAesKey(
  passphrase: string,
  familyId: string
): Promise<CryptoKey> {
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
      salt: encodeUtf8(`sakeena-salt-${familyId}`),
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
  key: CryptoKey
): Promise<string> {
  if (!storedContent.startsWith(E2EE_PREFIX)) {
    return storedContent;
  }

  try {
    const payload = storedContent.slice(E2EE_PREFIX.length);
    const [ivB64, cipherB64] = payload.split(':');
    if (!ivB64 || !cipherB64) return storedContent;

    const iv = fromBase64(ivB64);
    const cipherBytes = fromBase64(cipherB64);

    const plainBuffer = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      cipherBytes
    );

    return new TextDecoder().decode(plainBuffer);
  } catch {
    return '[Pesan terenkripsi — kunci perangkat berbeda]';
  }
}