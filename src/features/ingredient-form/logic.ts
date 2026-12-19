import { z } from 'zod';

import type { IngredientPatch, NewIngredient } from '@/data';
import {
  addDays,
  AMBIGUOUS_COMMA_MESSAGE,
  CATEGORIES,
  INGREDIENT_STATES,
  parseQuantityText,
  roundQuantity,
  toISODate,
  UNITS,
  type Category,
  type IngredientState,
  type IngredientStatus,
  type Unit,
} from '@/domain';

/** Form values. Quantity and expiry stay as text so partial input never fights the user. */
export interface IngredientFormValues {
  name: string;
  category: Category;
  quantity: string;
  unit: Unit;
  state: IngredientState;
  /** '' for no expiry date, otherwise `YYYY-MM-DD`. */
  expiry: string;
}

/**
 * Parses a user-entered amount with the app-wide rule in domain parseQuantityText() ("1,5" is 1.5,
 * "1,000" is rejected). NaN when blank, not a number or ambiguous.
 */
export function parseAmount(text: string): number {
  const parsed = parseQuantityText(text);
  return parsed.ok ? parsed.value : Number.NaN;
}

/** Why parseAmount() rejected `text`, worded for the field; `fallback` covers blank and non-numbers. */
export function amountError(text: string, fallback: string): string {
  const parsed = parseQuantityText(text);
  return !parsed.ok && parsed.reason === 'ambiguous_comma' ? AMBIGUOUS_COMMA_MESSAGE : fallback;
}

/** Up to two decimals, trailing zeros dropped: 1.5, 250, 0.33. */
export function formatAmount(value: number): string {
  return String(Math.round(value * 100) / 100);
}

/**
 * An amount for an editable text field, at the precision quantities are stored (4 decimals).
 * `formatAmount` is for display only: putting its 2-decimal value back in a field and saving it
 * would silently change the stored number (0.125 would become 0.13).
 */
export function formatInputAmount(value: number): string {
  return String(roundQuantity(value));
}

/** "250 g", "1.5 pc". */
export function formatQuantity(value: number, unit: Unit): string {
  return `${formatAmount(value)} ${unit}`;
}

/** True for a real calendar date in `YYYY-MM-DD` form. */
export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return addDays(value, 0) === value;
}

/**
 * Typical shelf life in days for a new item, or null when there is no sensible default.
 * State wins over category: any leftover keeps about 3 days whatever it was made from.
 */
export function suggestedExpiryDays(category: Category, state: IngredientState): number | null {
  if (state === 'leftover') return 3;
  if (state === 'cooked') return 4;
  if (state === 'frozen' || category === 'frozen') return 90;
  switch (category) {
    case 'seafood':
      return 1;
    case 'meat':
      return 2;
    case 'produce':
      return 5;
    case 'dairy':
      return 7;
    default:
      return null;
  }
}

export function suggestedExpiry(category: Category, state: IngredientState, today: Date): string {
  const days = suggestedExpiryDays(category, state);
  return days === null ? '' : addDays(toISODate(today), days);
}

/** Quick expiry choices; `days: null` clears the date. */
export const EXPIRY_CHOICES: readonly { label: string; days: number | null }[] = [
  { label: 'Today', days: 0 },
  { label: 'In 3 days', days: 3 },
  { label: 'In a week', days: 7 },
  { label: 'In 2 weeks', days: 14 },
  { label: 'In a month', days: 30 },
  { label: 'None', days: null },
];

export function expiryForChoice(days: number | null, today: Date): string {
  return days === null ? '' : addDays(toISODate(today), days);
}

/** The amount already taken off an item (used or wasted), never negative. */
export function usedSoFar(item: { quantity: number; quantity_remaining: number }): number {
  return roundQuantity(Math.max(0, item.quantity - item.quantity_remaining));
}

/**
 * `quantity_remaining` after the total is edited. The amount already used is a fact (it has
 * events behind it), so it is kept and the remainder follows the new total, clamped to
 * [0, quantity]. A finished item stays at 0.
 */
