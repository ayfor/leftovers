import { roundQuantity } from './units';
import type { IngredientEventKind, IngredientStatus, PantryItem } from './types';

export interface IngredientEventResult {
  quantity: number;
  quantity_remaining: number;
  status: IngredientStatus;
  finished_at: string | null;
}

/**
 * The ingredient fields after logging an event.
 * - use / waste: `amount` (>= 0) is taken off `quantity_remaining`, floored at 0. Reaching 0
 *   finishes the item as `used` or `wasted` and stamps `finished_at`. Partial waste stays active.
 * - adjust: `amount` is a signed correction to `quantity_remaining` (floored at 0). It never
 *   finishes the item; `quantity` grows if the remainder exceeds it.
 * `now` is an ISO timestamp, passed in like `today`.
 */
export function applyIngredientEvent(
  item: Pick<PantryItem, 'quantity' | 'quantity_remaining' | 'status'> & { finished_at?: string | null },
  kind: IngredientEventKind,
  amount: number,
  now: string,
): IngredientEventResult {
  if (!Number.isFinite(amount)) throw new Error('Event amount must be a finite number');
  if (kind !== 'adjust' && amount < 0) throw new Error(`A ${kind} amount cannot be negative`);

  if (kind === 'adjust') {
    const remaining = roundQuantity(Math.max(0, item.quantity_remaining + amount));
    return {
      quantity: Math.max(item.quantity, remaining),
      quantity_remaining: remaining,
      status: item.status,
      finished_at: item.finished_at ?? null,
    };
  }

  const remaining = roundQuantity(Math.max(0, item.quantity_remaining - amount));
  const finished = remaining === 0;
  return {
    quantity: item.quantity,
    quantity_remaining: remaining,
    status: finished ? (kind === 'use' ? 'used' : 'wasted') : item.status,
    finished_at: finished ? now : (item.finished_at ?? null),
  };
}
