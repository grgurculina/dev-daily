import { gunzipSync, gzipSync } from 'node:zlib';
import { CHECK_TEXT, type Auth } from '../shared/model.ts';

const ITERATIONS = 600_000;
const b64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64');
const bytes = (text: string) => new Uint8Array(Buffer.from(text, 'base64'));

export async function deriveKey(password: string, salt: string, iterations: number): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

/** Output layout: 12-byte IV followed by AES-GCM ciphertext of the gzipped text. */
export async function encrypt(key: CryptoKey, text: string): Promise<Uint8Array> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new Uint8Array(gzipSync(text)));
  return new Uint8Array(Buffer.concat([iv, new Uint8Array(body)]));
}

export async function decrypt(key: CryptoKey, data: Uint8Array): Promise<string> {
  const copy = new Uint8Array(data);
  const body = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: copy.slice(0, 12) }, key, copy.slice(12));
  return gunzipSync(new Uint8Array(body)).toString('utf8');
}

export async function createAuth(password: string): Promise<{ auth: Auth; key: CryptoKey }> {
  const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
  const key = await deriveKey(password, salt, ITERATIONS);
  return { key, auth: { salt, iterations: ITERATIONS, check: b64(await encrypt(key, CHECK_TEXT)) } };
}

/** Returns the key, or null when the password does not match. */
export async function openAuth(password: string, auth: Auth): Promise<CryptoKey | null> {
  const key = await deriveKey(password, auth.salt, auth.iterations);
  try {
    return (await decrypt(key, bytes(auth.check))) === CHECK_TEXT ? key : null;
  } catch {
    return null;
  }
}
