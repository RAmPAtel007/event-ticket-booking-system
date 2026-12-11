import { Router } from 'express';
import type { AuthController } from '../controllers/auth.controller';

/** Open to everyone: these are how a visitor gets a token in the first place. */
export function createAuthRouter(authController: AuthController) {
  const router = Router();
  router.post('/register', authController.register);
  router.post('/login', authController.login);
  return router;
}
