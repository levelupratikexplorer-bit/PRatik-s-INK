function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/**
 * Generates a salted SHA-256 / PBKDF2-derived hash for workspace, folder, or document passwords.
 * Never persists plaintext passwords in IndexedDB or backups.
 */
export async function hashPassword(
  secret: string,
  existingSaltHex?: string
): Promise<{ hash: string; salt: string }> {
  const saltBytes = existingSaltHex
    ? fromHex(existingSaltHex)
    : crypto.getRandomValues(new Uint8Array(16));
  const saltHex = toHex(saltBytes);
  const enc = new TextEncoder();

  if (crypto.subtle && typeof crypto.subtle.importKey === 'function') {
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      enc.encode(secret),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    const derived = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: saltBytes.buffer as ArrayBuffer,
        iterations: 100000,
        hash: 'SHA-256',
      },
      keyMaterial,
      256
    );
    return {
      hash: toHex(new Uint8Array(derived)),
      salt: saltHex,
    };
  }

  // Fallback for constrained contexts without PBKDF2 key import
  const combined = new Uint8Array(saltBytes.length + enc.encode(secret).length);
  combined.set(saltBytes);
  combined.set(enc.encode(secret), saltBytes.length);
  const digest = await crypto.subtle.digest('SHA-256', combined);
  return {
    hash: toHex(new Uint8Array(digest)),
    salt: saltHex,
  };
}

export async function verifyPassword(
  candidate: string,
  expectedHash: string,
  saltHex: string
): Promise<boolean> {
  if (!expectedHash || !saltHex) return false;
  const { hash } = await hashPassword(candidate, saltHex);
  if (hash.length !== expectedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < hash.length; i++) {
    diff |= hash.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  }
  return diff === 0;
}
