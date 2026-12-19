import {
  buildGroceryList,
  dimensionOf,
  roundQuantity,
  type Category,
  type GroceryDraftItem,
  type PantryItem,
  type RecipeInput,
  type Unit,
} from '@/domain';

/** The fields of a grocery item the screens read. Structural so tests can use plain objects. */
export interface ItemLike {
  id: string;
  key: string;
  name: string;
  quantity: number;
  unit: Unit;
  have_quantity: number;
  checked: boolean;
}

export interface ListLike {
  id: string;
  title: string;
  created_at: string;
  completed_at: string | null;
  items: readonly { checked: boolean }[];
}

/** "200 g", "1.5 l", "3" for pieces. Trims float noise to two decimals. */
export function formatQuantity(quantity: number, unit: Unit): string {
  const n = Math.round(quantity * 100) / 100;
  return unit === 'pc' ? `${n}` : `${n} ${unit}`;
}

/** Item count and how many are checked. */
export function listProgress(list: Pick<ListLike, 'items'>): { total: number; checked: number } {
  return { total: list.items.length, checked: list.items.filter((i) => i.checked).length };
}

/** "4 items · 1 checked", "1 item · none checked", "No items". */
export function progressLabel(list: Pick<ListLike, 'items'>): string {
  const { total, checked } = listProgress(list);
  if (total === 0) return 'No items';
  const items = `${total} ${total === 1 ? 'item' : 'items'}`;
  return `${items} · ${checked === 0 ? 'none' : checked === total ? 'all' : checked} checked`;
}

/** Open lists newest first, then completed lists most recently completed first. */
export function partitionLists<T extends ListLike>(lists: readonly T[]): { open: T[]; completed: T[] } {
  const open = lists.filter((l) => !l.completed_at).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const completed = lists
    .filter((l) => !!l.completed_at)
    .sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? ''));
  return { open, completed };
}

/** Unchecked items first, then checked; alphabetical within each group. */
export function partitionItems<T extends ItemLike>(items: readonly T[]): { unchecked: T[]; checked: T[] } {
  const byName = (a: T, b: T) => a.name.localeCompare(b.name);
  return {
    unchecked: items.filter((i) => !i.checked).sort(byName),
    checked: items.filter((i) => i.checked).sort(byName),
  };
}

/** A recipe line the pantry already covers in full, so it is left off the list. */
export interface CoveredLine {
  key: string;
  name: string;
  quantity: number;
  unit: Unit;
}

export interface RecipePreview {
  /** Lines to buy, as buildGroceryList() returns them. */
  toBuy: GroceryDraftItem[];
  /** Lines dropped because the pantry already covers them. */
  covered: CoveredLine[];
}

/**
 * Previews a list built from recipes: what to buy (with pantry amounts subtracted) and which
 * lines the pantry covers in full. Covered lines are the merged lines with an empty pantry that
 * buildGroceryList() drops once the real pantry is applied (matched by key and unit dimension).
 */
export function previewFromRecipes(
  recipes: readonly RecipeInput[],
  pantry: readonly PantryItem[],
  today: Date,
): RecipePreview {
  const toBuy = buildGroceryList(recipes, pantry, today);
  const everything = buildGroceryList(recipes, [], today);
  const kept = new Set(toBuy.map((l) => `${l.key}|${dimensionOf(l.unit)}`));
  const covered = everything
    .filter((l) => !kept.has(`${l.key}|${dimensionOf(l.unit)}`))
    .map(({ key, name, quantity, unit }) => ({ key, name, quantity, unit }));
  return { toBuy, covered };
}

/** Default title for a list built from recipes: one title, two joined, or "A + 2 more". */
export function titleForRecipes(titles: readonly string[]): string {
  if (titles.length === 0) return 'Grocery list';
  if (titles.length === 1) return titles[0];
  if (titles.length === 2) return `${titles[0]} + ${titles[1]}`;
  return `${titles[0]} + ${titles.length - 1} more`;
}

/** Case-insensitive substring match on title; empty query matches everything. */
export function filterRecipes<T extends { title: string }>(recipes: readonly T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...recipes];
  return recipes.filter((r) => r.title.toLowerCase().includes(q));
}

/** Parses a quantity typed by the user. Positive numbers only; accepts a comma decimal. */
export function parseQuantity(text: string): number | null {
  const cleaned = text.trim().replace(',', '.');
  if (!/^\d*\.?\d+$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? roundQuantity(n) : null;
}

/** Input for creating a pantry ingredient from a bought grocery item. */
export interface PantryDraft {
  name: string;
  key: string;
  category: Category;
  quantity: number;
  unit: Unit;
  state: 'raw';
  expiry_date: null;
}

/**
 * Pantry ingredients for the checked items of a completed list. Category comes from the most
 * past ingredient with the same key when there is one (cheap and usually right), else
 * `other`. State raw, no expiry date: the user adds dates in the pantry.
 */
export function pantryDraftsFromChecked(
  items: readonly ItemLike[],
  knownCategories: ReadonlyMap<string, Category> = new Map(),
): PantryDraft[] {
  return items
    .filter((i) => i.checked && i.quantity > 0)
    .map((i) => ({
      name: i.name,
      key: i.key,
      category: knownCategories.get(i.key) ?? 'other',
      quantity: i.quantity,
      unit: i.unit,
      state: 'raw',
      expiry_date: null,
    }));
}

/** key → category from past ingredients; the first occurrence wins. */
export function categoriesByKey(ingredients: readonly { key: string; category: Category }[]): Map<string, Category> {
  const map = new Map<string, Category>();
  for (const i of ingredients) if (!map.has(i.key)) map.set(i.key, i.category);
  return map;
}