export function remainingAfterQuantityEdit(
  item: { quantity: number; quantity_remaining: number; status: IngredientStatus },
  newQuantity: number,
): number {
  if (item.status !== 'active') return 0;
  const remaining = newQuantity - usedSoFar(item);
  return roundQuantity(Math.min(newQuantity, Math.max(0, remaining)));
}

export interface SchemaOptions {
  /** Edit mode for an active, partly used item: the new total must exceed this. */
  used?: number;
}

export function makeIngredientSchema({ used = 0 }: SchemaOptions = {}) {
  return z
    .object({
      name: z.string().trim().min(1, 'Give it a name').max(80, 'Keep it under 80 characters'),
      category: z.enum(CATEGORIES, 'Pick a category'),
      quantity: z.string(),
      unit: z.enum(UNITS, 'Pick a unit'),
      state: z.enum(INGREDIENT_STATES, 'Pick a state'),
      expiry: z.string(),
    })
    .superRefine((v, ctx) => {
      const q = parseAmount(v.quantity);
      if (Number.isNaN(q)) {
        ctx.addIssue({ code: 'custom', path: ['quantity'], message: amountError(v.quantity, 'Enter a number, for example 250') });
      } else if (q <= 0) {
        ctx.addIssue({ code: 'custom', path: ['quantity'], message: 'Must be more than 0' });
      } else if (q > 100_000) {
        ctx.addIssue({ code: 'custom', path: ['quantity'], message: 'That is a lot. Check the amount' });
      } else if (used > 0 && q <= used) {
        ctx.addIssue({
          code: 'custom',
          path: ['quantity'],
          message: `${formatQuantity(used, v.unit)} is already used. Enter more than that, or mark it used instead`,
        });
      }
      const expiry = v.expiry.trim();
      if (expiry !== '' && !isValidISODate(expiry)) {
        const message = /^\d{4}-\d{2}-\d{2}$/.test(expiry) ? 'That date does not exist' : 'Enter the date as YYYY-MM-DD';
        ctx.addIssue({ code: 'custom', path: ['expiry'], message });
      }
    });
}

export function defaultFormValues(today: Date): IngredientFormValues {
  return {
    name: '',
    category: 'produce',
    quantity: '1',
    unit: 'pc',
    state: 'raw',
    expiry: suggestedExpiry('produce', 'raw', today),
  };
}

export function valuesFromIngredient(item: {
  name: string;
  category: Category;
  quantity: number;
  unit: Unit;
  state: IngredientState;
  expiry_date: string | null;
}): IngredientFormValues {
  return {
    name: item.name,
    category: item.category,
    quantity: formatInputAmount(item.quantity),
    unit: item.unit,
    state: item.state,
    expiry: item.expiry_date ?? '',
  };
}

export function toNewIngredient(values: IngredientFormValues): NewIngredient {
  return {
    name: values.name.trim(),
    category: values.category,
    quantity: roundQuantity(parseAmount(values.quantity)),
    unit: values.unit,
    state: values.state,
    expiry_date: values.expiry.trim() || null,
  };
}

export function toIngredientPatch(
  values: IngredientFormValues,
  existing: { quantity: number; quantity_remaining: number; status: IngredientStatus },
): IngredientPatch {
  const quantity = roundQuantity(parseAmount(values.quantity));
  return {
    name: values.name.trim(),
    category: values.category,
    quantity,
    quantity_remaining: remainingAfterQuantityEdit(existing, quantity),
    unit: values.unit,
    state: values.state,
    expiry_date: values.expiry.trim() || null,
  };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Sat 21 Dec", with the year added when it differs from today's. Locale-free on purpose. */
export function formatDay(isoDate: string, today: Date): string {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const base = `${WEEKDAYS[date.getDay()]} ${d} ${MONTHS[m - 1]}`;
  return y === today.getFullYear() ? base : `${base} ${y}`;
}

/**
 * True when a Supabase error means "no such ingredient for this user": no rows from `.single()`
 * (PGRST116) or an id that is not a uuid (22P02). RLS hides other users' rows the same way.
 */
export function isNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== 'object' || !('code' in error)) return false;
  return error.code === 'PGRST116' || error.code === '22P02';
}
