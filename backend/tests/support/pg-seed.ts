import { randomUUID } from 'node:crypto';
import { Event } from '../../src/domain/entities/event';
import { User } from '../../src/domain/entities/user';
import type { Queryable } from '../../src/db/queryable';
import { PgEventRepository } from '../../src/repositories/pg-event-repository';
import { PgUserRepository } from '../../src/repositories/pg-user-repository';
import { validEventProps } from './event-fixtures';

/** Inserts a user, so rows that reference users satisfy their foreign keys. */
export async function seedUser(db: Queryable, email = `${randomUUID()}@example.com`) {
  const user = User.create({
    id: randomUUID(),
    name: 'Seeded User',
    email,
    passwordHash: 'scrypt$32768$8$1$c2FsdA==$a2V5',
    role: 'user',
  });
  await new PgUserRepository(db).create(user);
  return user;
}

/** Inserts an event with a unique code, for rows that reference events. */
export async function seedEvent(
  db: Queryable,
  overrides: Parameters<typeof validEventProps>[0] = {},
) {
  const event = Event.create(
    validEventProps({
      id: randomUUID(),
      code: `EV-${randomUUID().slice(0, 8).toUpperCase()}`,
      ...overrides,
    }),
  );
  await new PgEventRepository(db).create(event);
  return event;
}
