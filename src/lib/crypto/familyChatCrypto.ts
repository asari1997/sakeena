const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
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

// Menurunkan kunci AES-GCM 256-bit dari passphrase/key material keluarga
export async function deriveFamilyAesKey(
  secretMaterial: string,
  saltText: string
): Promise<CryptoKey> {
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    encoder.encode(secretMaterial),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: encoder.encode(saltText),
      iterations: 150_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

// Mengenkripsi teks chat sebelum dikirim ke Supabase
export async function encryptMessageContent(
  plainText: string,
  aesKey: CryptoKey
): Promise<string> {
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const cipherBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    encoder.encode(plainText)
  );

  return `v1:${bytesToBase64(iv)}:${bytesToBase64(new Uint8Array(cipherBuffer))}`;
}

// Mendekripsi payload terenkripsi saat dimuat dari Supabase
export async function decryptMessageContent(
  cipherPayload: string,
  aesKey: CryptoKey
): Promise<string> {
  if (!cipherPayload.startsWith('v1:')) {
    // Kompatibel mundur jika ada pesan lama yang belum terenkripsi
    return cipherPayload;
  }

  const parts = cipherPayload.split(':');
  if (parts.length !== 3) return '[Pesan terenkripsi tidak valid]';

  try {
    const iv = base64ToBytes(parts[1]);
    const data = base64ToBytes(parts[2]);

    const plainBuffer = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      aesKey,
      data
    );

    return decoder.decode(plainBuffer);
  } catch {
    return '[Tidak dapat mendekripsi pesan — kunci keluarga berbeda]';
  }
}