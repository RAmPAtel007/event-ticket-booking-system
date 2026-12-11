import { type CreateEventProps, Event, type EventDetails } from '../domain/entities/event';
import { BusinessRuleError, ConflictError, NotFoundError, ValidationError } from '../domain/errors';
import type { Clock } from '../domain/ports/clock';
import type { EventRepository, EventSearchCriteria } from '../domain/repositories/event-repository';

export type CreateEventInput = Omit<CreateEventProps, 'id'>;
export type UpdateEventInput = EventDetails;

export interface EventServiceDependencies {
  eventRepository: EventRepository;
  clock: Clock;
  generateId?: () => string;
}

function assertValidRanges(criteria: EventSearchCriteria): void {
  const { startsFrom, startsTo, minPriceCents, maxPriceCents } = criteria;
  if (startsFrom && startsTo && startsFrom.getTime() > startsTo.getTime()) {
    throw new ValidationError(
      'INVALID_DATE_RANGE',
      'The end of the date range must not be before its start.',
    );
  }
  if (minPriceCents !== undefined && maxPriceCents !== undefined && minPriceCents > maxPriceCents) {
    throw new ValidationError(
      'INVALID_PRICE_RANGE',
      'The minimum price must not be higher than the maximum price.',
    );
  }
}

function eventNotFound(id: string): NotFoundError {
  return new NotFoundError('EVENT_NOT_FOUND', 'This event does not exist.', { details: { id } });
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
    await this.assertCanBeSaved(event);

    await this.eventRepository.create(event);
    return event;
  }

  /** Replaces an event's editable details. The seat count is never changed here. */
  async updateEvent(id: string, details: UpdateEventInput): Promise<Event> {
    const existing = await this.eventRepository.findById(id);
    if (!existing) throw eventNotFound(id);

    const updated = existing.withDetails(details);
    await this.assertCanBeSaved(updated);

    const saved = await this.eventRepository.updateDetails(updated);
    if (!saved) throw eventNotFound(id);
    return saved;
  }

  /** Adds a whole, positive number of seats to an event, e.g. when a venue opens more space. */
  async addSeats(id: string, seats: number): Promise<Event> {
    if (!Number.isSafeInteger(seats) || seats < 1) {
      throw new ValidationError(
        'INVALID_SEAT_COUNT',
        'Seats to add must be a whole number of at least 1.',
        { details: { seats } },
      );
    }

    const updated = await this.eventRepository.addSeats(id, seats);
    if (!updated) throw eventNotFound(id);
    return updated;
  }

  async deleteEvent(id: string): Promise<void> {
    const removed = await this.eventRepository.remove(id);
    if (!removed) throw eventNotFound(id);
  }

  /** Events that have not started yet, soonest first. Sold-out events are included. */
  listUpcomingEvents(): Promise<Event[]> {
    return this.eventRepository.findUpcoming(this.clock.now());
  }

  /** Upcoming events matching every given criterion, soonest first. */
  async searchEvents(criteria: EventSearchCriteria): Promise<Event[]> {
    assertValidRanges(criteria);
    return this.eventRepository.search(criteria, this.clock.now());
  }

  /** Rules shared by creating and updating: the event starts in the future and its code is free. */
  private async assertCanBeSaved(event: Event): Promise<void> {
    if (event.hasStarted(this.clock.now())) {
      throw new BusinessRuleError('EVENT_START_IN_PAST', 'An event must start in the future.');
    }

    const holder = await this.eventRepository.findByCode(event.code);
    if (holder && holder.id !== event.id) {
      throw new ConflictError(
        'EVENT_CODE_TAKEN',
        `Another event already uses the code ${event.code.value}.`,
        { details: { code: event.code.value } },
      );
    }
  }
}
