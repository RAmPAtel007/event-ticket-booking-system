import { describe } from 'vitest';
import { userRepositoryContract } from '../../contract/user-repository.contract';
import { InMemoryUserRepository } from '../../support/in-memory-user-repository';

describe('InMemoryUserRepository', () => {
  userRepositoryContract(async () => new InMemoryUserRepository());
});
