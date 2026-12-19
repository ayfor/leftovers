import { convert, dimensionOf, roundQuantity } from './units';
import { urgency } from './urgency';
import type { PantryItem, RecipeInput, Unit } from './types';

/** A grocery line ready to insert as a `grocery_items` row (minus ids). */
export interface GroceryDraftItem {
  key: string;
  name: string;
  /** Amount to buy, after subtracting the pantry. */
  quantity: number;
  unit: Unit;
  /** Pantry amount subtracted when the list was built, in `unit`. */
  have_quantity: number;
  /** The recipe this line came from, or null when merged from several. */
  source_recipe_id: string | null;
}

export interface BuildGroceryListOptions {
  /** Include optional recipe lines. Default false. */
  includeOptional?: boolean;
}

/**
 * Merges recipe lines by key and unit dimension (into the first line's unit), subtracts
 * `quantity_remaining` of active, non-expired pantry items with the same key and a convertible
 * unit, drops lines fully covered and records `have_quantity`.
 */
export function buildGroceryList(
  recipes: readonly RecipeInput[],
  pantry: readonly PantryItem[],
  today: Date,
  options: BuildGroceryListOptions = {},
): GroceryDraftItem[] {
  const merged = new Map<string, { key: string; name: string; quantity: number; unit: Unit; sources: Set<string> }>();

  for (const recipe of recipes) {
    for (const line of recipe.lines) {
      if (line.optional && !options.includeOptional) continue;
      const groupKey = `${line.key}|${dimensionOf(line.unit)}`;
      const existing = merged.get(groupKey);
      if (!existing) {
        merged.set(groupKey, {
          key: line.key,
          name: line.name,
          quantity: line.quantity,
          unit: line.unit,
          sources: new Set([recipe.id]),
        });
      } else {
        existing.quantity += convert(line.quantity, line.unit, existing.unit) ?? 0;
        existing.sources.add(recipe.id);
      }
    }
  }

  const usable = pantry.filter((p) => p.status === 'active' && urgency(p, today) !== 'expired');
  const result: GroceryDraftItem[] = [];

  for (const line of merged.values()) {
    let onHand = 0;
    for (const item of usable) {
      if (item.key !== line.key) continue;
      onHand += convert(item.quantity_remaining, item.unit, line.unit) ?? 0;
    }
    const needed = roundQuantity(line.quantity);
    const have = roundQuantity(Math.min(onHand, needed));
    const toBuy = roundQuantity(needed - have);
    if (toBuy <= 0) continue;
    result.push({
      key: line.key,
      name: line.name,
      quantity: toBuy,
      unit: line.unit,
      have_quantity: have,
      source_recipe_id: line.sources.size === 1 ? [...line.sources][0] : null,
    });
  }

  return result;
}
