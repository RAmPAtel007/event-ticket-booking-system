import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/http-client';
import { eventFixture } from '../test/event-fixtures';
import { renderPage, type RenderOptions } from '../test/render';
import { ADMIN, sessionFor } from '../test/session-fixtures';
import { AdminEventsPage } from './AdminEventsPage';

const DAY_MS = 24 * 60 * 60 * 1000;
const pad = (n: number) => String(n).padStart(2, '0');

/** A datetime-local value `days` from now, at 19:30 local time. */
function localInputInDays(days: number): string {
  const d = new Date(Date.now() + days * DAY_MS);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T19:30`;
}

function renderAdmin(options: RenderOptions = {}) {
  return renderPage(<AdminEventsPage />, {
    route: '/admin/events',
    session: sessionFor(ADMIN),
    ...options,
    eventsApi: { listUpcoming: vi.fn().mockResolvedValue([eventFixture()]), ...options.eventsApi },
  });
}

async function fillNewEvent(starts = localInputInDays(20)) {
  const user = userEvent.setup();
  const form = within(screen.getByRole('form', { name: 'New event' }));
  await user.type(form.getByLabelText('Code'), 'jazz-2027');
  await user.type(form.getByLabelText('Name'), 'Jazz Evening');
  await user.type(form.getByLabelText('Venue'), 'Phoenix Arena, Pune');
  await user.selectOptions(form.getByLabelText('Category'), 'concert');
  fireEvent.change(form.getByLabelText('Starts at'), { target: { value: starts } });
  await user.type(form.getByLabelText('Price (₹)'), '800');
  await user.type(form.getByLabelText('Seats'), '150');
  return { user, form };
}

describe('AdminEventsPage: create and edit', () => {
  it('lists the upcoming events with a way to edit each', async () => {
    renderAdmin();

    const rock = within(await screen.findByRole('article', { name: 'Rock Night' }));
    expect(rock.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });

  it('creates an event from the form, then confirms and refreshes the list', async () => {
    const createEvent = vi
      .fn()
      .mockResolvedValue(eventFixture({ id: 'e-jazz', name: 'Jazz Evening' }));
    const listUpcoming = vi.fn().mockResolvedValue([eventFixture()]);
    renderAdmin({ adminApi: { createEvent }, eventsApi: { listUpcoming } });
    await screen.findByRole('article', { name: 'Rock Night' });

    await userEvent.click(screen.getByRole('button', { name: 'New event' }));
    const starts = localInputInDays(20);
    const { user, form } = await fillNewEvent(starts);
    await user.click(form.getByRole('button', { name: 'Create event' }));

    expect(createEvent).toHaveBeenCalledWith({
      code: 'JAZZ-2027',
      name: 'Jazz Evening',
      venue: 'Phoenix Arena, Pune',
      category: 'concert',
      startsAt: new Date(starts).toISOString(),
      priceCents: 80_000,
      seatsAvailable: 150,
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Created Jazz Evening.');
    expect(screen.queryByRole('form', { name: 'New event' })).not.toBeInTheDocument();
    expect(listUpcoming).toHaveBeenCalledTimes(2);
  });

  it('points out problems before sending anything', async () => {
    const createEvent = vi.fn();
    renderAdmin({ adminApi: { createEvent } });
    await screen.findByRole('article', { name: 'Rock Night' });

    await userEvent.click(screen.getByRole('button', { name: 'New event' }));
    const form = within(screen.getByRole('form', { name: 'New event' }));
    await userEvent.click(form.getByRole('button', { name: 'Create event' }));

    expect(form.getByText('Enter the event name.')).toBeInTheDocument();
    expect(form.getByLabelText('Code')).toHaveFocus();
    expect(createEvent).not.toHaveBeenCalled();
  });

  it('shows a taken code on the Code field', async () => {
    const createEvent = vi
      .fn()
      .mockRejectedValue(
        new ApiError(409, 'EVENT_CODE_TAKEN', 'Another event already uses the code JAZZ-2027.'),
      );
    renderAdmin({ adminApi: { createEvent } });
    await screen.findByRole('article', { name: 'Rock Night' });

    await userEvent.click(screen.getByRole('button', { name: 'New event' }));
    const { user, form } = await fillNewEvent();
    await user.click(form.getByRole('button', { name: 'Create event' }));

    expect(
      await form.findByText('Another event already uses the code JAZZ-2027.'),
    ).toBeInTheDocument();
    expect(form.getByLabelText('Code')).toHaveAttribute('aria-invalid', 'true');
  });

  it('edits an event in a pre-filled form without touching its seats', async () => {
    const updateEvent = vi.fn().mockResolvedValue(eventFixture({ priceCents: 200_000 }));
    const rockNight = eventFixture();
    renderAdmin({ adminApi: { updateEvent } });
    const rock = within(await screen.findByRole('article', { name: 'Rock Night' }));
    const user = userEvent.setup();

    await user.click(rock.getByRole('button', { name: 'Edit' }));
    const form = within(screen.getByRole('form', { name: 'Edit Rock Night' }));
    expect(form.getByLabelText('Name')).toHaveValue('Rock Night');
    expect(form.queryByLabelText('Seats')).not.toBeInTheDocument();
    await user.clear(form.getByLabelText('Price (₹)'));
    await user.type(form.getByLabelText('Price (₹)'), '2000');
    await user.click(form.getByRole('button', { name: 'Save changes' }));

    expect(updateEvent).toHaveBeenCalledWith('e-rock', {
      code: rockNight.code,
      name: rockNight.name,
      venue: rockNight.venue,
      category: rockNight.category,
      startsAt: expect.any(String),
      priceCents: 200_000,
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Saved Rock Night.');
  });

  it('closes the form without saving on Cancel', async () => {
    renderAdmin();
    await screen.findByRole('article', { name: 'Rock Night' });

    await userEvent.click(screen.getByRole('button', { name: 'New event' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('form', { name: 'New event' })).not.toBeInTheDocument();
  });
});
