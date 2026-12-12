import { describe } from 'vitest';
import { bookingRepositoryContract } from '../../contract/booking-repository.contract';
import { InMemoryBookingRepository } from '../../support/in-memory-booking-repository';

describe('InMemoryBookingRepository', () => {
  bookingRepositoryContract(async () => ({
    repository: new InMemoryBookingRepository(),
    userId: 'user-1',
    eventId: 'event-1',
  }));
});
