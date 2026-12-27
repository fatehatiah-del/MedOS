/*
 * Splitting large imports into requests the server accepts: Server Function
 * bodies are limited to 1 MB, so items go in batches of at most `maxItems`
 * and roughly `maxBytes` of JSON. One item is never split; every item lands
 * in exactly one batch, in order.
 */

export const CHUNK_BYTES = 600_000;

export function chunked<T>(items: readonly T[], maxItems: number, maxBytes = CHUNK_BYTES): T[][] {
  const batches: T[][] = [];
  let batch: T[] = [];
  let bytes = 0;
  for (const item of items) {
    const size = JSON.stringify(item).length + 1;
    if (batch.length > 0 && (batch.length >= maxItems || bytes + size > maxBytes)) {
      batches.push(batch);
      batch = [];
      bytes = 0;
    }
    batch.push(item);
    bytes += size;
  }
  if (batch.length > 0) batches.push(batch);
  return batches;
}
