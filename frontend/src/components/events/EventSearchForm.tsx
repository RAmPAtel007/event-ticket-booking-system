import { type FormEvent, useState } from 'react';
import { flushSync } from 'react-dom';
import { EVENT_CATEGORIES, type EventCategory } from '../../api/types';
import {
  EMPTY_FILTER_FORM,
  type FilterErrors,
  type FilterForm,
  validateFilterForm,
} from '../../lib/event-filters';
import { Button } from '../ui/Button';
import { focusFirstInvalidField } from '../ui/focus';
import { SelectField } from '../ui/SelectField';
import { TextField } from '../ui/TextField';

const CATEGORY_OPTIONS = [
  { value: '', label: 'Any category' },
  ...EVENT_CATEGORIES.map((category) => ({
    value: category,
    label: category.charAt(0).toUpperCase() + category.slice(1),
  })),
];

interface EventSearchFormProps {
  initial: FilterForm;
  /** Called only with a form that passed its checks. */
  onSearch(form: FilterForm): void;
  onClear(): void;
  canClear: boolean;
}

/** Filters for the dashboard. Text is matched partially and ignoring case by the API. */
export function EventSearchForm({ initial, onSearch, onClear, canClear }: EventSearchFormProps) {
  const [form, setForm] = useState<FilterForm>(initial);
  const [errors, setErrors] = useState<FilterErrors>(() => validateFilterForm(initial));

  function update<K extends keyof FilterForm>(key: K, value: FilterForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const found = validateFilterForm(form);
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0) {
      focusFirstInvalidField(formElement);
      return;
    }
    onSearch(form);
  }

  function handleClear() {
    setForm(EMPTY_FILTER_FORM);
    setErrors({});
    onClear();
  }

  return (
    <form
      role="search"
      aria-label="Search events"
      noValidate
      onSubmit={handleSubmit}
      className="rounded-3xl bg-sand p-6"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <TextField
          label="Event name"
          value={form.name}
          onChange={(event) => update('name', event.target.value)}
          placeholder="e.g. Rock Night"
        />
        <TextField
          label="Venue"
          value={form.venue}
          onChange={(event) => update('venue', event.target.value)}
          placeholder="e.g. Mumbai"
        />
        <SelectField
          label="Category"
          options={CATEGORY_OPTIONS}
          value={form.category}
          onChange={(event) => update('category', event.target.value as EventCategory | '')}
        />
        <div className="grid grid-cols-2 gap-4">
          <TextField
            label="Min price (₹)"
            inputMode="decimal"
            value={form.min}
            onChange={(event) => update('min', event.target.value)}
            error={errors.min}
          />
          <TextField
            label="Max price (₹)"
            inputMode="decimal"
            value={form.max}
            onChange={(event) => update('max', event.target.value)}
            error={errors.max}
          />
        </div>
        <TextField
          label="From date"
          type="date"
          value={form.from}
          onChange={(event) => update('from', event.target.value)}
          error={errors.from}
        />
        <TextField
          label="To date"
          type="date"
          value={form.to}
          onChange={(event) => update('to', event.target.value)}
          error={errors.to}
        />
        <div className="flex items-end gap-3 sm:col-span-2">
          <Button type="submit">Search</Button>
          {canClear && (
            <Button variant="secondary" onClick={handleClear}>
              Clear filters
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
