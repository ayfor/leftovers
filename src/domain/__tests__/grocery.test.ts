import { buildGroceryList } from '../grocery';
import { item, line, recipe, TODAY } from './fixtures';

describe('buildGroceryList', () => {
  it('lists every required line when the pantry is empty', () => {
    const r = recipe('r1', [line('egg', 4, 'pc'), line('flour', 200, 'g')]);
    expect(buildGroceryList([r], [], TODAY)).toEqual([
      { key: 'egg', name: 'egg', quantity: 4, unit: 'pc', have_quantity: 0, source_recipe_id: 'r1' },
      { key: 'flour', name: 'flour', quantity: 200, unit: 'g', have_quantity: 0, source_recipe_id: 'r1' },
    ]);
  });

  it('merges by key and dimension, converting into the first unit', () => {
    const a = recipe('a', [line('flour', 1, 'kg'), line('milk', 1, 'cup')]);
    const b = recipe('b', [line('flour', 250, 'g'), line('milk', 100, 'ml')]);
    const list = buildGroceryList([a, b], [], TODAY);
    expect(list).toEqual([
      { key: 'flour', name: 'flour', quantity: 1.25, unit: 'kg', have_quantity: 0, source_recipe_id: null },
      { key: 'milk', name: 'milk', quantity: 1.4, unit: 'cup', have_quantity: 0, source_recipe_id: null },
    ]);
  });

  it('keeps the same key in different dimensions as separate lines', () => {
    const a = recipe('a', [line('garlic', 2, 'pc')]);
    const b = recipe('b', [line('garlic', 1, 'tsp')]);
    expect(buildGroceryList([a, b], [], TODAY).map((l) => [l.key, l.unit])).toEqual([
      ['garlic', 'pc'],
      ['garlic', 'tsp'],
    ]);
  });

  it('subtracts partial pantry quantities in convertible units and records have_quantity', () => {
    const r = recipe('r', [line('flour', 500, 'g')]);
    const pantry = [item({ key: 'flour', quantity: 1, quantity_remaining: 0.2, unit: 'kg' })];
    expect(buildGroceryList([r], pantry, TODAY)[0]).toMatchObject({ quantity: 300, have_quantity: 200 });
  });

  it('drops lines fully covered by the pantry', () => {
    const r = recipe('r', [line('egg', 4, 'pc')]);
    expect(buildGroceryList([r], [item({ key: 'egg', quantity: 12, quantity_remaining: 6 })], TODAY)).toEqual([]);
  });

  it('ignores expired, inactive and unconvertible pantry items', () => {
    const r = recipe('r', [line('milk', 1, 'l')]);
    const pantry = [
      item({ key: 'milk', quantity_remaining: 1, unit: 'l', expiry_date: '2027-01-01' }),
      item({ key: 'milk', quantity_remaining: 1, unit: 'l', status: 'used' }),
      item({ key: 'milk', quantity_remaining: 1, unit: 'pc' }),
    ];
    expect(buildGroceryList([r], pantry, TODAY)[0]).toMatchObject({ quantity: 1, have_quantity: 0 });
  });

  it('counts items expiring today as usable', () => {
    const r = recipe('r', [line('milk', 1, 'l')]);
    const pantry = [item({ key: 'milk', quantity_remaining: 400, unit: 'ml', expiry_date: '2027-01-02' })];
    expect(buildGroceryList([r], pantry, TODAY)[0]).toMatchObject({ quantity: 0.6, have_quantity: 0.4 });
  });

  it('skips optional lines unless asked', () => {
    const r = recipe('r', [line('egg', 1, 'pc'), line('chive', 1, 'pc', true)]);
    expect(buildGroceryList([r], [], TODAY).map((l) => l.key)).toEqual(['egg']);
    expect(buildGroceryList([r], [], TODAY, { includeOptional: true }).map((l) => l.key)).toEqual(['egg', 'chive']);
  });
});
