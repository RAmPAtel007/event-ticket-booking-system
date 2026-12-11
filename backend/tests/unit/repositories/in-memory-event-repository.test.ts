import { describe } from 'vitest';
import { eventRepositoryContract } from '../../contract/event-repository.contract';
import { InMemoryEventRepository } from '../../support/in-memory-event-repository';

describe('InMemoryEventRepository', () => {
  eventRepositoryContract(async () => new InMemoryEventRepository());
});
