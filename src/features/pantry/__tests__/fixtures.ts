import type { Ingredient, RecipeWithLines } from '@/data';

let n = 0;
/** A full ingredient row for screen tests. */
export function ingredientRow(overrides: Partial<Ingredient> = {}): Ingredient {
  n += 1;
  return {
    id: `ing-${n}`,
    user_id: 'u1',
    name: `Item ${n}`,
    key: `item ${n}`,
    category: 'produce',
    quantity: 1,
    quantity_remaining: 1,
    unit: 'pc',
    state: 'raw',
    status: 'active',
    expiry_date: null,
    created_at: '2027-01-01T07:00:00',
    updated_at: '2027-01-02T07:00:00',
    finished_at: null,
    ...overrides,
  };
}

export function recipeRow(id: string, keys: string[], minutes = 25): RecipeWithLines {
  return {
    id,
    slug: id,
    title: id,
    serves: 2,
    minutes,
    steps: [],
    tags: [],
    lines: keys.map((key, i) => ({ id: `${id}-${i}`, recipe_id: id, key, name: key, quantity: 1, unit: 'pc', optional: false })),
  } as RecipeWithLines;
}

/** The parts of a React Query result the screens read. */
export function queryResult<T>(state: { data?: T; error?: Error; pending?: boolean }) {
  const pending = state.pending ?? false;
  const isError = !!state.error;
  return {
    data: state.data,
    error: state.error ?? null,
    isPending: pending,
    isError,
    isSuccess: !pending && !isError,
    refetch: jest.fn().mockResolvedValue(undefined),
  };
}
