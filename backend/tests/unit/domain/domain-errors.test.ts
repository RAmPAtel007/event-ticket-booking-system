import { describe, expect, it } from 'vitest';
import {
  BusinessRuleError,
  ConflictError,
  DomainError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../../src/domain/errors';

const errorCategories = [
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  BusinessRuleError,
].map((ErrorClass) => ({ name: ErrorClass.name, ErrorClass }));

describe('DomainError hierarchy', () => {
  describe.each(errorCategories)('$name', ({ ErrorClass }) => {
    it('is both a DomainError and a native Error', () => {
      const error = new ErrorClass('SOME_CODE', 'Something went wrong');

      expect(error).toBeInstanceOf(DomainError);
      expect(error).toBeInstanceOf(Error);
    });

    it('carries a machine-readable code and a human-readable message', () => {
      const error = new ErrorClass('EVENT_NOT_FOUND', 'Event abc was not found');

      expect(error.code).toBe('EVENT_NOT_FOUND');
      expect(error.message).toBe('Event abc was not found');
    });

    it('uses its class name as the error name, so logs show the category', () => {
      const error = new ErrorClass('SOME_CODE', 'Something went wrong');

      expect(error.name).toBe(ErrorClass.name);
    });

    it('carries optional details that can be shown to the client', () => {
      const error = new ErrorClass('INSUFFICIENT_SEATS', 'Not enough seats', {
        details: { requested: 5, available: 3 },
      });

      expect(error.details).toEqual({ requested: 5, available: 3 });
    });

    it('has no details when none are given', () => {
      const error = new ErrorClass('SOME_CODE', 'Something went wrong');

      expect(error.details).toBeUndefined();
    });

    it('keeps the underlying cause for debugging', () => {
      const cause = new Error('duplicate key value violates unique constraint');

      const error = new ErrorClass('SOME_CODE', 'Something went wrong', { cause });

      expect(error.cause).toBe(cause);
    });

    it('is not mistaken for any other error category', () => {
      const error = new ErrorClass('SOME_CODE', 'Something went wrong');

      const otherCategories = errorCategories.filter((c) => c.ErrorClass !== ErrorClass);
      for (const { ErrorClass: Other } of otherCategories) {
        expect(error).not.toBeInstanceOf(Other);
      }
    });
  });
});
