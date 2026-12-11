CREATE TABLE events (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Human-facing identifier, e.g. "COLDPLAY-MUM-2027". Unique across all events.
  code            TEXT        NOT NULL CHECK (code ~ '^[A-Z0-9-]{3,30}$'),
  name            TEXT        NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 150),
  venue           TEXT        NOT NULL CHECK (char_length(trim(venue)) BETWEEN 1 AND 150),
  category        TEXT        NOT NULL
                  CHECK (category IN ('concert', 'conference', 'sports', 'theatre', 'comedy', 'other')),
  starts_at       TIMESTAMPTZ NOT NULL,
  -- Money is stored in the smallest currency unit to avoid floating-point errors.
  price_cents     INTEGER     NOT NULL CHECK (price_cents >= 0),
  -- Last line of defence against overselling: the count can never go negative.
  seats_available INTEGER     NOT NULL CHECK (seats_available >= 0),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT events_code_key UNIQUE (code)
);

-- Upcoming-events listing and date-range search.
CREATE INDEX events_starts_at_idx ON events (starts_at);
-- Category filter.
CREATE INDEX events_category_idx ON events (category);

CREATE TRIGGER events_set_updated_at
  BEFORE UPDATE ON events
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
