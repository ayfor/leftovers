import type { PantryItem, RecipeInput, RecipeLine } from '../types';

/** Saturday 2027-01-02, 08:00 local. */
export const TODAY = new Date(2027, 0, 2, 8, 0, 0);

let n = 0;
export function item(overrides: Partial<PantryItem> = {}): PantryItem {
  n += 1;
  return {
    id: `i${n}`,
    name: overrides.key ?? `item ${n}`,
    key: `item ${n}`,
    quantity: 1,
    quantity_remaining: 1,
    unit: 'pc',
    state: 'raw',
    status: 'active',
    expiry_date: null,
    updated_at: '2027-01-02T07:00:00',
    ...overrides,
  };
}

export function line(key: string, quantity: number, unit: RecipeLine['unit'], optional = false): RecipeLine {
  return { key, name: key, quantity, unit, optional };
}

export function recipe(id: string, lines: RecipeLine[], minutes = 20): RecipeInput {
  return { id, title: id, minutes, lines };
}
