import type { PantryItem, RecipeInput } from '@/domain';

import { buildDashboard, cookFirst, countsLine, describeReasons, summaryLine } from '../dashboard';

/** Saturday 2027-01-02, 08:00 local. */
const TODAY = new Date(2027, 0, 2, 8, 0, 0);
const FRESH = '2027-01-02T07:00:00';

let n = 0;
function item(overrides: Partial<PantryItem> = {}): PantryItem {
  n += 1;
  return {
    id: `i${n}`,
    name: `item ${n}`,
    key: `item ${n}`,
    quantity: 1,
    quantity_remaining: 1,
    unit: 'pc',
    state: 'raw',
    status: 'active',
    expiry_date: null,
    updated_at: FRESH,
    ...overrides,
  };
}

describe('buildDashboard', () => {
  it('groups each at-risk item into its most urgent section, in order', () => {
    const expired = item({ name: 'Milk', expiry_date: '2026-12-31', updated_at: '2026-12-01T10:00:00' });
    const urgent = item({ name: 'Spinach', expiry_date: '2027-01-03' });
    const soon = item({ name: 'Yogurt', expiry_date: '2027-01-06' });
    const partly = item({ name: 'Rice', quantity: 1000, quantity_remaining: 400, unit: 'g', updated_at: '2026-12-28T10:00:00' });
    const forgotten = item({ name: 'Jam', updated_at: '2026-12-10T10:00:00' });
    const fine = item({ name: 'Carrots', expiry_date: '2027-01-20' });
    const used = item({ name: 'Bread', expiry_date: '2026-12-30', status: 'used' });

    const board = buildDashboard([fine, forgotten, partly, soon, urgent, expired, used], TODAY);

    expect(board.sections.map((s) => [s.key, s.title, s.entries.map((e) => e.item.name)])).toEqual([
      ['expired', 'Expired', ['Milk']],
      ['urgent', 'Use within 2 days', ['Spinach']],
      ['soon', 'Use this week', ['Yogurt']],
      ['partly_used', 'Partly used', ['Rice']],
      ['forgotten', 'Forgotten', ['Jam']],
    ]);
    expect(board.counts).toEqual({ active: 6, atRisk: 5, expired: 1, thisWeek: 2 });
  });

  it('puts a partly used item that is also forgotten under partly used', () => {
    const both = item({ quantity: 2, quantity_remaining: 1, updated_at: '2026-12-01T10:00:00' });
    const board = buildDashboard([both], TODAY);
    expect(board.sections.map((s) => s.key)).toEqual(['partly_used']);
  });

  it('has no sections when nothing is at risk', () => {
    const board = buildDashboard([item({ expiry_date: '2027-02-01' }), item()], TODAY);
    expect(board.sections).toEqual([]);
    expect(board.counts).toEqual({ active: 2, atRisk: 0, expired: 0, thisWeek: 0 });
  });
});

describe('describeReasons', () => {
  const reasonsOf = (i: PantryItem) => describeReasons(buildDashboard([i], TODAY).atRisk[0], TODAY);

  it('says why, in words', () => {
    expect(reasonsOf(item({ expiry_date: '2027-01-01' }))).toBe('Expired yesterday');
    expect(reasonsOf(item({ expiry_date: '2026-12-30' }))).toBe('Expired 3 days ago');
    expect(reasonsOf(item({ expiry_date: '2027-01-02' }))).toBe('Expires today');
    expect(reasonsOf(item({ expiry_date: '2027-01-03' }))).toBe('Expires tomorrow');
    expect(reasonsOf(item({ expiry_date: '2027-01-06' }))).toBe('Expires in 4 days');
    expect(reasonsOf(item({ updated_at: '2026-12-18T10:00:00' }))).toBe('Not touched in 15 days');
  });

  it('combines reasons and does not repeat idle time for partly used items', () => {
    const i = item({
      expiry_date: '2027-01-03',
      quantity: 500,
      quantity_remaining: 150,
      unit: 'ml',
      updated_at: '2026-12-15T10:00:00',
    });
    expect(reasonsOf(i)).toBe('Expires tomorrow · 150 ml of 500 ml left, untouched 18 days');
  });
});

describe('summaryLine and countsLine', () => {
  it('reads naturally', () => {
    expect(summaryLine({ active: 0, atRisk: 0, expired: 0, thisWeek: 0 })).toBe('Nothing in the pantry yet');
    expect(summaryLine({ active: 3, atRisk: 0, expired: 0, thisWeek: 0 })).toBe('Nothing at risk. Everything is fresh.');
    expect(summaryLine({ active: 3, atRisk: 1, expired: 0, thisWeek: 1 })).toBe('1 item needs your attention');
    expect(summaryLine({ active: 9, atRisk: 4, expired: 1, thisWeek: 2 })).toBe('4 items need your attention');
    expect(countsLine({ active: 9, atRisk: 4, expired: 1, thisWeek: 2 })).toBe(
      '9 in the pantry · 2 expiring this week · 1 expired',
    );
  });
});

describe('cookFirst', () => {
  const recipe = (id: string, keys: string[], minutes = 20): RecipeInput => ({
    id,
    title: id,
    minutes,
    lines: keys.map((key) => ({ key, name: key, quantity: 1, unit: 'pc', optional: false })),
  });

  it('returns the top recipe and the at-risk items it uses', () => {
    const spinach = item({ name: 'Spinach', key: 'spinach', expiry_date: '2027-01-03' });
    const egg = item({ name: 'Eggs', key: 'egg', expiry_date: '2027-01-30' });
    const pantry = [spinach, egg];
    const result = cookFirst(
      [recipe('toast', ['bread']), recipe('frittata', ['spinach', 'egg'])],
      pantry,
      buildDashboard(pantry, TODAY).atRisk,
      TODAY,
    );
    expect(result?.recipe.id).toBe('frittata');
    expect(result?.uses).toEqual(['Spinach']);
  });

  it('returns null when the top recipe uses nothing at risk', () => {
    const egg = item({ key: 'egg', expiry_date: '2027-01-30' });
    const pantry = [egg];
    expect(cookFirst([recipe('omelette', ['egg'])], pantry, buildDashboard(pantry, TODAY).atRisk, TODAY)).toBeNull();
    expect(cookFirst([], pantry, [], TODAY)).toBeNull();
  });

  it('ignores expired items, which recipes cannot use', () => {
    const milk = item({ key: 'milk', expiry_date: '2026-12-30' });
    const pantry = [milk];
    expect(cookFirst([recipe('custard', ['milk'])], pantry, buildDashboard(pantry, TODAY).atRisk, TODAY)).toBeNull();
  });
});
