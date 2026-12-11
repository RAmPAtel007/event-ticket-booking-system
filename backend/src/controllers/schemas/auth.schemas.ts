import { z } from 'zod';

/**
 * Body of POST /api/auth/register. Strict, so a "role" field is rejected rather than ignored:
 * nobody can make themselves an admin. Lengths and formats are checked by the domain.
 */
export const registerSchema = z.strictObject({
  name: z.string(),
  email: z.string(),
  password: z.string(),
});

/** Body of POST /api/auth/login. */
export const loginSchema = z.strictObject({
  email: z.string(),
  password: z.string(),
});
