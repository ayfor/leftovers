import { roundQuantity, toISODate, type IngredientEventKind, type Unit } from '@/domain';
import { amountError, formatAmount, formatDay, formatQuantity, parseAmount } from '@/features/ingredient-form/logic';

/** Tolerance for comparing user amounts with stored numerics. */
const EPSILON = 1e-9;

export type AmountCheck = { ok: true; amount: number } | { ok: false; error: string };

/** Validates a "use some" amount against what is left. */
export function checkUseAmount(text: string, remaining: number, unit: Unit): AmountCheck {
  const amount = parseAmount(text);
  if (Number.isNaN(amount)) return { ok: false, error: amountError(text, 'Enter a number, for example 100') };
  if (amount <= 0) return { ok: false, error: 'Must be more than 0' };
  // Amounts are shown to 2 decimals but stored to 4. An amount within display rounding of what
  // is left means "all of it": otherwise typing the shown "0.44" against 0.4375 left is rejected
  // as "Only 0.44 left", and typing 0.43 leaves an active item reading "0 of 1 pc".
  if (formatAmount(Math.abs(remaining - amount)) === '0') return { ok: true, amount: remaining };
  if (amount > remaining + EPSILON) {
    return { ok: false, error: `Only ${formatQuantity(remaining, unit)} left` };
  }
  return { ok: true, amount: Math.min(amount, remaining) };
}

/** Quick choices for "use some": a quarter, half and all of what is left. Duplicates dropped. */
export function quickAmounts(remaining: number): { label: string; amount: number }[] {
  const choices = [
    { label: 'Quarter', amount: roundQuantity(remaining / 4) },
    { label: 'Half', amount: roundQuantity(remaining / 2) },
    { label: 'All', amount: remaining },
  ];
  return choices.filter((c, i) => c.amount > 0 && choices.findIndex((o) => o.amount === c.amount) === i);
}

/** "Used 200 g", "Wasted 1 pc", "Adjusted +50 g". */
export function eventLabel(kind: IngredientEventKind, amount: number, unit: Unit): string {
  if (kind === 'use') return `Used ${formatQuantity(amount, unit)}`;
  if (kind === 'waste') return `Wasted ${formatQuantity(amount, unit)}`;
  const sign = amount >= 0 ? '+' : '−';
  return `Adjusted ${sign}${formatAmount(Math.abs(amount))} ${unit}`;
}

/** Event or finish time as a day, for example "Sat 21 Dec". */
export function dayOf(timestamp: string, today: Date): string {
  return formatDay(toISODate(new Date(timestamp)), today);
}

/** "300 of 500 g". */
export function remainingOfTotal(remaining: number, total: number, unit: Unit): string {
  return `${formatAmount(remaining)} of ${formatQuantity(total, unit)}`;
}
