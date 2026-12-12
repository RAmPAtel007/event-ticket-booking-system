import { useState } from 'react';
import type { EventSummary } from '../api/types';
import { AdminEventRow } from '../components/admin/AdminEventRow';
import { EventFormPanel, type SaveMode } from '../components/admin/EventFormPanel';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { useEvents } from '../hooks/useEvents';

type Editor = { mode: 'create' } | { mode: 'edit'; event: EventSummary } | null;

/** Admin view of upcoming events: create, edit, add seats, delete. */
export function AdminEventsPage() {
  const { events, isLoading, error, reload } = useEvents(undefined);
  const [editor, setEditor] = useState<Editor>(null);
  const [notice, setNotice] = useState<string>();

  function handleSaved(event: EventSummary, mode: SaveMode) {
    setEditor(null);
    setNotice(`${mode === 'created' ? 'Created' : 'Saved'} ${event.name}.`);
    reload();
  }

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl">Manage events</h1>
          <p className="mt-2 text-muted">Create and update upcoming events and their seats.</p>
        </div>
        <Button
          onClick={() => {
            setNotice(undefined);
            setEditor({ mode: 'create' });
          }}
        >
          New event
        </Button>
      </div>

      {notice && (
        <div className="mt-6">
          <Alert tone="success">{notice}</Alert>
        </div>
      )}

      {editor && (
        <div className="mt-6">
          <EventFormPanel
            key={editor.mode === 'edit' ? editor.event.id : 'new'}
            event={editor.mode === 'edit' ? editor.event : undefined}
            onSaved={handleSaved}
            onCancel={() => setEditor(null)}
          />
        </div>
      )}

      <div className="mt-8">
        {error ? (
          <div className="flex flex-col items-start gap-4">
            <Alert>{error}</Alert>
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          </div>
        ) : isLoading && !events ? (
          <p role="status" className="text-muted">
            Loading events…
          </p>
        ) : events && events.length === 0 ? (
          <p className="rounded-3xl bg-sand p-10 text-center text-muted">
            No upcoming events. Create the first one.
          </p>
        ) : (
          <ul className="flex flex-col gap-4">
            {events?.map((event) => (
              <li key={event.id}>
                <AdminEventRow
                  event={event}
                  actions={
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setNotice(undefined);
                        setEditor({ mode: 'edit', event });
                      }}
                    >
                      Edit
                    </Button>
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
