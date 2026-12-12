import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { eventFixture } from '../test/event-fixtures';
import { renderPage, type RenderOptions } from '../test/render';
import { sessionFor } from '../test/session-fixtures';
import { EventsPage } from './EventsPage';

function renderEvents(options: RenderOptions = {}) {
  return renderPage(<EventsPage />, { route: '/events', session: sessionFor(), ...options });
}

const JAZZ = eventFixture({ id: 'e-jazz', code: 'JAZZ-2027', name: 'Jazz Evening' });

describe('EventsPage: search', () => {
  it('searches by name and shows only the matches', async () => {
    const search = vi.fn().mockResolvedValue([JAZZ]);
    const user = userEvent.setup();
    renderEvents({
      eventsApi: { listUpcoming: vi.fn().mockResolvedValue([eventFixture()]), search },
    });
    await screen.findByRole('article', { name: 'Rock Night' });

    await user.type(screen.getByLabelText('Event name'), ' jazz ');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    expect(await screen.findByRole('article', { name: 'Jazz Evening' })).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Rock Night' })).not.toBeInTheDocument();
    expect(search).toHaveBeenCalledWith({ name: 'jazz' }, expect.any(AbortSignal));
    expect(screen.getByText('1 event matches your search.')).toBeInTheDocument();
  });

  it('combines every filter into one search, prices in rupees', async () => {
    const search = vi.fn().mockResolvedValue([]);
    const user = userEvent.setup();
    renderEvents({ eventsApi: { search } });

    await user.type(screen.getByLabelText('Venue'), 'Mumbai');
    await user.selectOptions(screen.getByLabelText('Category'), 'concert');
    await user.type(screen.getByLabelText('Min price (₹)'), '500');
    await user.type(screen.getByLabelText('Max price (₹)'), '2000');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    await screen.findByText('No events match your search.');
    expect(search).toHaveBeenLastCalledWith(
      { venue: 'Mumbai', category: 'concert', minPriceCents: 50_000, maxPriceCents: 200_000 },
      expect.any(AbortSignal),
    );
  });

  it('runs the search in the address bar straight away and fills in the form', async () => {
    const search = vi.fn().mockResolvedValue([JAZZ]);
    renderEvents({ route: '/events?name=jazz&min=500', eventsApi: { search } });

    expect(await screen.findByRole('article', { name: 'Jazz Evening' })).toBeInTheDocument();
    expect(search).toHaveBeenCalledWith(
      { name: 'jazz', minPriceCents: 50_000 },
      expect.any(AbortSignal),
    );
    expect(screen.getByLabelText('Event name')).toHaveValue('jazz');
    expect(screen.getByLabelText('Min price (₹)')).toHaveValue('500');
  });

  it('points out an impossible price range instead of searching', async () => {
    const search = vi.fn().mockResolvedValue([]);
    const user = userEvent.setup();
    renderEvents({ eventsApi: { search } });

    await user.type(screen.getByLabelText('Min price (₹)'), '900');
    await user.type(screen.getByLabelText('Max price (₹)'), '500');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    expect(
      screen.getByText('The maximum price must not be lower than the minimum.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Max price (₹)')).toHaveAttribute('aria-invalid', 'true');
    expect(search).not.toHaveBeenCalled();
  });

  it('clears the filters and lists every upcoming event again', async () => {
    const listUpcoming = vi.fn().mockResolvedValue([eventFixture()]);
    const user = userEvent.setup();
    renderEvents({
      route: '/events?name=nothing',
      eventsApi: { listUpcoming, search: vi.fn().mockResolvedValue([]) },
    });
    await screen.findByText('No events match your search.');

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));

    expect(await screen.findByRole('article', { name: 'Rock Night' })).toBeInTheDocument();
    expect(screen.getByLabelText('Event name')).toHaveValue('');
  });
});
