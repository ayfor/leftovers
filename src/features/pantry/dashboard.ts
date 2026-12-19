import {
  atRisk,
  daysSince,
  rankRecipes,
  type AtRiskItem,
  type PantryItem,
  type RecipeInput,
} from '@/domain';
import { formatQuantity } from '@/features/ingredient-list/logic';

export type SectionKey = 'expired' | 'urgent' | 'soon' | 'partly_used' | 'forgotten';

/** Dashboard sections, most urgent first. */
export const SECTION_ORDER: readonly SectionKey[] = ['expired', 'urgent', 'soon', 'partly_used', 'forgotten'];

export const SECTION_TITLES: Readonly<Record<SectionKey, string>> = {
  expired: 'Expired',
  urgent: 'Use within 2 days',
  soon: 'Use this week',
  partly_used: 'Partly used',
  forgotten: 'Forgotten',
};

export interface DashboardSection<T extends PantryItem> {
  key: SectionKey;
  title: string;
  entries: AtRiskItem<T>[];
}

export interface Dashboard<T extends PantryItem> {
  /** Non-empty sections in SECTION_ORDER. Each at-risk item appears once, in its most urgent section. */
  sections: DashboardSection<T>[];
  atRisk: AtRiskItem<T>[];
  counts: { active: number; atRisk: number; expired: number; thisWeek: number };
}

/** The one section an at-risk item belongs to: its expiry urgency, else partly used, else forgotten. */
export function sectionFor(entry: AtRiskItem): SectionKey {
  if (entry.urgency === 'expired' || entry.urgency === 'urgent' || entry.urgency === 'soon') return entry.urgency;
  return entry.reasons.includes('partly_used') ? 'partly_used' : 'forgotten';
}

export function buildDashboard<T extends PantryItem>(ingredients: readonly T[], today: Date): Dashboard<T> {
  const risky = atRisk(ingredients, today);
  const grouped = new Map<SectionKey, AtRiskItem<T>[]>();
  for (const entry of risky) {
    const key = sectionFor(entry);
    grouped.set(key, [...(grouped.get(key) ?? []), entry]);
  }
  const sections = SECTION_ORDER.filter((key) => grouped.has(key)).map((key) => ({
    key,
    title: SECTION_TITLES[key],
    entries: grouped.get(key)!,
  }));
  return {
    sections,
    atRisk: risky,
    counts: {
      active: ingredients.filter((i) => i.status === 'active').length,
      atRisk: risky.length,
      expired: risky.filter((r) => r.urgency === 'expired').length,
      thisWeek: risky.filter((r) => r.urgency === 'urgent' || r.urgency === 'soon').length,
    },
  };
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** Why an item is on the dashboard, in words: "Expired 2 days ago · Not touched in 15 days". */
export function describeReasons(entry: AtRiskItem, today: Date): string {
  const { item, days } = entry;
  const idle = daysSince(item.updated_at, today);
  const parts: string[] = [];
  for (const reason of entry.reasons) {
    if (reason === 'expired' && days !== null) {
      parts.push(days === -1 ? 'Expired yesterday' : `Expired ${plural(-days, 'day')} ago`);
    } else if ((reason === 'urgent' || reason === 'soon') && days !== null) {
      parts.push(days === 0 ? 'Expires today' : days === 1 ? 'Expires tomorrow' : `Expires in ${days} days`);
    } else if (reason === 'partly_used') {
      parts.push(
        `${formatQuantity(item.quantity_remaining, item.unit)} of ${formatQuantity(item.quantity, item.unit)} left, untouched ${plural(idle, 'day')}`,
      );
    } else if (reason === 'forgotten' && !entry.reasons.includes('partly_used')) {
      parts.push(`Not touched in ${plural(idle, 'day')}`);
    }
  }
  return parts.join(' · ');
}

/** The line under the title: how many items need attention, or a pleasant all-clear. */
export function summaryLine(counts: Dashboard<PantryItem>['counts']): string {
  if (counts.active === 0) return 'Nothing in the pantry yet';
  if (counts.atRisk === 0) return 'Nothing at risk. Everything is fresh.';
  return `${plural(counts.atRisk, 'item')} ${counts.atRisk === 1 ? 'needs' : 'need'} your attention`;
}

/** Compact counts, always shown: "12 in the pantry · 3 expiring this week · 1 expired". */
export function countsLine(counts: Dashboard<PantryItem>['counts']): string {
  return [
    `${counts.active} in the pantry`,
    `${counts.thisWeek} expiring this week`,
    `${counts.expired} expired`,
  ].join(' · ');
}

export interface CookFirst<R extends RecipeInput> {
  recipe: R;
  /** Names of the at-risk pantry items the recipe uses. */
  uses: string[];
}

/**
 * The top-ranked recipe, but only when it uses at least one at-risk item. Null otherwise, so the
 * dashboard never pushes a recipe that does nothing for waste.
 */
export function cookFirst<R extends RecipeInput, T extends PantryItem>(
  recipes: readonly R[],
  pantry: readonly T[],
  risky: readonly AtRiskItem<T>[],
  today: Date,
): CookFirst<R> | null {
  const top = rankRecipes(recipes, pantry, today)[0];
  if (!top) return null;
  const riskyIds = new Set(risky.map((r) => r.item.id));
  const uses = top.waste.matches.filter((m) => riskyIds.has(m.item.id)).map((m) => m.item.name);
  return uses.length > 0 ? { recipe: top.recipe, uses: [...new Set(uses)] } : null;
}
