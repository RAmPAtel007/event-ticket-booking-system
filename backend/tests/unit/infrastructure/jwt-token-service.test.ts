import jwt from 'jsonwebtoken';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UnauthorizedError } from '../../../src/domain/errors';
import { JwtTokenService } from '../../../src/infrastructure/security/jwt-token-service';

const SECRET = 'a-test-secret-that-is-long-enough-123';
const ADMIN = { id: '7d4f1c2e-0000-4000-8000-000000000001', role: 'admin' } as const;

function expectRejected(attempt: () => unknown, code: string): void {
  expect(attempt).toThrow(UnauthorizedError);
  expect(attempt).toThrow(expect.objectContaining({ code }));
}

describe('JwtTokenService', () => {
  const tokens = new JwtTokenService({ secret: SECRET, expiresIn: '1h' });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('issues a token that verifies back to the same user', () => {
    expect(tokens.verify(tokens.issue(ADMIN))).toEqual(ADMIN);
  });

  it('puts only the user id, role and timestamps in the token, nothing personal', () => {
    const payload = jwt.decode(tokens.issue(ADMIN)) as Record<string, unknown>;

    expect(Object.keys(payload).sort()).toEqual(['exp', 'iat', 'role', 'sub']);
    expect(payload.sub).toBe(ADMIN.id);
  });

  it('rejects an expired token as TOKEN_EXPIRED', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-01T10:00:00Z'));
    const token = tokens.issue(ADMIN);

    vi.setSystemTime(new Date('2027-01-01T11:00:01Z'));

    expectRejected(() => tokens.verify(token), 'TOKEN_EXPIRED');
  });

  it('rejects a token signed with another secret as INVALID_TOKEN', () => {
    const forged = jwt.sign({ role: 'admin' }, 'some-other-secret-that-is-long-enough', {
      subject: ADMIN.id,
    });

    expectRejected(() => tokens.verify(forged), 'INVALID_TOKEN');
  });

  it('rejects a token whose payload was edited as INVALID_TOKEN', () => {
    const asUser = tokens.issue({ id: ADMIN.id, role: 'user' });
    const [header, , signature] = asUser.split('.');
    const promoted = Buffer.from(JSON.stringify({ sub: ADMIN.id, role: 'admin' })).toString(
      'base64url',
    );

    expectRejected(() => tokens.verify(`${header}.${promoted}.${signature}`), 'INVALID_TOKEN');
  });

  it('rejects an unsigned ("alg": "none") token as INVALID_TOKEN', () => {
    const unsigned = jwt.sign({ role: 'admin' }, '', { algorithm: 'none', subject: ADMIN.id });

    expectRejected(() => tokens.verify(unsigned), 'INVALID_TOKEN');
  });

  it('rejects a correctly signed token with an unknown role as INVALID_TOKEN', () => {
    const odd = jwt.sign({ role: 'superuser' }, SECRET, { subject: ADMIN.id });

    expectRejected(() => tokens.verify(odd), 'INVALID_TOKEN');
  });

  it('rejects a correctly signed token without a subject as INVALID_TOKEN', () => {
    const anonymous = jwt.sign({ role: 'admin' }, SECRET);

    expectRejected(() => tokens.verify(anonymous), 'INVALID_TOKEN');
  });

  it('rejects text that is not a token at all as INVALID_TOKEN', () => {
    expectRejected(() => tokens.verify('not-a-token'), 'INVALID_TOKEN');
  });
});
