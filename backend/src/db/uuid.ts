const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Ids are UUIDs, so anything else cannot match a row; checking first avoids a cast error. */
export function isUuid(id: string): boolean {
  return UUID_PATTERN.test(id);
}
