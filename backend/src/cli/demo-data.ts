import type { CreateEventInput } from '../services/event.service';
import type { RegisterInput } from '../services/auth.service';

/**
 * Fixed accounts and events for a demo deployment, so anyone given the link can sign in
 * and see every screen, the admin ones included.
 *
 * These credentials are published in the README on purpose. They belong to a throwaway
 * demo database and are never used anywhere else.
 */

/** Sign-up only ever creates ordinary users, so the admin has to be seeded. */
export const DEMO_ADMIN: RegisterInput = {
  name: 'Demo Admin',
  email: 'admin@demo.example',
  password: 'demo-admin-pass',
};

export const DEMO_USER: RegisterInput = {
  name: 'Asha Demo',
  email: 'user@demo.example',
  password: 'demo-user-pass',
};

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

/** One catalogue entry, placed relative to the moment the seed runs. */
interface DemoEventSpec {
  code: string;
  name: string;
  venue: string;
  category: CreateEventInput['category'];
  /** Days from now until the event starts, so the catalogue is never in the past. */
  inDays: number;
  /** Hours past midnight of that day, to spread start times across the evening. */
  atHour: number;
  priceRupees: number;
  seatsAvailable: number;
}

const CATALOGUE: readonly DemoEventSpec[] = [
  {
    code: 'STANDUP-DEMO',
    name: 'Stand-up Saturday',
    venue: 'Canvas Laugh Club, Mumbai',
    category: 'comedy',
    inDays: 2,
    atHour: 20,
    priceRupees: 650,
    // Deliberately low, so the "only a few seats left" warning is visible.
    seatsAvailable: 6,
  },
  {
    code: 'SUNBURN-DEMO',
    name: 'Sunburn Arena: Night One',
    venue: 'Phoenix Marketcity, Pune',
    category: 'concert',
    inDays: 4,
    atHour: 19,
    priceRupees: 2499,
    seatsAvailable: 120,
  },
  {
    code: 'INDIE-DEMO',
    name: 'Indie Night',
    venue: 'antiSOCIAL, Mumbai',
    category: 'concert',
    inDays: 5,
    atHour: 21,
    priceRupees: 1100,
    // Deliberately empty, so the disabled "Sold out" button is visible.
    seatsAvailable: 0,
  },
  {
    code: 'LEAGUE-DEMO',
    name: 'City League Opener',
    venue: 'Narendra Modi Stadium, Ahmedabad',
    category: 'sports',
    inDays: 7,
    atHour: 18,
    priceRupees: 1200,
    seatsAvailable: 500,
  },
  {
    code: 'REACTCONF-DEMO',
    name: 'ReactConf India 2027',
    venue: 'JW Marriott, Bengaluru',
    category: 'conference',
    inDays: 12,
    atHour: 9,
    priceRupees: 7500,
    seatsAvailable: 300,
  },
  {
    code: 'HAMLET-DEMO',
    name: 'Hamlet, in the Round',
    venue: 'Prithvi Theatre, Mumbai',
    category: 'theatre',
    inDays: 16,
    atHour: 19,
    priceRupees: 899,
    seatsAvailable: 90,
  },
  {
    code: 'JAZZ-DEMO',
    name: 'Jazz After Hours',
    venue: 'The Daily Bar, Pune',
    category: 'concert',
    inDays: 23,
    atHour: 22,
    priceRupees: 1750,
    seatsAvailable: 60,
  },
  {
    code: 'MARATHON-DEMO',
    name: 'Riverfront Half Marathon',
    venue: 'Sabarmati Riverfront, Ahmedabad',
    category: 'sports',
    inDays: 34,
    atHour: 6,
    priceRupees: 499,
    seatsAvailable: 1000,
  },
];

/**
 * The demo catalogue, placed relative to `now` so re-running the seed months later
 * still produces upcoming events rather than a page of expired ones.
 */
export function demoEvents(now: Date): CreateEventInput[] {
  return CATALOGUE.map(({ inDays, atHour, priceRupees, ...details }) => ({
    ...details,
    startsAt: new Date(now.getTime() + inDays * DAY_MS + atHour * HOUR_MS),
    priceCents: priceRupees * 100,
  }));
}
