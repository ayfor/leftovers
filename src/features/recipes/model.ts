import {
  atRisk,
  convert,
  rankRecipes,
  roundQuantity,
  urgency,
  urgencyLabel,
  type PantryItem,
  type RankedRecipe,
  type RecipeInput,
  type RecipeLine,
  type Unit,
  type Urgency,
} from '@/domain';

/** "200 g", "1.5 l", "2" (pieces read as a bare count). */
export function formatAmount(quantity: number, unit: Unit): string {
  const n = String(roundQuantity(quantity));
  return unit === 'pc' ? n : `${n} ${unit}`;
}

export interface UsedUpItem {
  name: string;
  /** Urgency word ("today", "2 days") or a reason word ("opened", "leftover") with no expiry. */
  word: string | null;
  urgency: Urgency;
}

export interface RecipeSuggestion<R extends RecipeInput = RecipeInput> {
  recipe: R;
  ranked: RankedRecipe<R>;
  /** At-risk pantry items this recipe uses, most urgent first. */
  usesUp: UsedUpItem[];
  /** Required lines covered by usable pantry items. */
  haveCount: number;
  /** Required lines in total. */
  requiredCount: number;
}

export interface RecipeSuggestions<R extends RecipeInput = RecipeInput> {
  /** Recipes that use at least one at-risk pantry item, best first. */
  atRisk: RecipeSuggestion<R>[];
  everythingElse: RecipeSuggestion<R>[];
}

/**
 * Ranks recipes against the pantry (rankRecipes) and splits them into those that use an at-risk
 * item and the rest. Expired items never count as used up: they are not usable.
 */
export function suggestRecipes<R extends RecipeInput>(
  recipes: readonly R[],
  pantry: readonly PantryItem[],
  today: Date,
): RecipeSuggestions<R> {
  const risky = new Map(atRisk(pantry, today).map((r) => [r.item.id, r]));
  const result: RecipeSuggestions<R> = { atRisk: [], everythingElse: [] };

  for (const ranked of rankRecipes(recipes, pantry, today)) {
    const usesUp: UsedUpItem[] = [];
    for (const match of ranked.waste.matches) {
      const risk = risky.get(match.item.id);
      if (!risk || risk.urgency === 'expired') continue;
      const dated = risk.urgency === 'urgent' || risk.urgency === 'soon';
      const reasonWord = risk.reasons.includes('partly_used') ? 'opened' : 'forgotten';
      usesUp.push({
        name: match.item.name,
        word: dated ? urgencyLabel(match.item, today) : reasonWord,
        urgency: dated ? risk.urgency : 'none',
      });
    }
    const required = ranked.recipe.lines.filter((l) => !l.optional);
    const suggestion: RecipeSuggestion<R> = {
      recipe: ranked.recipe,
      ranked,
      usesUp,
      haveCount: ranked.waste.have.filter((l) => !l.optional).length,
      requiredCount: required.length,
    };
    (usesUp.length > 0 ? result.atRisk : result.everythingElse).push(suggestion);
  }
  return result;
}

/** Case-insensitive title search plus an optional tag. */
export function filterRecipes<R extends RecipeInput & { tags?: readonly string[] }>(
  recipes: readonly R[],
  query: string,
  tag: string | null,
): R[] {
  const q = query.trim().toLowerCase();
  return recipes.filter(
    (r) => (!q || r.title.toLowerCase().includes(q)) && (!tag || (r.tags ?? []).includes(tag)),
  );
}

/** Tags by how many recipes carry them, most common first (ties alphabetical). */
export function popularTags(recipes: readonly { tags?: readonly string[] }[], limit = 8): string[] {
  const counts = new Map<string, number>();
  for (const r of recipes) for (const t of r.tags ?? []) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([t]) => t);
}

export type LineState = 'have' | 'need' | 'expired';

export interface LineStatus<T extends PantryItem = PantryItem> {
  line: RecipeLine;
  state: LineState;
  /** The usable pantry item (have) or the expired one (expired). */
  item: T | null;
  /** Pantry amount, for example "150 g", when there is an item. */
  pantryAmount: string | null;
  /** Urgency word for the pantry item ("2 days", "expired"). */
  urgencyWord: string | null;
  urgency: Urgency;
  /**
   * For a have line: how much is missing, for example "30 g", when the usable pantry total (in units
   * that convert to the line's) falls short. Null when there is enough, or when a matching item is
   * in a unit that does not convert, so the shortfall is unknown.
   */
  shortBy: string | null;
}

/**
 * Have / need for each recipe line. Uses the same matching as wasteScore: the best active,
 * non-expired item covers a line; a line matched only by expired items is flagged `expired`
 * and still counts as needed.
 */
export function lineStatuses<T extends PantryItem>(
  ranked: RankedRecipe<RecipeInput, T>,
  pantry: readonly T[],
  today: Date,
): LineStatus<T>[] {
  const byLine = new Map(ranked.waste.matches.map((m) => [m.line, m.item]));
  const usable = pantry.filter((p) => p.status === 'active' && urgency(p, today) !== 'expired');
  return ranked.recipe.lines.map((line) => {
    const item = byLine.get(line) ?? null;
    if (item) {
      // Same total as buildGroceryList: every usable item with the key, converted to the line's unit.
      let onHand = 0;
      let known = true;
      for (const p of usable) {
        if (p.key !== line.key) continue;
        const c = convert(p.quantity_remaining, p.unit, line.unit);
        if (c === null) known = false;
        else onHand += c;
      }
      const missing = roundQuantity(line.quantity - onHand);
      return {
        line,
        state: 'have',
        item,
        pantryAmount: formatAmount(item.quantity_remaining, item.unit),
        urgencyWord: urgencyLabel(item, today),
        urgency: urgency(item, today),
        shortBy: known && missing > 0 ? formatAmount(missing, line.unit) : null,
      };
    }
    const expired = ranked.waste.expired.find((e) => e.key === line.key) ?? null;
    return {
      line,
      state: expired ? 'expired' : 'need',
      item: expired,
      pantryAmount: expired ? formatAmount(expired.quantity_remaining, expired.unit) : null,
      urgencyWord: expired ? 'expired' : null,
      urgency: expired ? 'expired' : 'none',
      shortBy: null,
    };
  });
}
