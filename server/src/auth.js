import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb);

export const ROLES = ['dueno', 'bodega', 'caja'];
export const TOKEN_TTL_MS = 7 * 24 * 3600_000;

export async function hashPin(pin, salt = randomBytes(16).toString('hex')) {
  const key = await scrypt(pin, salt, 64);
  return { salt, hash: key.toString('hex') };
}

export async function verifyPin(pin, user) {
  const { hash } = await hashPin(pin, user.salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(user.hash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

export function newToken() {
  return randomBytes(32).toString('base64url');
}

export function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

/** Limita intentos fallidos de PIN por usuario+IP: 5 fallos → bloqueo de 5 minutos. */
export class LoginLimiter {
  constructor(maxFailures = 5, lockMs = 5 * 60_000) {
    this.maxFailures = maxFailures;
    this.lockMs = lockMs;
    this.entries = new Map();
  }
  isLocked(key) {
    const e = this.entries.get(key);
    return !!e && e.lockedUntil > Date.now();
  }
  fail(key) {
    const e = this.entries.get(key) ?? { failures: 0, lockedUntil: 0 };
    e.failures += 1;
    if (e.failures >= this.maxFailures) {
      e.lockedUntil = Date.now() + this.lockMs;
      e.failures = 0;
    }
    this.entries.set(key, e);
  }
  success(key) {
    this.entries.delete(key);
  }
}
