import { daysSince, daysUntil } from './dates';
import type { PantryItem, Urgency } from './types';

/** Lower is more urgent. Useful for sorting. */
export const URGENCY_RANK: Readonly<Record<Urgency, number>> = {
  expired: 0,
  urgent: 1,
  soon: 2,
  fine: 3,
  none: 4,
};

/** expired (< 0 days), urgent (0 to 2), soon (3 to 5), fine (> 5), none (no expiry date). */
export function urgency(ingredient: Pick<PantryItem, 'expiry_date'>, today: Date): Urgency {
  if (!ingredient.expiry_date) return 'none';
  const days = daysUntil(ingredient.expiry_date, today);
  if (days < 0) return 'expired';
  if (days <= 2) return 'urgent';
  if (days <= 5) return 'soon';
  return 'fine';
}

/** The word that always accompanies urgency colour: "expired", "today", "1 day", "4 days", or null. */
export function urgencyLabel(ingredient: Pick<PantryItem, 'expiry_date'>, today: Date): string | null {
  if (!ingredient.expiry_date) return null;
  const days = daysUntil(ingredient.expiry_date, today);
  if (days < 0) return 'expired';
  if (days === 0) return 'today';
  return days === 1 ? '1 day' : `${days} days`;
}

export type AtRiskReason = 'expired' | 'urgent' | 'soon' | 'partly_used' | 'forgotten';

export interface AtRiskItem<T extends PantryItem = PantryItem> {
  item: T;
  urgency: Urgency;
  /** Days until expiry, or null with no expiry date. */
  days: number | null;
  reasons: AtRiskReason[];
}

/** Partly used items untouched for this many days are at risk. */
export const PARTLY_USED_IDLE_DAYS = 3;
/** Items not updated for this many days are "forgotten". */
export const FORGOTTEN_DAYS = 14;

export function isPartlyUsed(item: Pick<PantryItem, 'quantity' | 'quantity_remaining'>): boolean {
  return item.quantity_remaining < item.quantity;
}

/**
 * Active items that are expired, urgent or soon; partly used and untouched for 3+ days;
 * or not updated for 14+ days. Each carries its reasons. Most urgent first.
 */
export function atRisk<T extends PantryItem>(ingredients: readonly T[], today: Date): AtRiskItem<T>[] {
  const results: AtRiskItem<T>[] = [];
  for (const item of ingredients) {
    if (item.status !== 'active') continue;
    const level = urgency(item, today);
    const reasons: AtRiskReason[] = [];
    if (level === 'expired' || level === 'urgent' || level === 'soon') reasons.push(level);
    const idle = daysSince(item.updated_at, today);
    if (isPartlyUsed(item) && idle >= PARTLY_USED_IDLE_DAYS) reasons.push('partly_used');
    if (idle >= FORGOTTEN_DAYS) reasons.push('forgotten');
    if (reasons.length === 0) continue;
    results.push({
      item,
      urgency: level,
      days: item.expiry_date ? daysUntil(item.expiry_date, today) : null,
      reasons,
    });
  }
  return results.sort(
    (a, b) =>
      URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency] ||
      (a.days ?? Infinity) - (b.days ?? Infinity) ||
      b.reasons.length - a.reasons.length ||
      a.item.name.localeCompare(b.item.name),
  );
}
