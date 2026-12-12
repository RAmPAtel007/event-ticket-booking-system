import type { HttpClient } from './http-client';
import type { Session } from './types';

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput extends LoginInput {
  name: string;
}

export interface AuthApi {
  login(input: LoginInput): Promise<Session>;
  register(input: RegisterInput): Promise<Session>;
}

export function createAuthApi(http: HttpClient): AuthApi {
  return {
    login: (input) => http.request<Session>({ method: 'POST', path: '/auth/login', body: input }),
    register: (input) =>
      http.request<Session>({ method: 'POST', path: '/auth/register', body: input }),
  };
}
