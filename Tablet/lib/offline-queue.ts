import type { QueuedSubmission, SubmitSalePayload } from './types';
import { submitSale } from './api';

const QUEUE_PREFIX = 'q_';

/** Lazy load idb-keyval only on client side */
async function getIdb() {
  const { get, set, del, keys, entries } = await import('idb-keyval');
  return { get, set, del, keys, entries };
}

/* ----- Queue Operations ----- */

export async function enqueue(
  clientTxId: string,
  clientExpenseId: string | null,
  payload: SubmitSalePayload
): Promise<void> {
  const { set } = await getIdb();
  const item: QueuedSubmission = {
    id: QUEUE_PREFIX + clientTxId,
    client_tx_id: clientTxId,
    client_expense_id: clientExpenseId,
    payload,
    created_at_local: new Date().toISOString(),
    retry_count: 0,
    status: 'pending',
  };
  await set(item.id, item);
}

export async function markSynced(id: string): Promise<void> {
  const { del } = await getIdb();
  await del(id);
}

export async function getPendingCount(): Promise<number> {
  if (typeof window === 'undefined') return 0;
  const { keys } = await getIdb();
  const allKeys = await keys();
  return allKeys.filter((k) => String(k).startsWith(QUEUE_PREFIX)).length;
}

export async function getPendingItems(): Promise<QueuedSubmission[]> {
  const { entries } = await getIdb();
  const all = await entries();
  return all
    .filter(([k]) => String(k).startsWith(QUEUE_PREFIX))
    .map(([, v]) => v as QueuedSubmission)
    .filter((item) => item.status === 'pending')
    .sort((a, b) => a.created_at_local.localeCompare(b.created_at_local));
}

/* ----- Retry Engine ----- */

const BACKOFF_MS = [2000, 4000, 8000, 16000, 32000, 60000];
let retryTimer: ReturnType<typeof setTimeout> | null = null;

function getDelay(retryCount: number): number {
  return BACKOFF_MS[Math.min(retryCount, BACKOFF_MS.length - 1)];
}

export async function processQueue(
  onCountChange?: (count: number) => void
): Promise<void> {
  const { set } = await getIdb();
  const items = await getPendingItems();
  if (items.length === 0) return;

  for (const item of items) {
    try {
      const result = await submitSale(item.payload);
      if (result.ok || result.duplicate) {
        await markSynced(item.id);
      } else {
        item.retry_count += 1;
        await set(item.id, item);
      }
    } catch {
      item.retry_count += 1;
      await set(item.id, item);
    }
  }

  const remaining = await getPendingCount();
  onCountChange?.(remaining);

  if (remaining > 0) {
    const maxRetry = Math.max(...items.map((i) => i.retry_count));
    scheduleRetry(getDelay(maxRetry), onCountChange);
  }
}

function scheduleRetry(delayMs: number, onCountChange?: (count: number) => void): void {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = setTimeout(() => processQueue(onCountChange), delayMs);
}

export function startQueueProcessor(onCountChange?: (count: number) => void): void {
  if (typeof window === 'undefined') return;
  processQueue(onCountChange);
  window.addEventListener('online', () => processQueue(onCountChange));
}
