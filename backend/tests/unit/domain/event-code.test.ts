import { describe, expect, it } from 'vitest';
import { ValidationError } from '../../../src/domain/errors';
import { EventCode } from '../../../src/domain/value-objects/event-code';

describe('EventCode', () => {
  it('accepts letters, digits and hyphens', () => {
    expect(EventCode.create('ROCK-2027').value).toBe('ROCK-2027');
  });

  it('normalises case and surrounding spaces, so "rock-2027" and "ROCK-2027" are the same code', () => {
    expect(EventCode.create('  rock-2027 ').value).toBe('ROCK-2027');
  });

  it.each([
    { raw: '', reason: 'empty' },
    { raw: 'AB', reason: 'shorter than 3 characters' },
    { raw: 'A'.repeat(31), reason: 'longer than 30 characters' },
    { raw: 'ROCK 2027', reason: 'contains a space' },
    { raw: 'ROCK_2027', reason: 'contains an underscore' },
  ])('rejects a code that is $reason', ({ raw }) => {
    expect(() => EventCode.create(raw)).toThrow(ValidationError);
  });

  it('reports the INVALID_EVENT_CODE error code', () => {
    expect(() => EventCode.create('!')).toThrow(
      expect.objectContaining({ code: 'INVALID_EVENT_CODE' }),
    );
  });

  it('treats two codes with the same normalised value as equal', () => {
    expect(EventCode.create('rock-2027').equals(EventCode.create('ROCK-2027'))).toBe(true);
    expect(EventCode.create('ROCK-2027').equals(EventCode.create('JAZZ-2027'))).toBe(false);
  });
});
