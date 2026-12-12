import { describe } from 'vitest';
import { bookingRepositoryContract } from '../../contract/booking-repository.contract';
import { InMemoryBookingRepository } from '../../support/in-memory-booking-repository';

describe('InMemoryBookingRepository', () => {
  bookingRepositoryContract(async () => ({
    repository: new InMemoryBookingRepository(),
    userId: '7a0c6d6e-0000-4000-8000-000000000001',
    otherUserId: '7a0c6d6e-0000-4000-8000-000000000002',
    eventId: 'event-1',
  }));
});
