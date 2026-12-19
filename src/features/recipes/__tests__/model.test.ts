import { wasteScore } from '@/domain';

import { filterRecipes, formatAmount, lineStatuses, popularTags, suggestRecipes } from '../model';
import { pantryItem, recipeRow, TODAY } from './fixtures';

const spinachPasta = recipeRow('r1', 'Spinach pasta', [
  ['Pasta', 200, 'g'],
  ['Spinach', 150, 'g'],
  ['Parmesan', 30, 'g', true],
]);
const friedRice = recipeRow('r2', 'Fried rice', [
  ['Cooked rice', 400, 'g'],
  ['Eggs', 2, 'pc'],
], { minutes: 15, tags: ['leftovers', 'quick'] });
const soup = recipeRow('r3', 'Tomato soup', [
  ['Tomatoes', 8, 'pc'],
  ['Onion', 1, 'pc'],
], { minutes: 50, tags: ['soup'] });

describe('formatAmount', () => {
  it('shows units except for pieces and trims float noise', () => {
    expect(formatAmount(200, 'g')).toBe('200 g');
    expect(formatAmount(1.5, 'l')).toBe('1.5 l');
    expect(formatAmount(2, 'pc')).toBe('2');
    expect(formatAmount(0.1 + 0.2, 'cup')).toBe('0.3 cup');
  });
});

describe('suggestRecipes', () => {
  it('lists everything under "everything else" when the pantry is empty', () => {
    const s = suggestRecipes([spinachPasta, friedRice, soup], [], TODAY);
    expect(s.atRisk).toEqual([]);
    expect(s.everythingElse.map((x) => x.recipe.id)).toEqual(['r2', 'r1', 'r3']);
    expect(s.everythingElse[0]).toMatchObject({ haveCount: 0, requiredCount: 2, usesUp: [] });
  });

  it('puts recipes that use at-risk items first, with the urgency word', () => {
    const pantry = [
      pantryItem('Spinach', { expiry_date: '2027-01-04', quantity: 200, quantity_remaining: 200, unit: 'g' }),
      pantryItem('Eggs', { quantity: 6, quantity_remaining: 6 }),
    ];
    const s = suggestRecipes([spinachPasta, friedRice, soup], pantry, TODAY);
    expect(s.atRisk.map((x) => x.recipe.id)).toEqual(['r1']);
    expect(s.atRisk[0].usesUp).toEqual([{ name: 'Spinach', word: '2 days', urgency: 'urgent' }]);
    expect(s.atRisk[0]).toMatchObject({ haveCount: 1, requiredCount: 2 });
    // Eggs are fine, so fried rice ranks first among the rest but is not "at risk".
    expect(s.everythingElse.map((x) => x.recipe.id)).toEqual(['r2', 'r3']);
    expect(s.everythingElse[0].haveCount).toBe(1);
  });

  it('names opened or forgotten items without an expiry date by their reason', () => {
    const pantry = [
      pantryItem('Cooked rice', {
        quantity: 500,
        quantity_remaining: 200,
        unit: 'g',
        updated_at: '2026-12-28T10:00:00',
      }),
      pantryItem('Onion', { updated_at: '2026-12-01T10:00:00' }),
    ];
    const s = suggestRecipes([friedRice, soup], pantry, TODAY);
    expect(s.atRisk.find((x) => x.recipe.id === 'r2')?.usesUp).toEqual([
      { name: 'Cooked rice', word: 'opened', urgency: 'none' },
    ]);
    expect(s.atRisk.find((x) => x.recipe.id === 'r3')?.usesUp).toEqual([
      { name: 'Onion', word: 'forgotten', urgency: 'none' },
    ]);
  });

  it('never counts an expired item as used up', () => {
    const pantry = [pantryItem('Spinach', { expiry_date: '2026-12-30' })];
    const s = suggestRecipes([spinachPasta], pantry, TODAY);
    expect(s.atRisk).toEqual([]);
    expect(s.everythingElse[0].haveCount).toBe(0);
  });
});

describe('filterRecipes and popularTags', () => {
  const all = [spinachPasta, friedRice, soup];
  it('searches titles case-insensitively and filters by tag', () => {
    expect(filterRecipes(all, '  RICE ', null).map((r) => r.id)).toEqual(['r2']);
    expect(filterRecipes(all, '', 'quick').map((r) => r.id)).toEqual(['r1', 'r2']);
    expect(filterRecipes(all, 'soup', 'quick')).toEqual([]);
    expect(filterRecipes(all, '', null)).toHaveLength(3);
  });
  it('orders tags by frequency then name', () => {
    expect(popularTags(all)).toEqual(['quick', 'leftovers', 'soup']);
    expect(popularTags(all, 1)).toEqual(['quick']);
  });
});

describe('lineStatuses', () => {
  it('marks have with the pantry amount and urgency, need, and expired', () => {
    const recipe = recipeRow('r', 'R', [
      ['Spinach', 150, 'g'],
      ['Pasta', 200, 'g'],
      ['Parmesan', 30, 'g', true],
    ]);
    const pantry = [
      pantryItem('Baby spinach leaves', { key: 'spinach', expiry_date: '2027-01-03', quantity_remaining: 120, unit: 'g' }),
      pantryItem('Parmesan', { expiry_date: '2027-01-01', quantity_remaining: 50, unit: 'g' }),
    ];
    const statuses = lineStatuses({ recipe, waste: wasteScore(recipe, pantry, TODAY) }, pantry, TODAY);
    expect(statuses.map((s) => [s.line.name, s.state, s.pantryAmount, s.urgencyWord])).toEqual([
      ['Spinach', 'have', '120 g', '1 day'],
      ['Pasta', 'need', null, null],
      ['Parmesan', 'expired', '50 g', 'expired'],
    ]);
    expect(statuses[0].urgency).toBe('urgent');
    // 120 g of the 150 g needed: still "have" (as wasteScore counts it), but the shortfall is stated.
    expect(statuses[0].shortBy).toBe('30 g');
  });

  it('totals every usable item for the shortfall, ignores expired ones, and stays silent across dimensions', () => {
    const recipe = recipeRow('r', 'R', [
      ['Milk', 500, 'ml'],
      ['Bread', 300, 'g'],
      ['Eggs', 4, 'pc'],
    ]);
    const pantry = [
      pantryItem('Milk', { quantity_remaining: 0.3, unit: 'l' }),
      pantryItem('Milk', { quantity_remaining: 250, unit: 'ml' }),
      pantryItem('Bread', { quantity_remaining: 1, unit: 'pc' }),
      pantryItem('Eggs', { quantity_remaining: 2 }),
      pantryItem('Eggs', { quantity_remaining: 12, expiry_date: '2026-12-30' }),
    ];
    const statuses = lineStatuses({ recipe, waste: wasteScore(recipe, pantry, TODAY) }, pantry, TODAY);
    expect(statuses.map((s) => [s.line.name, s.state, s.shortBy])).toEqual([
      ['Milk', 'have', null],
      ['Bread', 'have', null],
      ['Eggs', 'have', '2'],
    ]);
  });
});
