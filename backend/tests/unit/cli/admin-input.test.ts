import { describe, expect, it } from 'vitest';
import { ConfigError } from '../../../src/config/env';
import { readAdminInput } from '../../../src/cli/admin-input';

const VALID = {
  ADMIN_NAME: 'Site Admin',
  ADMIN_EMAIL: 'admin@example.com',
  ADMIN_PASSWORD: 'a long admin pass',
};

describe('readAdminInput', () => {
  it('reads the new admin from ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD', () => {
    expect(readAdminInput(VALID)).toEqual({
      name: 'Site Admin',
      email: 'admin@example.com',
      password: 'a long admin pass',
    });
  });

  it('lists every missing variable at once', () => {
    let error: unknown;
    try {
      readAdminInput({});
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeInstanceOf(ConfigError);
    const message = (error as Error).message;
    expect(message).toContain('ADMIN_NAME: is required');
    expect(message).toContain('ADMIN_EMAIL: is required');
    expect(message).toContain('ADMIN_PASSWORD: is required');
  });

  it('never repeats the password in an error', () => {
    try {
      readAdminInput({ ...VALID, ADMIN_NAME: undefined });
    } catch (error) {
      expect((error as Error).message).not.toContain(VALID.ADMIN_PASSWORD);
    }
  });
});
