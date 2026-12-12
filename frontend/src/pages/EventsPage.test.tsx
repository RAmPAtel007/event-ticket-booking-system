import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/http-client';
import type { EventSummary } from '../api/types';
import { eventFixture } from '../test/event-fixtures';
import { renderPage, type RenderOptions } from '../test/render';
import { sessionFor } from '../test/session-fixtures';
import { EventsPage } from './EventsPage';

function renderEvents(options: RenderOptions = {}) {
  return renderPage(<EventsPage />, { route: '/events', session: sessionFor(), ...options });
}

function listing(events: EventSummary[]) {
  return { listUpcoming: vi.fn().mockResolvedValue(events) };
}

/** The card for one event, found by its heading. */
function card(name: string): HTMLElement {
  const article = screen.getByRole('heading', { name }).closest('article');
  if (!article) throw new Error(`No card for ${name}`);
  return article;
}

describe('EventsPage: listing', () => {
  it('says it is loading until the events arrive', async () => {
    renderEvents({ eventsApi: { listUpcoming: vi.fn(() => new Promise<never>(() => {})) } });

    expect(screen.getByRole('status')).toHaveTextContent('Loading events…');
  });

  it('shows each upcoming event with its details', async () => {
    renderEvents({
      eventsApi: listing([
        eventFixture(),
        eventFixture({
          id: 'e-jazz',
          code: 'JAZZ-2027',
          name: 'Jazz Evening',
          category: 'theatre',
        }),
      ]),
    });

    const rock = within(await screen.findByRole('article', { name: 'Rock Night' }));
    expect(rock.getByText('NSCI Dome, Mumbai')).toBeInTheDocument();
    expect(rock.getByText('Concert')).toBeInTheDocument();
    expect(rock.getByText('₹1,500')).toBeInTheDocument();
    expect(rock.getByText('200 seats left')).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Jazz Evening' })).toBeInTheDocument();
  });

  it('marks a sold-out event and does not let anyone book it', async () => {
    renderEvents({ eventsApi: listing([eventFixture({ seatsAvailable: 0 })]) });

    await screen.findByRole('article', { name: 'Rock Night' });
    expect(within(card('Rock Night')).getByText('Sold out', { selector: 'p' })).toBeInTheDocument();
    expect(within(card('Rock Night')).getByRole('button', { name: /sold out/i })).toBeDisabled();
  });

  it('says so when there are no upcoming events', async () => {
    renderEvents({ eventsApi: listing([]) });

    expect(await screen.findByText('No upcoming events yet.')).toBeInTheDocument();
  });

  it('explains a failure and loads again on request', async () => {
    const listUpcoming = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.'))
      .mockResolvedValueOnce([eventFixture()]);
    renderEvents({ eventsApi: { listUpcoming } });

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('article', { name: 'Rock Night' })).toBeInTheDocument();
  });
});
