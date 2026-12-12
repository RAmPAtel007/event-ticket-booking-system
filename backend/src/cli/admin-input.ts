import { z } from 'zod';
import { parseEnvironment, requiredMessage } from '../config/env';
import type { RegisterInput } from '../services/auth.service';

/**
 * Read from environment variables rather than command-line arguments, so the password
 * does not end up in shell history or the process list. The domain checks the values.
 */
const adminInputSchema = z.object({
  ADMIN_NAME: z.string(requiredMessage),
  ADMIN_EMAIL: z.string(requiredMessage),
  ADMIN_PASSWORD: z.string(requiredMessage),
});

export function readAdminInput(env: Record<string, string | undefined>): RegisterInput {
  const parsed = parseEnvironment(adminInputSchema, env);
  return { name: parsed.ADMIN_NAME, email: parsed.ADMIN_EMAIL, password: parsed.ADMIN_PASSWORD };
}
