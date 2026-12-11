import { describe, expect, it } from 'vitest';
import { ScryptPasswordHasher } from '../../../src/infrastructure/security/scrypt-password-hasher';

describe('ScryptPasswordHasher', () => {
  const hasher = new ScryptPasswordHasher();

  it('produces a self-describing hash that does not contain the password', async () => {
    const hash = await hasher.hash('correct horse battery');

    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(hash).not.toContain('correct horse battery');
  });

  it('salts every hash, so equal passwords give different hashes', async () => {
    const first = await hasher.hash('correct horse battery');
    const second = await hasher.hash('correct horse battery');

    expect(first).not.toBe(second);
  });

  it('verifies the right password', async () => {
    const hash = await hasher.hash('correct horse battery');

    expect(await hasher.verify('correct horse battery', hash)).toBe(true);
  });

  it('rejects a wrong password', async () => {
    const hash = await hasher.hash('correct horse battery');

    expect(await hasher.verify('Correct horse battery', hash)).toBe(false);
  });

  it.each(['', 'not-a-hash', 'scrypt$1$2', 'bcrypt$whatever$here$x$y$z'])(
    'reports false, rather than throwing, for the malformed stored hash %j',
    async (storedHash) => {
      expect(await hasher.verify('correct horse battery', storedHash)).toBe(false);
    },
  );
});
