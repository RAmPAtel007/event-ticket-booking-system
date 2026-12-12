/** Shapes of the backend's JSON responses. Kept in one place so a contract change shows up here. */

export type UserRole = 'user' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

/** What register and login return: the signed-in user and their bearer token. */
export interface Session {
  user: User;
  token: string;
}
