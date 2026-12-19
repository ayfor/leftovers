import type { GroceryItem, GroceryListWithItems, Ingredient, RecipeWithLines } from '@/data';

/** A settled query result for a mocked data hook. */
export function ok<T>(data: T) {
  return { data, isPending: false, isError: false, error: null, refetch: jest.fn() };
}
export function pending() {
  return { data: undefined, isPending: true, isError: false, error: null, refetch: jest.fn() };
}
export function failed(error: unknown) {
  return { data: undefined, isPending: false, isError: true, error, refetch: jest.fn() };
}
export function mutation(impl: (...args: unknown[]) => unknown = () => Promise.resolve(undefined)) {
  return { mutateAsync: jest.fn(impl), mutate: jest.fn(), isPending: false };
}

export function groceryItem(overrides: Partial<GroceryItem> = {}): GroceryItem {
  return {
    id: overrides.name ?? 'item',
    list_id: 'list-1',
    user_id: 'u1',
    key: overrides.name ?? 'item',
    name: 'item',
    quantity: 1,
    unit: 'pc',
    have_quantity: 0,
    checked: false,
    source_recipe_id: null,
    ...overrides,
  };
}

export function groceryList(overrides: Partial<GroceryListWithItems> = {}): GroceryListWithItems {
  return {
    id: 'list-1',
    user_id: 'u1',
    title: 'Weekend shop',
    created_at: '2027-01-01T10:00:00Z',
    completed_at: null,
    items: [],
    ...overrides,
  };
}

export function ingredient(overrides: Partial<Ingredient> = {}): Ingredient {
  return {
    id: `ing-${overrides.key ?? 'x'}`,
    user_id: 'u1',
    name: overrides.key ?? 'x',
    key: 'x',
    category: 'other',
    quantity: 1,
    quantity_remaining: 1,
    unit: 'pc',
    state: 'raw',
    status: 'active',
    expiry_date: null,
    created_at: '2027-01-01T00:00:00Z',
    updated_at: '2027-01-01T00:00:00Z',
    finished_at: null,
    ...overrides,
  };
}

export function recipeWithLines(
  id: string,
  title: string,
  lines: { key: string; quantity: number; unit: GroceryItem['unit'] }[],
): RecipeWithLines {
  return {
    id,
    slug: id,
    title,
    serves: 2,
    minutes: 20,
    steps: [],
    tags: [],
    lines: lines.map((l, n) => ({
      id: `${id}-${n}`,
      recipe_id: id,
      key: l.key,
      name: l.key,
      quantity: l.quantity,
      unit: l.unit,
      optional: false,
    })),
  };
}
