/**
 * Domain types. Structural on purpose: database rows from `src/data` satisfy them,
 * and tests can build plain objects without touching Supabase.
 */

export const CATEGORIES = [
  'produce',
  'dairy',
  'meat',
  'seafood',
  'grain',
  'pantry',
  'frozen',
  'condiment',
  'beverage',
  'other',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const UNITS = ['g', 'kg', 'ml', 'l', 'tsp', 'tbsp', 'cup', 'pc'] as const;
export type Unit = (typeof UNITS)[number];

export const INGREDIENT_STATES = ['raw', 'cooked', 'leftover', 'frozen'] as const;
export type IngredientState = (typeof INGREDIENT_STATES)[number];

export const INGREDIENT_STATUSES = ['active', 'used', 'wasted'] as const;
export type IngredientStatus = (typeof INGREDIENT_STATUSES)[number];

export const INGREDIENT_EVENT_KINDS = ['use', 'waste', 'adjust'] as const;
export type IngredientEventKind = (typeof INGREDIENT_EVENT_KINDS)[number];

export type Dimension = 'mass' | 'volume' | 'count';

export type Urgency = 'expired' | 'urgent' | 'soon' | 'fine' | 'none';

/** A pantry ingredient as the domain needs it. `expiry_date` is `YYYY-MM-DD`; timestamps are ISO strings. */
export interface PantryItem {
  id: string;
  name: string;
  key: string;
  quantity: number;
  quantity_remaining: number;
  unit: Unit;
  state: IngredientState;
  status: IngredientStatus;
  expiry_date: string | null;
  updated_at: string;
}

export interface RecipeLine {
  key: string;
  name: string;
  quantity: number;
  unit: Unit;
  optional: boolean;
}

export interface RecipeInput {
  id: string;
  title: string;
  minutes: number;
  lines: RecipeLine[];
}
