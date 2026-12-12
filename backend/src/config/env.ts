import { existsSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

/** The secret shipped in .env.example. Fine on a laptop, never in production. */
const EXAMPLE_JWT_SECRET = 'change-me-to-a-long-random-string';

/** Raised at startup when the environment is incomplete or invalid. */
export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

/**
 * Validates environment variables against a schema. On failure, one ConfigError lists every
 * problem by variable name; values are never included, as they may be secrets.
 */
export function parseEnvironment<T extends z.ZodType>(
  schema: T,
  env: Record<string, string | undefined>,
): z.output<T> {
  const result = schema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `  - ${issue.path.join('.')}: ${issue.message}`,
    );
    throw new ConfigError(`Invalid environment configuration:\n${problems.join('\n')}`);
  }
  return result.data;
}

/** "is required" for a missing variable; otherwise Zod's own message. */
export const requiredMessage = {
  error: (issue: { input: unknown }) => (issue.input === undefined ? 'is required' : undefined),
};

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
    DATABASE_URL: z
      .string(requiredMessage)
      .regex(/^postgres(ql)?:\/\/.+/, 'must be a postgres:// or postgresql:// connection URL'),
    DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
    DB_SSL: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    JWT_SECRET: z.string(requiredMessage).min(32, 'must be at least 32 characters long'),
    JWT_EXPIRES_IN: z
      .string()
      .regex(/^\d+[smhd]$/, 'must be a duration such as 15m, 1h or 7d')
      .default('1h'),
    // Proxies between clients and the app (1 on Render), so req.ip is the real client.
    TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
    // The Vite build to serve from the same origin; unset in development.
    FRONTEND_DIST: z
      .string()
      .optional()
      .transform((dir) => (dir ? path.resolve(dir) : undefined))
      .refine(
        (dir) => dir === undefined || existsSync(path.join(dir, 'index.html')),
        'must be a built frontend folder containing index.html',
      ),
  })
  .superRefine((env, context) => {
    if (env.NODE_ENV === 'production' && env.JWT_SECRET === EXAMPLE_JWT_SECRET) {
      context.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'must be changed from the example value in production',
      });
    }
  });

export interface DatabaseConfig {
  url: string;
  poolMax: number;
  ssl: boolean;
}

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  database: DatabaseConfig;
  jwt: { secret: string; expiresIn: string };
  trustProxy: number;
  frontendDir: string | undefined;
}

/**
 * Validates the environment once, at startup, so a bad setting stops the app immediately
 * instead of failing on the first request. Error messages name variables, never their values.
 */
export function loadConfig(env: Record<string, string | undefined>): AppConfig {
  const parsed = parseEnvironment(envSchema, env);
  return {
    nodeEnv: parsed.NODE_ENV,
    port: parsed.PORT,
    database: { url: parsed.DATABASE_URL, poolMax: parsed.DB_POOL_MAX, ssl: parsed.DB_SSL },
    jwt: { secret: parsed.JWT_SECRET, expiresIn: parsed.JWT_EXPIRES_IN },
    trustProxy: parsed.TRUST_PROXY,
    frontendDir: parsed.FRONTEND_DIST,
  };
}
