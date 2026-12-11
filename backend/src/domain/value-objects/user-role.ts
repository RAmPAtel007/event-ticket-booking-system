export const USER_ROLES = ['user', 'admin'] as const;

export type UserRole = (typeof USER_ROLES)[number];

/** Who is making the current request, as established by authentication. */
export interface AuthenticatedUser {
  id: string;
  role: UserRole;
}
