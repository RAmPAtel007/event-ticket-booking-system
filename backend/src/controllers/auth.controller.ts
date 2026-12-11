import type { RequestHandler } from 'express';
import type { User } from '../domain/entities/user';
import type { AuthResult, AuthService } from '../services/auth.service';
import { loginSchema, registerSchema } from './schemas/auth.schemas';

/** The public view of a user: never the password hash. */
export function toUserResponse(user: User) {
  return { id: user.id, name: user.name, email: user.email.value, role: user.role };
}

function toAuthResponse({ user, token }: AuthResult) {
  return { user: toUserResponse(user), token };
}

/** Thin HTTP adapter for creating accounts and signing in. */
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register: RequestHandler = async (req, res) => {
    const input = registerSchema.parse(req.body);
    const result = await this.authService.register(input);
    res.status(201).json(toAuthResponse(result));
  };

  login: RequestHandler = async (req, res) => {
    const input = loginSchema.parse(req.body);
    const result = await this.authService.login(input);
    res.json(toAuthResponse(result));
  };
}
