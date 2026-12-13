# Event Ticket Booking System

[![CI](https://github.com/RAmPAtel007/event-ticket-booking-system/actions/workflows/ci.yml/badge.svg)](https://github.com/RAmPAtel007/event-ticket-booking-system/actions/workflows/ci.yml)

A full-stack event ticket booking application, built test-first: a TypeScript/Express REST API
on PostgreSQL, and a React + Tailwind single-page app. Users browse and search upcoming events,
book seats and manage their bookings; admins create, edit and delete events and add seats.

**Live demo: <https://event-ticket-booking-af80.onrender.com>**

> Hosted on free plans. If nobody has visited for about 15 minutes, the first request takes
> 30-60 seconds while the server wakes up; after that it is fast.

**Sign in to the demo with either account — no registration needed:**

| Role | Email | Password | What you can see |
|---|---|---|---|
| Admin | `admin@demo.example` | `demo-admin-pass` | Everything below, plus **Manage events**: create, edit, delete, add seats |
| Visitor | `user@demo.example` | `demo-user-pass` | Browse and search events, book tickets, My Bookings, cancel |

Sign-up only ever creates ordinary visitors — there is no way to make yourself an admin through
the API, which is why the admin account is seeded ([`backend/src/cli/seed-demo.ts`](backend/src/cli/seed-demo.ts)).
These two passwords are published on purpose: they belong to a throwaway demo database and are
used nowhere else. The demo catalogue deliberately includes a **sold-out** event and one with
**six seats left**, so the disabled Book button and the low-seat warning are both visible.

**At a glance:** 680 automated tests (512 backend, 168 frontend), 95-99% line coverage, over
120 commits following red-green-refactor, CI on every push, and concurrency tests proving seats can
never be oversold.

---

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Business rules and where they are enforced](#business-rules-and-where-they-are-enforced)
- [Security](#security)
- [Getting started](#getting-started)
- [Running the tests](#running-the-tests)
- [API reference](#api-reference)
- [How it was built](#how-it-was-built)
- [Assumptions and design decisions](#assumptions-and-design-decisions)
- [Deployment](#deployment)
- [Test report](#test-report)
- [My AI Usage](#my-ai-usage)
- [Prompts — the full AI chat history](prompts/README.md)

## Features

**Everyone**
- Register and sign in (JWT). Sessions survive a reload, expire after an hour, and sign out
  across all tabs at once.

**Users**
- Dashboard of upcoming events: category, date in your time zone, price in rupees, seats left.
- Search and filter by name, venue, category, date range and price range. Filters live in the
  URL, so a search can be bookmarked or shared.
- Book tickets with a running total. Sold-out or already-started events cannot be booked.
- My Bookings: every booking with its total and status; cancel (with confirmation) until the
  event starts, and the seats go back on sale.

**Admins**
- Create, edit and delete events, and add seats, from an admin-only page.
- Events that have bookings cannot be deleted: their bookings are a record of payments.

## Screenshots

| Sign in | Upcoming events |
|---|---|
| ![Sign in](docs/screenshots/01-sign-in.jpg) | ![Dashboard](docs/screenshots/02-events-dashboard.jpg) |

| Event cards (sold out, few seats, free) | Booking confirmed on the card |
|---|---|
| ![Event cards](docs/screenshots/03-event-cards.jpg) | ![Booking confirmed](docs/screenshots/04-booking-confirmed.jpg) |

| Search from the URL | My bookings |
|---|---|
| ![Search](docs/screenshots/05-search.jpg) | ![My bookings](docs/screenshots/06-my-bookings.jpg) |

| Cancelling asks first | Admin: manage events |
|---|---|
| ![Cancel confirmation](docs/screenshots/07-cancel-confirmation.png) | ![Manage events](docs/screenshots/08-admin-events.jpg) |

| Admin: new event | Mobile |
|---|---|
| ![New event](docs/screenshots/09-admin-new-event.jpg) | <img src="docs/screenshots/10-mobile.jpg" alt="Mobile view" width="260"> |

The visual design takes its palette and typography from [incubyte.co](https://www.incubyte.co)
(deep green `#014D43`, lime `#D3FE73`, mint `#EBFFF6`; Fraunces and Inclusive Sans, self-hosted),
without its logo or name.

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Node.js 24, TypeScript (strict), Express 5, PostgreSQL (`pg`), Zod, JWT (HS256), scrypt |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, React Router |
| Testing | Vitest, Supertest, React Testing Library, user-event |
| Quality | ESLint (typescript-eslint strict), Prettier, GitHub Actions CI |
| Hosting | Render (one web service) + Neon (PostgreSQL) |

## Architecture

The backend follows a layered (clean) architecture. Dependencies point inwards: the domain knows
nothing about Express or SQL, and services depend only on interfaces.

```
 HTTP request
     │
 ┌───▼──────────────────────────────────────────────────────────┐
 │ middleware   security headers · rate limit · JWT authenticate │
 │              requireAdmin · central error handler             │
 ├──────────────────────────────────────────────────────────────┤
 │ controllers  Zod-validate input → call a service → HTTP reply │
 ├──────────────────────────────────────────────────────────────┤
 │ services     all business rules (EventService, BookingService,│
 │              AuthService); depend only on interfaces          │
 ├──────────────────────────────────────────────────────────────┤
 │ domain       entities & value objects with invariants,        │
 │              DomainError hierarchy, repository/port interfaces│
 └──────────────────────────────────────────────────────────────┘
          ▲ implemented by
 ┌────────┴─────────────────────────────────────────────────────┐
 │ repositories PostgreSQL implementations (parameterised SQL)   │
 │ db           pool, migrations, PgUnitOfWork (transactions)    │
 │ infrastructure  scrypt hasher, JWT token service, logger      │
 └──────────────────────────────────────────────────────────────┘
```

- **Composition root**: [`container.ts`](backend/src/container.ts) is the one place that creates
  real infrastructure; tests build the same app with in-memory fakes.
- **Errors**: services throw typed `DomainError`s (`ValidationError`, `NotFoundError`,
  `ConflictError`, `BusinessRuleError`, ...); only the error middleware maps them to HTTP status
  codes. Every error response has the shape `{ "error": { "code", "message", "details?" } }`.
- **Frontend**: pages → components → hooks (`useQuery`, `useEvents`, `useMyBookings`) → typed API
  clients behind an `ApiProvider`, so tests swap in fakes. One session store is shared by the
  auth context and the HTTP client, so a 401 anywhere signs out everywhere.

More detail: [docs/design.md](docs/design.md).

```
backend/src   domain/ services/ repositories/ controllers/ routes/ middleware/ db/ config/ cli/
backend/tests unit/ integration/ contract/ support/
frontend/src  api/ auth/ hooks/ lib/ components/ pages/ routes/ test/
```

## Business rules and where they are enforced

| Rule | Enforced by |
|---|---|
| Event code is unique (case-insensitive) | Service check + database `UNIQUE`, mapped to `409 EVENT_CODE_TAKEN` |
| Tickets are a whole number from 1 to the seats available | Booking entity + Zod; `422 INSUFFICIENT_SEATS {requested, available}` |
| No overselling, even with simultaneous requests | One atomic `UPDATE … SET seats_available = seats_available - $n WHERE seats_available >= $n AND starts_at > now` inside a transaction |
| Seats unchanged when a booking fails | Seat update and booking insert share one transaction (`PgUnitOfWork`); any failure rolls back both |
| Events that have started cannot be booked or cancelled | Same atomic condition + service check: `422 EVENT_ALREADY_STARTED` |
| Price is fixed at booking time | Booking stores `unit_price_cents`; total = tickets × unit price (a database `CHECK` too) |
| Only the owner can cancel; never twice | Owner check (others get `404`); compare-and-set `UPDATE … WHERE status = 'confirmed'` |
| Cancelling returns the seats exactly once | Cancel and seat release in one transaction; proven with 10 simultaneous cancels |
| Events with bookings cannot be deleted | `ON DELETE RESTRICT` foreign key, mapped to `409 EVENT_HAS_BOOKINGS` |
| Admin-only actions | `requireAdmin` middleware (`403 ADMIN_ONLY`); admins are created only from the command line |

## Security

- Passwords hashed with scrypt (random salt, constant-time comparison); never logged or returned.
- JWTs signed with HS256, algorithm pinned, 1-hour expiry; claims checked after the signature.
- Sign-in failures give one message for every cause, and an unknown email still costs a hash
  check, so neither the message nor the timing reveals who has an account.
- Rate limit on sign-in and register (20 per 15 minutes per visitor), `429` with `Retry-After`.
- Strict Content-Security-Policy, HSTS, `nosniff`, `no-referrer`, no framing; bodies over 10 kB
  refused.
- Every SQL query is parameterised; inputs validated with Zod (unknown fields rejected, so
  nobody can set their own role, owner or price).
- Database TLS with certificate verification in production; secrets only in environment
  variables, validated at startup.

## Getting started

### Prerequisites

- Node.js 22 or newer (24 recommended)
- PostgreSQL 17, or Docker to run the included `docker-compose.yml`

### 1. Start PostgreSQL

```bash
docker compose up -d
```

This starts PostgreSQL on port 5432 with the databases `event_booking` and `event_booking_test`.

### 2. Backend

```bash
cd backend
cp .env.example .env        # PowerShell: Copy-Item .env.example .env
npm install
npm run dev                 # http://localhost:4000, applies migrations on start
```

Create an admin (sign-up only creates ordinary users):

```bash
ADMIN_NAME="Site Admin" ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD="a long password" npm run create-admin
```

PowerShell: `$env:ADMIN_NAME="Site Admin"; $env:ADMIN_EMAIL="admin@example.com"; $env:ADMIN_PASSWORD="a long password"; npm run create-admin`

Or fill the database with the same demo data as the live site — both accounts above and eight
upcoming events — in one step:

```bash
npm run seed-demo
```

It is safe to run twice: anything already there is left alone, so bookings survive a re-run.

### 3. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev                 # http://localhost:5173, proxies /api to the backend
```

Open <http://localhost:5173>, register a user, or sign in as the admin.

## Running the tests

```bash
cd backend
npm test                    # unit tests; database tests are skipped without a test database
TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/event_booking_test npm test
npm run test:coverage

cd frontend
npm test
npm run test:coverage
```

Database tests need `TEST_DATABASE_URL`; without it they are reported as skipped, never silently
passed. CI always provides it.

Also available in both projects: `npm run lint`, `npm run typecheck`, `npm run format:check`,
`npm run build`.

## API reference

Base path `/api`. Send `Authorization: Bearer <token>` for every route marked with a role.

| Method | Path | Access | Body | Success |
|---|---|---|---|---|
| GET | `/health` | public | | `200 {status}` |
| POST | `/auth/register` | public | `{name, email, password}` | `201 {user, token}` |
| POST | `/auth/login` | public | `{email, password}` | `200 {user, token}` |
| GET | `/events` | user | | `200 {events}` (upcoming, soonest first) |
| GET | `/events/search` | user | query: `name, venue, category, startsFrom, startsTo, minPriceCents, maxPriceCents` | `200 {events}` |
| POST | `/events` | admin | `{code, name, venue, category, startsAt, priceCents, seatsAvailable}` | `201 {event}` |
| PUT | `/events/:id` | admin | `{code, name, venue, category, startsAt, priceCents}` | `200 {event}` |
| DELETE | `/events/:id` | admin | | `204` |
| POST | `/events/:id/add-seats` | admin | `{seats}` | `200 {event}` |
| POST | `/events/:id/book` | user | `{tickets}` | `201 {booking}` |
| GET | `/bookings/me` | user | | `200 {bookings}` (with event and `canCancel`) |
| POST | `/bookings/:id/cancel` | owner | | `200 {booking}` |

Money is in whole cents (paise), times are ISO 8601. Errors: `400` validation, `401` sign-in,
`403` admin only, `404` not found, `409` conflict, `413` too large, `422` business rule,
`429` rate limited.

## How it was built

- **Strict TDD in vertical slices**: every behaviour started as a failing test, committed as RED
  (`test(...)`), then made to pass in a GREEN commit (`feat(...)`), refactoring under green tests.
  Over 120 commits, with matching pairs of `test` and `feat` commits throughout. `git log --oneline` reads as the story of the
  build.
- **Contract tests** keep the in-memory fakes honest: the same test suite runs against the fake
  and the PostgreSQL repository.
- **CI** (GitHub Actions) runs format, lint, typecheck, tests with coverage and build for both
  apps on every push, with PostgreSQL 17 as a service. Render deploys only commits whose CI
  passed.
- Conventional commit messages, each with a `Co-authored-by` trailer for the AI pair
  programmer.

## Assumptions and design decisions

- **Currency**: prices are in Indian rupees, stored as whole paise to avoid floating-point
  errors.
- **"Upcoming"** means starting strictly after now. Started events leave the listing and can no
  longer be booked or cancelled.
- **Events must start in the future** when created or edited.
- **Seats change only through bookings, cancellations and "add seats"**: editing an event never
  touches its seat count, and seats cannot be reduced.
- **Admins are created from the command line** (`npm run create-admin`); registration always
  creates ordinary users.
- **Someone else's booking answers `404`, not `403`**, so booking ids cannot be probed (OWASP
  API1).
- **Events with any booking, even cancelled, cannot be deleted**, to keep payment history.
- **No payment step**: a booking is confirmed immediately.
- **Search** matches name and venue partially and case-insensitively; ranges include both ends;
  only upcoming events are searched.
- **Sessions** use a JWT in `localStorage` with a 1-hour expiry and no refresh token, a
  deliberate trade-off for this scope. The app never renders untrusted HTML, and a strict CSP
  limits what any injected script could do.

## Deployment

One Render web service serves the API and the built React app from the same origin, so no
CORS is needed; the database is Neon PostgreSQL. Configuration is in [`render.yaml`](render.yaml);
step-by-step instructions in [docs/deployment.md](docs/deployment.md).

## Test report

| Suite | Tests | Line coverage |
|---|---:|---:|
| Backend (with PostgreSQL) | 512 passed | 95.84% |
| Frontend | 168 passed | 98.76% |

Full report, per-file coverage and notes: [docs/test-report](docs/test-report/README.md).
## My AI Usage

### Tools Used

- **Claude Code (Desktop App):** My only AI tool, used from start to finish. First to break down
  the problem statement, map out edge cases, and plan the layered SOLID architecture and TDD
  workflow before writing any code; then as my pair-programming partner throughout
  implementation—scaffolding tests and modules, debugging, running browser checks, and preparing
  deployment configs.

All unedited session logs are included in the [`prompts/`](prompts/README.md) folder.

### How I Used It

Instead of asking AI to generate the whole app at once, I treated it like a pairing partner
working inside strict boundaries I defined up front:

- **Architecture first:** Before generating any code, I locked in the tech stack, folder
  structure, PostgreSQL schema, domain error hierarchy, and atomic seat-update strategy so
  business logic stayed decoupled from Express and SQL.
- **Controlled TDD slices:** I broke the build into small vertical slices (errors/middleware →
  events → auth → bookings → frontend) and enforced a strict Red-Green-Refactor loop. I reviewed
  each failing test, implementation, and check (lint, typecheck, test suite, build) before moving
  to the next slice.
- **My decisions & manual work:** I steered the execution order, aligned the UI theme with
  Incubyte's design language, evaluated hosting trade-offs to pick Render + Neon, and handled the
  Neon/Render account setup, production deployment, and production admin creation myself.

### Where AI Added the Most Value

- **Surfacing subtle edge cases through tests:** Our test suite caught real bugs early—including
  an error-lookup edge case where `Object.prototype` keys like `toString` could break lookup
  logic, a PostgreSQL 19 error code difference for `ON DELETE RESTRICT`, and a UI state bug where
  the booking confirmation disappeared when a user booked the last available seats.
- **Concurrency testing:** Pairing on the conditional SQL seat updates and writing integration
  tests that fire 20 concurrent booking requests against 5 available seats gave me high confidence
  against overselling.
- **End-to-end browser checks:** Running live browser checks against the real backend caught UX
  issues that unit tests missed, such as an off-screen confirmation message, uneven card heights,
  and an input field too narrow for its validation error.

### Challenges & What I Had to Watch

- **Local vs. CI database behavior:** Since I didn't have PostgreSQL installed locally, we used
  PGlite for local test runs. Because PGlite doesn't simulate true database concurrency, I made
  sure the race-condition tests were verified against real PostgreSQL in GitHub Actions CI.
- **Process discipline:** Early on, I hadn't initialized Git yet when we were ready to commit, so
  I had to stop, initialize the repo properly, and ensure the commit history cleanly reflected the
  actual TDD sequence. On another occasion, a commit went through with a lint error; I fixed it
  immediately in the next commit and tightened our workflow to gate every commit on lint,
  typecheck, and tests.

### Reflection

Using AI shifted my focus away from typing boilerplate and toward system design, edge cases, and
verification. The biggest lesson for me was that AI is only as reliable as the feedback loop
around it—keeping it to small, verifiable slices backed by real test runs, CI checks, and manual
browser testing mattered far more than raw coding speed.
