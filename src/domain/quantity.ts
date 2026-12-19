/**
 * Parsing of quantities people type (ingredient form, "use some", grocery items). One rule for
 * the whole app:
 *
 * - A dot is the decimal separator: "1.5", ".5", "2." are fine.
 * - A comma is a decimal separator only when one or two digits follow it at the end: "1,5" is 1.5,
 *   "0,25" is 0.25.
 * - Anything else with a comma is rejected, never guessed. "1,000" could be a thousand or one, so
 *   it gets a message instead of silently reading as 1.
 */
export type QuantityParse =
  | { ok: true; value: number }
  | { ok: false; reason: 'empty' | 'invalid' | 'ambiguous_comma' };

const DECIMAL_COMMA = /^(\d*),(\d{1,2})$/;
const PLAIN_NUMBER = /^(\d+\.?\d*|\.\d+)$/;

export function parseQuantityText(text: string): QuantityParse {
  const trimmed = text.trim();
  if (trimmed === '') return { ok: false, reason: 'empty' };
  let cleaned = trimmed;
  if (trimmed.includes(',')) {
    const match = DECIMAL_COMMA.exec(trimmed);
    if (!match) return { ok: false, reason: /^[\d.,]+$/.test(trimmed) ? 'ambiguous_comma' : 'invalid' };
    cleaned = `${match[1] || '0'}.${match[2]}`;
  }
  if (!PLAIN_NUMBER.test(cleaned)) return { ok: false, reason: 'invalid' };
  const value = Number(cleaned);
  return Number.isFinite(value) ? { ok: true, value } : { ok: false, reason: 'invalid' };
}

/** Message for an input parseQuantityText() calls ambiguous ("1,000"). */
export const AMBIGUOUS_COMMA_MESSAGE = 'Use a comma only for decimals (1,5). Write a thousand as 1000';
