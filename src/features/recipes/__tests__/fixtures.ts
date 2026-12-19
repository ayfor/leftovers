import type { Ingredient, RecipeWithLines } from '@/data';
import { normaliseKey, type Unit } from '@/domain';

/** Saturday 2027-01-02, 08:00 local. */
export const TODAY = new Date(2027, 0, 2, 8, 0, 0);

let n = 0;
export function pantryItem(name: string, overrides: Partial<Ingredient> = {}): Ingredient {
  n += 1;
  return {
    id: `ing-${n}`,
    user_id: 'u1',
    name,
    key: normaliseKey(name),
    category: 'produce',
    quantity: 1,
    quantity_remaining: 1,
    unit: 'pc',
    state: 'raw',
    status: 'active',
    expiry_date: null,
    created_at: '2027-01-02T07:00:00',
    updated_at: '2027-01-02T07:00:00',
    finished_at: null,
    ...overrides,
  };
}

type L = [string, number, Unit, boolean?];

export function recipeRow(
  id: string,
  title: string,
  lines: L[],
  extra: Partial<Omit<RecipeWithLines, 'lines'>> = {},
): RecipeWithLines {
  return {
    id,
    slug: id,
    title,
    serves: 2,
    minutes: 20,
    steps: ['Chop.', 'Cook.', 'Eat.'],
    tags: ['quick'],
    ...extra,
    lines: lines.map(([name, quantity, unit, optional = false], i) => ({
      id: `${id}-l${i}`,
      recipe_id: id,
      key: normaliseKey(name),
      name,
      quantity,
      unit,
      optional,
    })),
  };
}
