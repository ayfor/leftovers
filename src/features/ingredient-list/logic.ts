import { roundQuantity, type Category, type IngredientState, type PantryItem, type Unit } from '@/domain';

/** "In the pantry" (active) or "Finished" (used and wasted). */
export type ListView = 'active' | 'finished';

export interface ListFilters {
  query: string;
  category: Category | null;
  state: IngredientState | null;
}

export const NO_FILTERS: ListFilters = { query: '', category: null, state: null };

type Listable = Pick<PantryItem, 'name' | 'key' | 'state' | 'expiry_date'> & { category: Category };

export function hasFilters(filters: ListFilters): boolean {
  return filters.query.trim() !== '' || filters.category !== null || filters.state !== null;
}

/** Name search (case-insensitive, also matches the normalised key) plus category and state filters. */
export function filterIngredients<T extends Listable>(items: readonly T[], filters: ListFilters): T[] {
  const needle = filters.query.trim().toLowerCase();
  return items.filter(
    (item) =>
      (needle === '' || item.name.toLowerCase().includes(needle) || item.key.includes(needle)) &&
      (filters.category === null || item.category === filters.category) &&
      (filters.state === null || item.state === filters.state),
  );
}

/** Soonest expiry first, no date last, then by name. Returns a new array. */
export function sortByExpiry<T extends Pick<PantryItem, 'name' | 'expiry_date'>>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => {
    if (a.expiry_date !== b.expiry_date) {
      if (a.expiry_date === null) return 1;
      if (b.expiry_date === null) return -1;
      return a.expiry_date < b.expiry_date ? -1 : 1;
    }
    return a.name.localeCompare(b.name);
  });
}

/** Most recently finished first; items without finished_at last. */
export function sortByFinished<T extends { name: string; finished_at: string | null }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => {
    if (a.finished_at !== b.finished_at) {
      if (a.finished_at === null) return 1;
      if (b.finished_at === null) return -1;
      return a.finished_at > b.finished_at ? -1 : 1;
    }
    return a.name.localeCompare(b.name);
  });
}

/** "250 g", "1.5 l", "3 pc". At most two decimals, trailing zeros dropped. */
export function formatQuantity(quantity: number, unit: Unit): string {
  const rounded = Math.round(roundQuantity(quantity) * 100) / 100;
  return `${rounded} ${unit}`;
}

export function capitalise(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}
