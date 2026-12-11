import { type CreateEventProps, Event } from '../domain/entities/event';
import { BusinessRuleError, ConflictError } from '../domain/errors';
import type { Clock } from '../domain/ports/clock';
import type { EventRepository } from '../domain/repositories/event-repository';

export type CreateEventInput = Omit<CreateEventProps, 'id'>;

export interface EventServiceDependencies {
  eventRepository: EventRepository;
  clock: Clock;
  generateId?: () => string;
}

/** Business rules for managing events. Knows nothing about HTTP or SQL. */
export class EventService {
  private readonly eventRepository: EventRepository;
  private readonly clock: Clock;
  private readonly generateId: () => string;

  constructor({
    eventRepository,
    clock,
    generateId = () => crypto.randomUUID(),
  }: EventServiceDependencies) {
    this.eventRepository = eventRepository;
    this.clock = clock;
    this.generateId = generateId;
  }

  async createEvent(input: CreateEventInput): Promise<Event> {
    const event = Event.create({ ...input, id: this.generateId() });

    if (event.hasStarted(this.clock.now())) {
      throw new BusinessRuleError('EVENT_START_IN_PAST', 'An event must start in the future.');
    }

    const existing = await this.eventRepository.findByCode(event.code);
    if (existing) {
      throw new ConflictError(
        'EVENT_CODE_TAKEN',
        `Another event already uses the code ${event.code.value}.`,
        { details: { code: event.code.value } },
      );
    }

    await this.eventRepository.create(event);
    return event;
  }

  /** Events that have not started yet, soonest first. Sold-out events are included. */
  listUpcomingEvents(): Promise<Event[]> {
    return this.eventRepository.findUpcoming(this.clock.now());
  }
}
