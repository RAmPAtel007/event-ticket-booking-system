import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { AdminApi } from '../api/admin-api';
import { ApiError } from '../api/http-client';
import { eventFixture } from '../test/event-fixtures';
import { renderPage } from '../test/render';
import { ADMIN, sessionFor } from '../test/session-fixtures';
import { AdminEventsPage } from './AdminEventsPage';

function renderAdmin(adminApi: Partial<AdminApi>) {
  const listUpcoming = vi.fn().mockResolvedValue([eventFixture()]);
  renderPage(<AdminEventsPage />, {
    route: '/admin/events',
    session: sessionFor(ADMIN),
    eventsApi: { listUpcoming },
    adminApi,
  });
  return { listUpcoming };
}

async function rockRow() {
  return within(await screen.findByRole('article', { name: 'Rock Night' }));
}

describe('AdminEventsPage: seats and deleting', () => {
  it('adds seats and says how many are now available', async () => {
    const addSeats = vi.fn().mockResolvedValue(eventFixture({ seatsAvailable: 225 }));
    const { listUpcoming } = renderAdmin({ addSeats });
    const row = await rockRow();
    const user = userEvent.setup();

    await user.click(row.getByRole('button', { name: 'Add seats' }));
    await user.type(row.getByLabelText('Seats to add'), '25');
    await user.click(row.getByRole('button', { name: 'Add' }));

    expect(addSeats).toHaveBeenCalledWith('e-rock', 25);
    expect(await (await rockRow()).findByRole('status')).toHaveTextContent(
      'Added 25 seats. 225 seats are now available.',
    );
    expect(listUpcoming).toHaveBeenCalledTimes(2);
  });

  it.each(['0', '-3', '2.5', ''])('refuses to add %j seats', async (value) => {
    const addSeats = vi.fn();
    renderAdmin({ addSeats });
    const row = await rockRow();
    const user = userEvent.setup();

    await user.click(row.getByRole('button', { name: 'Add seats' }));
    if (value) await user.type(row.getByLabelText('Seats to add'), value);
    await user.click(row.getByRole('button', { name: 'Add' }));

    expect(row.getByText('Enter a whole number of seats, at least 1.')).toBeInTheDocument();
    expect(addSeats).not.toHaveBeenCalled();
  });

  it('asks before deleting, with focus on keeping the event', async () => {
    const deleteEvent = vi.fn();
    renderAdmin({ deleteEvent });
    const row = await rockRow();
    const user = userEvent.setup();

    await user.click(row.getByRole('button', { name: 'Delete' }));

    expect(row.getByText('Delete Rock Night? This cannot be undone.')).toBeInTheDocument();
    expect(row.getByRole('button', { name: 'Keep event' })).toHaveFocus();
    await user.click(row.getByRole('button', { name: 'Keep event' }));
    expect(deleteEvent).not.toHaveBeenCalled();
  });

  it('deletes on confirmation and says so', async () => {
    const deleteEvent = vi.fn().mockResolvedValue(undefined);
    const { listUpcoming } = renderAdmin({ deleteEvent });
    listUpcoming.mockResolvedValueOnce([]);
    const row = await rockRow();
    const user = userEvent.setup();

    await user.click(row.getByRole('button', { name: 'Delete' }));
    await user.click(row.getByRole('button', { name: 'Yes, delete event' }));

    expect(deleteEvent).toHaveBeenCalledWith('e-rock');
    expect(await screen.findByRole('status')).toHaveTextContent('Deleted Rock Night.');
  });

  it('explains why an event with bookings cannot be deleted', async () => {
    const deleteEvent = vi
      .fn()
      .mockRejectedValue(
        new ApiError(
          409,
          'EVENT_HAS_BOOKINGS',
          'This event has bookings, so it cannot be deleted. Its bookings are a record of payments.',
        ),
      );
    renderAdmin({ deleteEvent });
    const row = await rockRow();
    const user = userEvent.setup();

    await user.click(row.getByRole('button', { name: 'Delete' }));
    await user.click(row.getByRole('button', { name: 'Yes, delete event' }));

    expect(await (await rockRow()).findByRole('alert')).toHaveTextContent(
      'This event has bookings, so it cannot be deleted.',
    );
  });
});
