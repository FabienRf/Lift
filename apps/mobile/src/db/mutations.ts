/**
 * Local write helpers.
 *
 * Sync was removed so `trackUpsert*` and `trackDelete` are no-ops; `touch()`
 * and `notDeleted()` remain for all local repositories.
 */

import { isNull } from 'drizzle-orm';

/** Timestamp + sync-state stamp applied to every local write. */
export function touch(): { updatedAt: number; syncState: 'pending' } {
  return { updatedAt: Date.now(), syncState: 'pending' };
}

interface TrackedRow {
  id: string;
  updatedAt: number;
  [key: string]: unknown;
}

export async function trackUpsert(_table: string, _row: TrackedRow): Promise<void> {}

export async function trackUpsertMany(_table: string, _rows: TrackedRow[]): Promise<void> {}

export async function trackDelete(
  _table: string,
  _rowId: string,
  _updatedAt: number,
): Promise<void> {}

export async function trackUpsertCoalesced(_table: string, _row: TrackedRow): Promise<void> {}

/** Standard predicate for "not soft-deleted", used by every read query. */
export function notDeleted<T extends { deletedAt: unknown }>(table: T) {
  return isNull(table.deletedAt as Parameters<typeof isNull>[0]);
}
