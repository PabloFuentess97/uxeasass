import 'server-only';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

function encryptionKey(): Buffer {
  const value = process.env.APP_ENCRYPTION_KEY;
  if (!value || !/^[a-f\d]{64}$/i.test(value)) {
    throw new Error('APP_ENCRYPTION_KEY debe contener exactamente 64 caracteres hexadecimales.');
  }
  return Buffer.from(value, 'hex');
}

/** Formato base64: IV (12 bytes) | tag GCM (16 bytes) | ciphertext. */
export function encryptSecret(plaintext: string): string {
  const key = encryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64');
}

export function decryptSecret(payload: string): string {
  const key = encryptionKey();
  const data = Buffer.from(payload, 'base64');
  if (data.length < 28 || data.toString('base64') !== payload) {
    throw new Error('Credencial cifrada inválida.');
  }
  const decipher = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12));
  decipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString('utf8');
}
