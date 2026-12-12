import { createContext } from 'react';
import type { LoginInput, RegisterInput } from '../api/auth-api';
import type { User } from '../api/types';

export interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  /** Rejects with the ApiError if sign-in fails, so the form can show why. */
  login(input: LoginInput): Promise<void>;
  register(input: RegisterInput): Promise<void>;
  logout(): void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
