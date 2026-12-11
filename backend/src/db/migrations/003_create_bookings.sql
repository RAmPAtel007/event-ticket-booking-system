CREATE TABLE bookings (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID        NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  -- RESTRICT: an event with bookings cannot be deleted, so payment history is never lost.
  event_id          UUID        NOT NULL REFERENCES events (id) ON DELETE RESTRICT,
  tickets           INTEGER     NOT NULL CHECK (tickets >= 1),
  -- Price per ticket at the moment of booking; later price changes do not affect it.
  unit_price_cents  INTEGER     NOT NULL CHECK (unit_price_cents >= 0),
  total_price_cents INTEGER     NOT NULL,
  status            TEXT        NOT NULL DEFAULT 'confirmed'
                    CHECK (status IN ('confirmed', 'cancelled')),
  booked_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  cancelled_at      TIMESTAMPTZ,

  CONSTRAINT bookings_total_matches_tickets
    CHECK (total_price_cents = tickets * unit_price_cents),
  -- A cancelled booking always has a cancellation time, and a confirmed one never does.
  CONSTRAINT bookings_cancelled_at_matches_status
    CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))
);

-- "My bookings", newest first.
CREATE INDEX bookings_user_id_booked_at_idx ON bookings (user_id, booked_at DESC);
-- Lookups by event (e.g. checking whether an event has bookings before deleting it).
CREATE INDEX bookings_event_id_idx ON bookings (event_id);
