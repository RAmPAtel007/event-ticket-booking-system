import { type FormEvent, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { errorMessage } from '../../api/error-message';
import { ApiError } from '../../api/http-client';
import { EVENT_CATEGORIES, type EventCategory, type EventSummary } from '../../api/types';
import { useApi } from '../../api/useApi';
import {
  EMPTY_EVENT_FORM,
  type EventForm,
  type EventFormErrors,
  eventFormFromEvent,
  toEventDetails,
  toNewEvent,
  validateEventForm,
} from '../../lib/event-form';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { focusFirstInvalidField } from '../ui/focus';
import { SelectField } from '../ui/SelectField';
import { TextField } from '../ui/TextField';

const CATEGORY_OPTIONS = [
  { value: '', label: 'Choose a category' },
  ...EVENT_CATEGORIES.map((category) => ({
    value: category,
    label: category.charAt(0).toUpperCase() + category.slice(1),
  })),
];

/** Server rules that concern one field are shown on that field. */
const FIELD_FOR_ERROR_CODE: Record<string, keyof EventForm> = {
  INVALID_EVENT_CODE: 'code',
  EVENT_CODE_TAKEN: 'code',
  INVALID_EVENT_NAME: 'name',
  INVALID_VENUE: 'venue',
  INVALID_CATEGORY: 'category',
  INVALID_START_TIME: 'startsAt',
  EVENT_START_IN_PAST: 'startsAt',
  INVALID_PRICE: 'price',
  INVALID_SEAT_COUNT: 'seats',
};

export type SaveMode = 'created' | 'saved';

interface EventFormPanelProps {
  /** The event being edited, or undefined to create a new one. */
  event?: EventSummary;
  onSaved(event: EventSummary, mode: SaveMode): void;
  onCancel(): void;
}

/** Create or edit an event. Seats are set only on creation; later, use "Add seats". */
export function EventFormPanel({ event, onSaved, onCancel }: EventFormPanelProps) {
  const { adminApi } = useApi();
  const isNew = event === undefined;
  const title = isNew ? 'New event' : `Edit ${event.name}`;
  const [form, setForm] = useState<EventForm>(() =>
    event ? eventFormFromEvent(event) : EMPTY_EVENT_FORM,
  );
  const [errors, setErrors] = useState<EventFormErrors>({});
  const [formError, setFormError] = useState<string>();
  const [isSaving, setIsSaving] = useState(false);
  const panel = useRef<HTMLFormElement>(null);

  // Bring the form into view and focus its first field, wherever the admin clicked.
  useEffect(() => {
    panel.current?.querySelector<HTMLElement>('input, select')?.focus();
  }, []);

  function update<K extends keyof EventForm>(key: K, value: EventForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    const element = submitEvent.currentTarget;
    const found = validateEventForm(form, { isNew, now: Date.now() });
    flushSync(() => {
      setErrors(found);
      setFormError(undefined);
    });
    if (Object.keys(found).length > 0) {
      focusFirstInvalidField(element);
      return;
    }

    setIsSaving(true);
    try {
      const saved = isNew
        ? await adminApi.createEvent(toNewEvent(form))
        : await adminApi.updateEvent(event.id, toEventDetails(form));
      onSaved(saved, isNew ? 'created' : 'saved');
    } catch (error) {
      const field = error instanceof ApiError ? FIELD_FOR_ERROR_CODE[error.code] : undefined;
      flushSync(() => {
        if (field) setErrors({ [field]: errorMessage(error) });
        else setFormError(errorMessage(error));
        setIsSaving(false);
      });
      if (field) focusFirstInvalidField(element);
    }
  }

  return (
    <form
      ref={panel}
      aria-label={title}
      noValidate
      onSubmit={handleSubmit}
      className="rounded-3xl border border-brand/20 bg-mint p-6"
    >
      <h2 className="text-2xl">{title}</h2>
      {formError && (
        <div className="mt-4">
          <Alert>{formError}</Alert>
        </div>
      )}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <TextField
          label="Code"
          value={form.code}
          onChange={(change) => update('code', change.target.value)}
          error={errors.code}
          hint="Unique. Letters, digits and hyphens, like ROCK-2027."
        />
        <TextField
          label="Name"
          value={form.name}
          onChange={(change) => update('name', change.target.value)}
          error={errors.name}
        />
        <TextField
          label="Venue"
          value={form.venue}
          onChange={(change) => update('venue', change.target.value)}
          error={errors.venue}
        />
        <SelectField
          label="Category"
          options={CATEGORY_OPTIONS}
          value={form.category}
          onChange={(change) => update('category', change.target.value as EventCategory | '')}
          error={errors.category}
        />
        <TextField
          label="Starts at"
          type="datetime-local"
          value={form.startsAt}
          onChange={(change) => update('startsAt', change.target.value)}
          error={errors.startsAt}
          hint="In your local time."
        />
        <TextField
          label="Price (₹)"
          inputMode="decimal"
          value={form.price}
          onChange={(change) => update('price', change.target.value)}
          error={errors.price}
          hint="Per ticket. 0 for a free event."
        />
        {isNew && (
          <TextField
            label="Seats"
            inputMode="numeric"
            value={form.seats}
            onChange={(change) => update('seats', change.target.value)}
            error={errors.seats}
            hint="You can add more later."
          />
        )}
      </div>
      <div className="mt-6 flex gap-3">
        <Button type="submit" isLoading={isSaving} loadingText="Saving…">
          {isNew ? 'Create event' : 'Save changes'}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
