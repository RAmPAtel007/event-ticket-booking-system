import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from '../../../src/config/env';

const SECRET = 'a-test-secret-that-is-long-enough-123';

/** The smallest environment the app accepts. */
const MINIMAL_ENV = {
  DATABASE_URL: 'postgres://app:pw@localhost:5432/event_booking',
  JWT_SECRET: SECRET,
};

function configErrorFor(env: Record<string, string | undefined>): ConfigError {
  try {
    loadConfig(env);
  } catch (error) {
    if (error instanceof ConfigError) return error;
    throw error;
  }
  throw new Error('Expected loadConfig to throw a ConfigError');
}

describe('loadConfig', () => {
  it('applies a default to every optional setting', () => {
    expect(loadConfig(MINIMAL_ENV)).toEqual({
      nodeEnv: 'development',
      port: 4000,
      database: {
        url: 'postgres://app:pw@localhost:5432/event_booking',
        poolMax: 10,
        ssl: false,
      },
      jwt: { secret: SECRET, expiresIn: '1h' },
    });
  });

  it('reads every setting when given', () => {
    const config = loadConfig({
      ...MINIMAL_ENV,
      NODE_ENV: 'production',
      PORT: '8080',
      DATABASE_URL: 'postgresql://app:pw@db.example.com/event_booking',
      DB_POOL_MAX: '20',
      DB_SSL: 'true',
      JWT_EXPIRES_IN: '15m',
    });

    expect(config).toEqual({
      nodeEnv: 'production',
      port: 8080,
      database: { url: 'postgresql://app:pw@db.example.com/event_booking', poolMax: 20, ssl: true },
      jwt: { secret: SECRET, expiresIn: '15m' },
    });
  });

  it.each(['DATABASE_URL', 'JWT_SECRET'])('requires %s', (name) => {
    const error = configErrorFor({ ...MINIMAL_ENV, [name]: undefined });

    expect(error.message).toContain(`${name}: is required`);
  });

  it.each([
    ['NODE_ENV', 'staging'],
    ['PORT', 'abc'],
    ['PORT', '0'],
    ['PORT', '70000'],
    ['DATABASE_URL', 'mysql://app:pw@localhost/event_booking'],
    ['DB_POOL_MAX', '0'],
    ['DB_POOL_MAX', '2.5'],
    ['DB_SSL', 'yes'],
    ['JWT_SECRET', 'too-short'],
    ['JWT_EXPIRES_IN', 'soon'],
  ])('rejects %s=%s', (name, value) => {
    const error = configErrorFor({ ...MINIMAL_ENV, [name]: value });

    expect(error.message).toContain(`${name}:`);
  });

  it('reports every problem at once, so they can all be fixed in one go', () => {
    const error = configErrorFor({ PORT: 'abc' });

    expect(error.message).toContain('PORT:');
    expect(error.message).toContain('DATABASE_URL:');
    expect(error.message).toContain('JWT_SECRET:');
  });

  it('never repeats a secret value in the error message', () => {
    const error = configErrorFor({
      DATABASE_URL: 'mysql://app:hunter2@localhost/db',
      JWT_SECRET: 'my-short-secret',
    });

    expect(error.message).not.toContain('hunter2');
    expect(error.message).not.toContain('my-short-secret');
  });

  it('refuses the placeholder secret from .env.example in production', () => {
    const placeholder = 'change-me-to-a-long-random-string';

    expect(loadConfig({ ...MINIMAL_ENV, JWT_SECRET: placeholder }).jwt.secret).toBe(placeholder);

    const error = configErrorFor({
      ...MINIMAL_ENV,
      NODE_ENV: 'production',
      JWT_SECRET: placeholder,
    });
    expect(error.message).toContain('JWT_SECRET:');
  });
});
