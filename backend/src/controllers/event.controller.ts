import type { RequestHandler } from 'express';
import type { EventService } from '../services/event.service';
import { toEventResponse } from './event.presenter';
import {
  addSeatsSchema,
  createEventSchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from './schemas/event.schemas';

/** Thin HTTP adapter: validate the request, call the service, shape the response. */
export class EventController {
  constructor(private readonly eventService: EventService) {}

  create: RequestHandler = async (req, res) => {
    const input = createEventSchema.parse(req.body);
    const event = await this.eventService.createEvent(input);
    res
      .status(201)
      .location(`/api/events/${event.id}`)
      .json({ event: toEventResponse(event) });
  };

  update: RequestHandler<{ id: string }> = async (req, res) => {
    const details = updateEventSchema.parse(req.body);
    const event = await this.eventService.updateEvent(req.params.id, details);
    res.json({ event: toEventResponse(event) });
  };

  addSeats: RequestHandler<{ id: string }> = async (req, res) => {
    const { seats } = addSeatsSchema.parse(req.body);
    const event = await this.eventService.addSeats(req.params.id, seats);
    res.json({ event: toEventResponse(event) });
  };

  remove: RequestHandler<{ id: string }> = async (req, res) => {
    await this.eventService.deleteEvent(req.params.id);
    res.status(204).end();
  };

  listUpcoming: RequestHandler = async (_req, res) => {
    const events = await this.eventService.listUpcomingEvents();
    res.json({ events: events.map(toEventResponse) });
  };

  search: RequestHandler = async (req, res) => {
    const criteria = searchEventsQuerySchema.parse(req.query);
    const events = await this.eventService.searchEvents(criteria);
    res.json({ events: events.map(toEventResponse) });
  };
}
