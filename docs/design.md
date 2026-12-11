# Design Notes

This document records the design decisions behind the backend: what each business rule
is, where it is enforced, and how failures travel from the domain to an HTTP response.

## 1. Business rules and where they are enforced

Every rule is enforced in the **service layer** (so it is unit-testable without a database).
Rules that protect data integrity are **also** enforced by PostgreSQL, as a last line of
defence against bugs and race conditions.

| Rule (from the kata)                                     | Service layer                                           | Database                                                                            |
| -------------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Event codes are unique                                   | Checks before insert/update → `ConflictError`           | `UNIQUE (code)`                                                                     |
| Tickets: whole number ≥ 1                                | `TicketCount` value object → `ValidationError`          | `CHECK (tickets >= 1)`                                                              |
| Tickets ≤ seats available                                | `BusinessRuleError`                                     | Conditional `UPDATE … WHERE seats_available >= $n` + `CHECK (seats_available >= 0)` |
| Seats unchanged on failure                               | Nothing is written before validation passes             | Booking runs in one transaction                                                     |
| Past events cannot be booked                             | Compared with an injected `Clock` → `BusinessRuleError` | —                                                                                   |
| Booking stores user, event, tickets, total, time, status | `BookingService` builds the record                      | `NOT NULL` columns, `CHECK (total = tickets × unit price)`                          |
| Price is fixed at booking time                           | Unit price copied from the event                        | `unit_price_cents` column on `bookings`                                             |
| Only the owner can cancel                                | Ownership check → `ForbiddenError`                      | —                                                                                   |
| Cancel only before the event starts                      | `Clock` comparison → `BusinessRuleError`                | —                                                                                   |
| A booking cannot be cancelled twice                      | Status check → `ConflictError`                          | Conditional `UPDATE … WHERE status = 'confirmed'`                                   |
| Cancelling returns seats                                 | Same transaction as the status change                   | —                                                                                   |

## 2. Data model

See [`backend/src/db/migrations`](../backend/src/db/migrations). Key choices:

- **UUID primary keys** (`gen_random_uuid()`): IDs are not guessable and do not leak row counts.
- **Money as integer cents** (`price_cents`): no floating-point rounding errors in totals.
- **`TIMESTAMPTZ` for all times**: an event's start time is an absolute instant, whatever the
  server or user time zone.
- **`CHECK` constraints mirror the domain rules**, so invalid data cannot be stored even if a
  bug slips through the service layer.
- **Bookings keep `unit_price_cents`**: if an admin later changes the event price, existing
  bookings still show what the user actually paid.
- **Events with bookings cannot be deleted** (`ON DELETE RESTRICT`): booking history is a
  record of money paid and must not disappear silently. The service turns this into a clear
  `ConflictError`.
- **Emails are unique regardless of case** (unique index on `lower(email)`).

## 3. Concurrency: preventing overselling

Two users booking the last seat at the same moment must not both succeed. Reading the seat
count, checking it in code, then writing it back would allow exactly that. Instead, the seat
check and the decrement are a single atomic statement:

```sql
UPDATE events
SET seats_available = seats_available - $1
WHERE id = $2 AND seats_available >= $1
RETURNING *;
```

If no row comes back, there were not enough seats, and nothing was changed. The decrement and
the booking insert run in one transaction (through the `UnitOfWork` port), so a failure in
either rolls back both. Cancellation uses the same idea:
`UPDATE bookings SET status = 'cancelled' … WHERE id = $1 AND status = 'confirmed'`, which makes
a double cancellation impossible even when two requests race.

## 4. Error architecture

### Principle

The domain describes **what went wrong**; only the HTTP layer decides **which status code**
that means. Domain and service code never import Express or mention HTTP.

### Hierarchy

```
Error
└── DomainError (abstract)           code: string, message, details?, cause?
    ├── ValidationError              input breaks a rule about its own shape or value
    ├── UnauthorizedError            missing/invalid token, wrong credentials
    ├── ForbiddenError               authenticated, but not allowed (not admin, not owner)
    ├── NotFoundError                the event or booking does not exist
    ├── ConflictError                clashes with existing state (duplicate code, already cancelled)
    └── BusinessRuleError            valid request, but a business rule forbids it now
                                     (not enough seats, event already started)
```

Every error carries a stable, machine-readable `code` (for example `INSUFFICIENT_SEATS`) so the
frontend can react to it without parsing messages.

### Mapping to HTTP (done only in `middleware/error-handler.ts`)

| Error                                                     | Status                                                                          |
| --------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `ValidationError`, Zod validation failure, malformed JSON | 400                                                                             |
| `UnauthorizedError`                                       | 401                                                                             |
| `ForbiddenError`                                          | 403                                                                             |
| `NotFoundError`                                           | 404                                                                             |
| `ConflictError`                                           | 409                                                                             |
| `BusinessRuleError`                                       | 422                                                                             |
| Anything else                                             | 500, with a generic message; the real error is logged, never sent to the client |

### Response shape

Every error response has the same shape:

```json
{
  "error": {
    "code": "INSUFFICIENT_SEATS",
    "message": "Only 3 seats are available for this event.",
    "details": { "requested": 5, "available": 3 }
  }
}
```

## 5. Database connection configuration

- All settings come from environment variables, validated with Zod at startup
  (`src/config/env.ts`). The app refuses to start with missing or invalid settings, instead of
  failing later on the first query.
- Settings: `DATABASE_URL`, `TEST_DATABASE_URL`, `DB_POOL_MAX` (default 10) and `DB_SSL`
  (needed by hosted PostgreSQL providers).
- One `pg.Pool` is created in the composition root and passed to the repositories. Nothing else
  creates connections.
- Tests use `TEST_DATABASE_URL`, so running the suite never touches development data.
- Migrations are plain SQL files applied in order by a small runner, which records each applied
  file in a `schema_migrations` table so it only runs once.
