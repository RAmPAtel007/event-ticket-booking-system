/** One-way password hashing. The service layer never sees how it is done. */
export interface PasswordHasher {
  hash(password: string): Promise<string>;
  /** False for a wrong password and for a hash it cannot read; never throws for either. */
  verify(password: string, storedHash: string): Promise<boolean>;
}
