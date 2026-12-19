import { rankRecipes, wasteScore } from '../recipes';
import { item, line, recipe, TODAY } from './fixtures';

describe('wasteScore', () => {
  it('scores urgent 3, soon 2, fine 0.5, undated 0.5', () => {
    const r = recipe('r', [line('a', 1, 'pc'), line('b', 1, 'pc'), line('c', 1, 'pc'), line('d', 1, 'pc')]);
    const pantry = [
      item({ key: 'a', expiry_date: '2027-01-03' }),
      item({ key: 'b', expiry_date: '2027-01-06' }),
      item({ key: 'c', expiry_date: '2027-02-01' }),
      item({ key: 'd' }),
    ];
    const s = wasteScore(r, pantry, TODAY);
    expect(s.score).toBe(6);
    expect(s.coverage).toBe(1);
    expect(s.need).toEqual([]);
  });

  it('adds 1 for partly used or leftover state', () => {
    const r = recipe('r', [line('a', 1, 'pc'), line('b', 1, 'pc')]);
    const pantry = [
      item({ key: 'a', expiry_date: '2027-01-03', quantity: 2, quantity_remaining: 1 }),
      item({ key: 'b', state: 'leftover' }),
    ];
    expect(wasteScore(r, pantry, TODAY).score).toBe(4 + 1.5);
  });

  it('scores expired matches 0, flags them, and does not count them as covered', () => {
    const expired = item({ key: 'a', expiry_date: '2027-01-01' });
    const r = recipe('r', [line('a', 1, 'pc'), line('b', 1, 'pc')]);
    const s = wasteScore(r, [expired], TODAY);
    expect(s.score).toBe(0);
    expect(s.expired).toEqual([expired]);
    expect(s.coverage).toBe(0);
    expect(s.need.map((l) => l.key)).toEqual(['a', 'b']);
  });

  it('prefers the best usable item when one key matches several', () => {
    const r = recipe('r', [line('a', 1, 'pc')]);
    const fine = item({ key: 'a', expiry_date: '2027-02-01' });
    const urgent = item({ key: 'a', expiry_date: '2027-01-02' });
    const expired = item({ key: 'a', expiry_date: '2026-12-01' });
    const s = wasteScore(r, [fine, expired, urgent], TODAY);
    expect(s.score).toBe(3);
    expect(s.matches[0].item).toBe(urgent);
    expect(s.expired).toEqual([expired]);
  });

  it('scores optional lines but leaves them out of coverage', () => {
    const r = recipe('r', [line('a', 1, 'pc'), line('b', 1, 'pc', true), line('c', 1, 'pc', true)]);
    const s = wasteScore(r, [item({ key: 'b', expiry_date: '2027-01-03' })], TODAY);
    expect(s.score).toBe(3);
    expect(s.coverage).toBe(0);
    expect(s.have.map((l) => l.key)).toEqual(['b']);
    expect(s.need.map((l) => [l.key, l.optional])).toEqual([
      ['a', false],
      ['c', true],
    ]);
  });

  it('coverage is 1 when every line is optional, and ignores inactive pantry items', () => {
    const r = recipe('r', [line('a', 1, 'pc', true)]);
    const s = wasteScore(r, [item({ key: 'a', status: 'used' })], TODAY);
    expect(s.coverage).toBe(1);
    expect(s.score).toBe(0);
  });
});

describe('rankRecipes', () => {
  it('orders by score, then coverage, then minutes', () => {
    const pantry = [item({ key: 'a', expiry_date: '2027-01-03' }), item({ key: 'b' })];
    const high = recipe('high', [line('a', 1, 'pc'), line('x', 1, 'pc')], 60);
    const fullCover = recipe('full', [line('b', 1, 'pc')], 50);
    const halfCover = recipe('half', [line('b', 1, 'pc'), line('y', 1, 'pc')], 5);
    const quick = recipe('quick', [line('z', 1, 'pc')], 5);
    const slow = recipe('slow', [line('z', 1, 'pc')], 90);
    const ranked = rankRecipes([slow, halfCover, quick, fullCover, high], pantry, TODAY);
    expect(ranked.map((r) => r.recipe.id)).toEqual(['high', 'full', 'half', 'quick', 'slow']);
  });

  it('handles an empty pantry and empty recipe list', () => {
    expect(rankRecipes([], [], TODAY)).toEqual([]);
    expect(rankRecipes([recipe('r', [line('a', 1, 'pc')])], [], TODAY)[0].waste.score).toBe(0);
  });
});
