import { describe, expect, it } from 'vitest';
import { ValidationError } from '../../../src/domain/errors';
import { Email } from '../../../src/domain/value-objects/email';

describe('Email', () => {
  it('trims and lower-cases the address, so one person cannot register twice', () => {
    expect(Email.create('  Asha.Rao@Example.COM ').value).toBe('asha.rao@example.com');
  });

  it('treats addresses differing only in case as equal', () => {
    expect(Email.create('a@example.com').equals(Email.create('A@EXAMPLE.com'))).toBe(true);
  });

  it.each(['', 'plainaddress', 'no-at.example.com', 'two@@example.com', 'a b@example.com', 'a@b'])(
    'rejects %j as INVALID_EMAIL',
    (raw) => {
      expect(() => Email.create(raw)).toThrow(ValidationError);
      expect(() => Email.create(raw)).toThrow(expect.objectContaining({ code: 'INVALID_EMAIL' }));
    },
  );

  it('rejects an address longer than 254 characters', () => {
    const tooLong = `${'a'.repeat(245)}@example.com`;

    expect(() => Email.create(tooLong)).toThrow(expect.objectContaining({ code: 'INVALID_EMAIL' }));
  });
});
