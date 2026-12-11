import { randomBytes, scrypt, type ScryptOptions, timingSafeEqual } from 'node:crypto';
import type { PasswordHasher } from '../../domain/ports/password-hasher';

const SALT_BYTES = 16;
const KEY_BYTES = 64;
/**
 * N=2^15 uses 32 MiB per hash. OWASP suggests N=2^17 (128 MiB), which is too much memory
 * for a small free-tier server under load. Each hash records its own settings, so this
 * can be raised later without breaking existing passwords.
 */
const COST = { N: 2 ** 15, r: 8, p: 1 };
const MAX_MEMORY = 64 * 1024 * 1024;

function deriveKey(password: string, salt: Buffer, cost: typeof COST): Promise<Buffer> {
  const options: ScryptOptions = { ...cost, maxmem: MAX_MEMORY };
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_BYTES, options, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
}

interface ParsedHash {
  cost: typeof COST;
  salt: Buffer;
  key: Buffer;
}

/** Reads "scrypt$N$r$p$salt$key"; undefined for anything else. */
function parse(storedHash: string): ParsedHash | undefined {
  const [scheme, n, r, p, salt, key, ...rest] = storedHash.split('$');
  if (scheme !== 'scrypt' || !n || !r || !p || !salt || !key || rest.length > 0) return undefined;
  const cost = { N: Number(n), r: Number(r), p: Number(p) };
  if (!Object.values(cost).every(Number.isSafeInteger)) return undefined;
  return { cost, salt: Buffer.from(salt, 'base64'), key: Buffer.from(key, 'base64') };
}

/**
 * Hashes with Node's built-in scrypt: memory-hard, salted per password, and needing no
 * native add-on. The cost settings are stored in each hash, so they can be raised later
 * without breaking existing passwords.
 */
export class ScryptPasswordHasher implements PasswordHasher {
  async hash(password: string): Promise<string> {
    const salt = randomBytes(SALT_BYTES);
    const key = await deriveKey(password, salt, COST);
    const { N, r, p } = COST;
    return ['scrypt', N, r, p, salt.toString('base64'), key.toString('base64')].join('$');
  }

  async verify(password: string, storedHash: string): Promise<boolean> {
    const parsed = parse(storedHash);
    if (!parsed || parsed.key.length !== KEY_BYTES) return false;
    try {
      const key = await deriveKey(password, parsed.salt, parsed.cost);
      // Constant-time comparison, so response timing reveals nothing about the hash.
      return timingSafeEqual(key, parsed.key);
    } catch {
      return false;
    }
  }
}
