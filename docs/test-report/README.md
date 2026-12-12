# Test report

Generated on 12 December 2026 from the commit that added this report. CI runs the same suites on
every push ([GitHub Actions](../../.github/workflows/ci.yml)), the backend against a real
PostgreSQL 17 service.

## Summary

| Suite | Test files | Tests | Statements | Branches | Functions | Lines |
|---|---:|---:|---:|---:|---:|---:|
| Backend (Vitest + Supertest, with PostgreSQL) | 48 | **512 passed** | 95.29% | 91.54% | 97.76% | 95.84% |
| Frontend (Vitest + React Testing Library) | 21 | **168 passed** | 98.13% | 94.22% | 97.48% | 98.76% |
| **Total** | 69 | **680 passed, 0 failed** | | | | |

Full per-file tables: [backend-coverage.txt](backend-coverage.txt),
[frontend-coverage.txt](frontend-coverage.txt).

## What is covered where

**Backend**

| Level | What it proves | Where |
|---|---|---|
| Domain | Entity invariants (event, booking, user, email, password policy, error hierarchy) | `tests/unit/domain` |
| Services | Business rules against in-memory repositories and a transactional fake | `tests/unit/services` |
| HTTP | Every endpoint: status codes, validation, auth (401/403), error shapes | `tests/unit/http` |
| Contracts | The same suite runs against the in-memory and PostgreSQL repositories, so the fakes cannot drift | `tests/contract`, `tests/unit/repositories`, `tests/integration/repositories` |
| Database | Migrations, transactions (commit, rollback, connection release), wiring | `tests/integration/db`, `tests/integration/container.test.ts` |
| Concurrency | 20 simultaneous bookings for 5 seats sell exactly 5; 10 simultaneous cancels return seats once | `tests/integration/bookings-concurrency.test.ts` |
| Security | Headers, body size limit, rate limiting, proxy handling | `tests/unit/http/security-headers.test.ts`, `auth-rate-limit.test.ts`, `trust-proxy.test.ts` |

**Frontend**: the API client and its error handling, the session store, auth context, form
rules (sign-in, register, search filters, admin event form), and every page as a user uses it:
listing, search, booking, My Bookings with cancellation, admin create/edit/add seats/delete,
and the route guards.

## Lowest coverage, and why

| File | Lines | Why |
|---|---:|---|
| `backend/src/cli/create-admin.ts` | 0% | A thin command-line entry point. Its logic (`readAdminInput`, `AuthService.createAdmin`) is fully tested; the script itself was checked by hand against a database. |
| `backend/src/infrastructure/console-logger.ts` | 0% | Two `console` calls. Tests use a spy logger instead. |
| `backend/src/db/pg-unit-of-work.ts` | 86.7% | The branch that discards a connection when even `ROLLBACK` fails needs a broken connection to reach. |
| `frontend/src/hooks/useNow.ts` | 87.5% | The 30-second timer callback; its effect (booking closing when an event starts) is tested through the page. |

## Note on the local database

Locally, the database tests ran against PGlite (PostgreSQL compiled to WebAssembly) because no
PostgreSQL was installed. PGlite runs transactions one at a time, so the concurrency tests only
exercise real races in CI, where PostgreSQL 17 runs them with true parallel connections.
