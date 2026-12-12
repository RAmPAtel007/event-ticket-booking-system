import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/http-client';
import type { Booking, EventSummary } from '../api/types';
import { eventFixture } from '../test/event-fixtures';
import { renderPage } from '../test/render';
import { sessionFor } from '../test/session-fixtures';
import { EventsPage } from './EventsPage';

const BOOKING: Booking = {
  id: 'b1',
  eventId: 'e-rock',
  tickets: 2,
  unitPriceCents: 150_000,
  totalPriceCents: 300_000,
  status: 'confirmed',
  bookedAt: new Date().toISOString(),
  cancelledAt: null,
};

function renderWith(events: EventSummary[], book = vi.fn().mockResolvedValue(BOOKING)) {
  const listUpcoming = vi.fn().mockResolvedValue(events);
  const utils = renderPage(<EventsPage />, {
    route: '/events',
    session: sessionFor(),
    eventsApi: { listUpcoming, book },
  });
  return { ...utils, listUpcoming, book };
}

async function rockCard() {
  return within(await screen.findByRole('article', { name: 'Rock Night' }));
}

async function setTickets(card: ReturnType<typeof within>, value: string) {
  const user = userEvent.setup();
  const input = card.getByLabelText('Tickets');
  await user.clear(input);
  if (value) await user.type(input, value);
  return user;
}

describe('EventsPage: booking', () => {
  it('starts at one ticket and shows the total as the quantity changes', async () => {
    renderWith([eventFixture()]);
    const card = await rockCard();

    expect(card.getByLabelText('Tickets')).toHaveValue(1);
    expect(card.getByText('Total ₹1,500')).toBeInTheDocument();
    await setTickets(card, '3');

    expect(card.getByText('Total ₹4,500')).toBeInTheDocument();
  });

  it('books the tickets, confirms with the total and refreshes the seat counts', async () => {
    const { book, listUpcoming } = renderWith([eventFixture()]);
    // The first load already ran on render; this answers the refresh that follows.
    listUpcoming.mockResolvedValueOnce([eventFixture({ seatsAvailable: 198 })]);
    const card = await rockCard();

    const user = await setTickets(card, '2');
    await user.click(card.getByRole('button', { name: 'Book' }));

    expect(book).toHaveBeenCalledWith('e-rock', 2);
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Booked 2 tickets for Rock Night. Total ₹3,000.',
    );
    expect(screen.getByRole('link', { name: 'View my bookings' })).toHaveAttribute(
      'href',
      '/bookings',
    );
    expect(await (await rockCard()).findByText('198 seats left')).toBeInTheDocument();
  });

  it('keeps the confirmation visible when the booking took the last seats', async () => {
    const { listUpcoming } = renderWith(
      [eventFixture({ seatsAvailable: 2 })],
      vi.fn().mockResolvedValue(BOOKING),
    );
    listUpcoming.mockResolvedValueOnce([eventFixture({ seatsAvailable: 0 })]);
    const card = await rockCard();

    const user = await setTickets(card, '2');
    await user.click(card.getByRole('button', { name: 'Book' }));

    const soldOutCard = await rockCard();
    expect(await soldOutCard.findByRole('button', { name: 'Sold out' })).toBeDisabled();
    expect(soldOutCard.getByRole('status')).toHaveTextContent('Booked 2 tickets for Rock Night.');
  });

  it.each(['0', '1.5', ''])('refuses %j tickets without sending anything', async (value) => {
    const { book } = renderWith([eventFixture()]);
    const card = await rockCard();

    const user = await setTickets(card, value);
    await user.click(card.getByRole('button', { name: 'Book' }));

    expect(card.getByText('Enter a whole number of tickets, at least 1.')).toBeInTheDocument();
    expect(book).not.toHaveBeenCalled();
  });

  it('refuses more tickets than there are seats left', async () => {
    const { book } = renderWith([eventFixture({ seatsAvailable: 3 })]);
    const card = await rockCard();

    const user = await setTickets(card, '4');
    await user.click(card.getByRole('button', { name: 'Book' }));

    expect(card.getByText('Only 3 seats left.')).toBeInTheDocument();
    expect(card.getByLabelText('Tickets')).toHaveAttribute('aria-invalid', 'true');
    expect(book).not.toHaveBeenCalled();
  });

  it("shows the server's reason when the seats went meanwhile, and refreshes the counts", async () => {
    const book = vi.fn().mockRejectedValue(
      new ApiError(422, 'INSUFFICIENT_SEATS', 'Only 1 seat is available for this event.', {
        requested: 2,
        available: 1,
      }),
    );
    const { listUpcoming } = renderWith([eventFixture()], book);
    // The first load already ran on render; this answers the refresh that follows.
    listUpcoming.mockResolvedValueOnce([eventFixture({ seatsAvailable: 1 })]);
    const card = await rockCard();

    const user = await setTickets(card, '2');
    await user.click(card.getByRole('button', { name: 'Book' }));

    expect(await card.findByRole('alert')).toHaveTextContent(
      'Only 1 seat is available for this event.',
    );
    expect(await (await rockCard()).findByText('1 seat left')).toBeInTheDocument();
  });

  it('disables the button while booking, so the same booking cannot be sent twice', async () => {
    const book = vi.fn(() => new Promise<never>(() => {}));
    renderWith([eventFixture()], book);
    const card = await rockCard();

    await userEvent.click(card.getByRole('button', { name: 'Book' }));

    expect(card.getByRole('button', { name: 'Booking…' })).toBeDisabled();
    expect(book).toHaveBeenCalledTimes(1);
  });

  it('closes booking for an event that has started while the page was open', async () => {
    renderWith([eventFixture({ startsAt: new Date(Date.now() - 60_000).toISOString() })]);
    const card = await rockCard();

    expect(card.getByRole('button', { name: 'Booking closed' })).toBeDisabled();
    expect(card.queryByLabelText('Tickets')).not.toBeInTheDocument();
  });
});
