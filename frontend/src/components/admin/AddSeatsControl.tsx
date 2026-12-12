import { type FormEvent, useState } from 'react';
import { errorMessage } from '../../api/error-message';
import type { EventSummary } from '../../api/types';
import { useApi } from '../../api/useApi';
import { Button } from '../ui/Button';
import { TextField } from '../ui/TextField';

const MAX_SEATS_AT_ONCE = 1_000_000;

interface AddSeatsControlProps {
  event: EventSummary;
  onAdded(updated: EventSummary, added: number): void;
  onFailed(message: string): void;
}

/** Adds seats to an event: the only way, besides bookings, that its seat count changes. */
export function AddSeatsControl({ event, onAdded, onFailed }: AddSeatsControlProps) {
  const { adminApi } = useApi();
  const [isOpen, setIsOpen] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string>();
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) {
    return (
      <Button variant="secondary" onClick={() => setIsOpen(true)}>
        Add seats
      </Button>
    );
  }

  async function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    const trimmed = value.trim();
    const seats = Number(trimmed);
    if (!/^\d+$/.test(trimmed) || seats < 1 || seats > MAX_SEATS_AT_ONCE) {
      setError('Enter a whole number of seats, at least 1.');
      return;
    }
    setError(undefined);
    setIsSaving(true);
    try {
      onAdded(await adminApi.addSeats(event.id, seats), seats);
      setIsOpen(false);
      setValue('');
    } catch (failure) {
      onFailed(errorMessage(failure));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-wrap items-start gap-2">
      <TextField
        label="Seats to add"
        inputMode="numeric"
        value={value}
        onChange={(change) => setValue(change.target.value)}
        error={error}
        autoFocus
        className="w-40"
      />
      <div className="flex gap-2 pt-7">
        <Button type="submit" isLoading={isSaving} loadingText="Adding…">
          Add
        </Button>
        <Button variant="secondary" onClick={() => setIsOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
