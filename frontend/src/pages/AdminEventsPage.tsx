import { useState } from 'react';
import { errorMessage } from '../api/error-message';
import type { EventSummary } from '../api/types';
import { useApi } from '../api/useApi';
import { AddSeatsControl } from '../components/admin/AddSeatsControl';
import { AdminEventRow } from '../components/admin/AdminEventRow';
import { EventFormPanel, type SaveMode } from '../components/admin/EventFormPanel';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { ConfirmAction } from '../components/ui/ConfirmAction';
import { useEvents } from '../hooks/useEvents';

type Editor = { mode: 'create' } | { mode: 'edit'; event: EventSummary } | null;

interface RowNotice {
  tone: 'success' | 'error';
  text: string;
}

/** Admin view of upcoming events: create, edit, add seats, delete. */
export function AdminEventsPage() {
  const { events, isLoading, error, reload } = useEvents(undefined);
  const [editor, setEditor] = useState<Editor>(null);
  const { adminApi } = useApi();
  const [notice, setNotice] = useState<string>();
  // Kept per event, so a message stays on its row after the list refreshes.
  const [rowNotices, setRowNotices] = useState<Record<string, RowNotice>>({});

  function noteOn(eventId: string, rowNotice: RowNotice) {
    setRowNotices((current) => ({ ...current, [eventId]: rowNotice }));
  }

  async function deleteEvent(event: EventSummary) {
    try {
      await adminApi.deleteEvent(event.id);
      setNotice(`Deleted ${event.name}.`);
      reload();
    } catch (failure) {
      noteOn(event.id, { tone: 'error', text: errorMessage(failure) });
    }
  }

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
                    <>
                      {rowNotices[event.id] && (
                        <div className="w-full">
                          <Alert tone={rowNotices[event.id]?.tone}>
                            {rowNotices[event.id]?.text}
                          </Alert>
                        </div>
                      )}
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setNotice(undefined);
                          setEditor({ mode: 'edit', event });
                        }}
                      >
                        Edit
                      </Button>
                      <AddSeatsControl
                        event={event}
                        onAdded={(updated, added) => {
                          noteOn(event.id, {
                            tone: 'success',
                            text: `Added ${added} ${added === 1 ? 'seat' : 'seats'}. ${updated.seatsAvailable} ${
                              updated.seatsAvailable === 1 ? 'seat is' : 'seats are'
                            } now available.`,
                          });
                          reload();
                        }}
                        onFailed={(text) => noteOn(event.id, { tone: 'error', text })}
                      />
                      <ConfirmAction
                        triggerLabel="Delete"
                        question={`Delete ${event.name}? This cannot be undone.`}
                        keepLabel="Keep event"
                        confirmLabel="Yes, delete event"
                        busyLabel="Deleting…"
                        onConfirm={() => deleteEvent(event)}
                      />
                    </>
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
