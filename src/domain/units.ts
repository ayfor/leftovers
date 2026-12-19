import type { Dimension, Unit } from './types';

/** Factor to the dimension's base unit (g, ml, pc). Volume uses metric kitchen measures. */
const UNIT_INFO: Readonly<Record<Unit, { dimension: Dimension; factor: number }>> = {
  g: { dimension: 'mass', factor: 1 },
  kg: { dimension: 'mass', factor: 1000 },
  ml: { dimension: 'volume', factor: 1 },
  l: { dimension: 'volume', factor: 1000 },
  tsp: { dimension: 'volume', factor: 5 },
  tbsp: { dimension: 'volume', factor: 15 },
  cup: { dimension: 'volume', factor: 250 },
  pc: { dimension: 'count', factor: 1 },
};

export function dimensionOf(unit: Unit): Dimension {
  return UNIT_INFO[unit].dimension;
}

/** Rounds away float noise (for example 0.1 + 0.2) to 4 decimal places. */
export function roundQuantity(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

/**
 * Converts within mass (g, kg), volume (ml, l, tsp, tbsp, cup) or count (pc).
 * Returns null across dimensions. tsp = 5 ml, tbsp = 15 ml, cup = 250 ml.
 */
export function convert(quantity: number, from: Unit, to: Unit): number | null {
  const a = UNIT_INFO[from];
  const b = UNIT_INFO[to];
  if (a.dimension !== b.dimension) return null;
  if (from === to) return quantity;
  return roundQuantity((quantity * a.factor) / b.factor);
}
