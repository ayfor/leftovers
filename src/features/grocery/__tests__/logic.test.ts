import { AMBIGUOUS_COMMA_MESSAGE, type PantryItem, type RecipeInput, type RecipeLine } from '@/domain';

import {
  categoriesByKey,
  filterRecipes,
  formatQuantity,
  pantryDraftsFromChecked,
  parseQuantity,
  previewNote,
  quantityError,
  QUANTITY_ERROR,
  partitionItems,
  partitionLists,
  previewFromRecipes,
  progressLabel,
  titleForRecipes,
  type ItemLike,
} from '../logic';

const TODAY = new Date(2027, 0, 2, 8, 0, 0);

function line(key: string, quantity: number, unit: RecipeLine['unit'], optional = false): RecipeLine {
  return { key, name: key, quantity, unit, optional };
}
function recipe(id: string, lines: RecipeLine[]): RecipeInput {
  return { id, title: id, minutes: 20, lines };
}
function pantry(key: string, remaining: number, unit: PantryItem['unit'], extra: Partial<PantryItem> = {}): PantryItem {
  return {
    id: `p-${key}`,
    name: key,
    key,
    quantity: remaining,
    quantity_remaining: remaining,
    unit,
    state: 'raw',
    status: 'active',
    expiry_date: null,
    updated_at: '2027-01-01T00:00:00',
    ...extra,
  };
}
function gItem(name: string, checked: boolean, extra: Partial<ItemLike> = {}): ItemLike {
  return { id: name, key: name, name, quantity: 1, unit: 'pc', have_quantity: 0, checked, ...extra };
}

describe('formatQuantity', () => {
  it('shows units except for pieces and trims float noise', () => {
    expect(formatQuantity(200, 'g')).toBe('200 g');
    expect(formatQuantity(0.30000000004, 'kg')).toBe('0.3 kg');
    expect(formatQuantity(3, 'pc')).toBe('3');
  });
});

describe('progressLabel', () => {
  it('describes counts', () => {
    expect(progressLabel({ items: [] })).toBe('No items');
    expect(progressLabel({ items: [{ checked: false }] })).toBe('1 item · none checked');
    expect(progressLabel({ items: [{ checked: true }, { checked: false }, { checked: true }] })).toBe(
      '3 items · 2 checked',
    );
    expect(progressLabel({ items: [{ checked: true }, { checked: true }] })).toBe('2 items · all checked');
  });
});

describe('partitionLists', () => {
  it('puts open lists first (newest first) and completed after (latest completed first)', () => {
    const lists = [
      { id: 'a', title: 'a', created_at: '2027-01-01', completed_at: '2027-01-03', items: [] },
      { id: 'b', title: 'b', created_at: '2027-01-02', completed_at: null, items: [] },
      { id: 'c', title: 'c', created_at: '2026-12-01', completed_at: '2027-01-05', items: [] },
      { id: 'd', title: 'd', created_at: '2027-01-04', completed_at: null, items: [] },
    ];
    const { open, completed } = partitionLists(lists);
    expect(open.map((l) => l.id)).toEqual(['d', 'b']);
    expect(completed.map((l) => l.id)).toEqual(['c', 'a']);
  });
});

describe('partitionItems', () => {
  it('splits unchecked and checked, alphabetical within each', () => {
    const { unchecked, checked } = partitionItems([gItem('milk', true), gItem('egg', false), gItem('bread', true), gItem('apple', false)]);
    expect(unchecked.map((i) => i.name)).toEqual(['apple', 'egg']);
    expect(checked.map((i) => i.name)).toEqual(['bread', 'milk']);
  });
});

describe('previewFromRecipes', () => {
  it('splits lines into what to buy and what the pantry fully covers', () => {
    const r = recipe('r', [line('flour', 500, 'g'), line('egg', 4, 'pc'), line('milk', 1, 'cup')]);
    const p = [pantry('flour', 0.2, 'kg'), pantry('egg', 6, 'pc')];
    const { toBuy, covered } = previewFromRecipes([r], p, TODAY);
    expect(toBuy).toEqual([
      expect.objectContaining({ key: 'flour', quantity: 300, unit: 'g', have_quantity: 200 }),
      expect.objectContaining({ key: 'milk', quantity: 1, unit: 'cup', have_quantity: 0 }),
    ]);
    expect(covered).toEqual([{ key: 'egg', name: 'egg', quantity: 4, unit: 'pc' }]);
  });

  it('does not treat expired pantry items as cover', () => {
    const r = recipe('r', [line('egg', 2, 'pc')]);
    const { toBuy, covered } = previewFromRecipes([r], [pantry('egg', 6, 'pc', { expiry_date: '2026-12-01' })], TODAY);
    expect(toBuy).toHaveLength(1);
    expect(covered).toEqual([]);
  });

  it('keys covered lines by dimension so a covered tsp line does not hide a pc line', () => {
    const a = recipe('a', [line('garlic', 2, 'pc')]);
    const b = recipe('b', [line('garlic', 1, 'tsp')]);
    const { toBuy, covered } = previewFromRecipes([a, b], [pantry('garlic', 10, 'ml')], TODAY);
    expect(toBuy.map((l) => l.unit)).toEqual(['pc']);
    expect(covered.map((l) => l.unit)).toEqual(['tsp']);
  });

  it('returns nothing for no recipes', () => {
    expect(previewFromRecipes([], [], TODAY)).toEqual({ toBuy: [], covered: [] });
  });
});

describe('titleForRecipes', () => {
  it('names the list after the recipes', () => {
    expect(titleForRecipes([])).toBe('Grocery list');
    expect(titleForRecipes(['Soup'])).toBe('Soup');
    expect(titleForRecipes(['Soup', 'Salad'])).toBe('Soup + Salad');
    expect(titleForRecipes(['Soup', 'Salad', 'Stew'])).toBe('Soup + 2 more');
  });
});

describe('filterRecipes', () => {
  it('matches title case-insensitively', () => {
    const rs = [{ title: 'Tomato Soup' }, { title: 'Fried rice' }];
    expect(filterRecipes(rs, ' soup ')).toEqual([{ title: 'Tomato Soup' }]);
    expect(filterRecipes(rs, '')).toHaveLength(2);
  });
});

describe('parseQuantity', () => {
  it('accepts positive decimals, including a comma', () => {
    expect(parseQuantity('2')).toBe(2);
    expect(parseQuantity(' 1,5 ')).toBe(1.5);
    expect(parseQuantity('.25')).toBe(0.25);
  });
  it('rejects empty, zero, negative and junk', () => {
    for (const bad of ['', '0', '-1', 'abc', '1.2.3', '2 kg']) expect(parseQuantity(bad)).toBeNull();
  });
  it('rejects values that round to zero and values above the cap', () => {
    expect(parseQuantity('0.00001')).toBeNull();
    expect(parseQuantity('100001')).toBeNull();
    expect(parseQuantity('9'.repeat(400))).toBeNull();
    expect(parseQuantity('100000')).toBe(100000);
    expect(parseQuantity('0.0001')).toBe(0.0001);
  });
  it('rejects "1,000" with its own message rather than reading it as 1', () => {
    expect(parseQuantity('1,000')).toBeNull();
    expect(quantityError('1,000')).toBe(AMBIGUOUS_COMMA_MESSAGE);
    expect(quantityError('abc')).toBe(QUANTITY_ERROR);
    expect(quantityError('0,25')).toBeNull();
  });
});

describe('previewNote', () => {
  const butterLine = { key: 'butter', unit: 'tbsp' as const, have_quantity: 0 };
  it('shows usable pantry stock held in another unit dimension, which is not subtracted', () => {
    expect(previewNote(butterLine, [pantry('butter', 250, 'g')], TODAY)).toBe('250 g in pantry, not counted (other unit)');
    expect(previewNote(butterLine, [pantry('butter', 250, 'g'), { ...pantry('butter', 2, 'pc'), id: 'p2' }], TODAY)).toBe(
      '250 g + 2 pc in pantry, not counted (other unit)',
    );
  });
  it('ignores expired, finished and same-dimension stock', () => {
    const p = [
      pantry('butter', 250, 'g', { expiry_date: '2026-12-01' }),
      { ...pantry('butter', 100, 'g', { status: 'used' }), id: 'p2' },
      { ...pantry('butter', 30, 'ml'), id: 'p3' },
    ];
    expect(previewNote(butterLine, p, TODAY)).toBeNull();
  });
  it('combines with the have note', () => {
    expect(previewNote({ ...butterLine, have_quantity: 1 }, [pantry('butter', 250, 'g')], TODAY)).toBe(
      'have 1 tbsp · 250 g in pantry, not counted (other unit)',
    );
  });
});

describe('pantryDraftsFromChecked', () => {
  it('turns checked items into raw pantry drafts with no expiry, inferring category by key', () => {
    const items = [
      gItem('milk', true, { quantity: 1, unit: 'l' }),
      gItem('egg', false),
      gItem('saffron', true, { quantity: 1, unit: 'g' }),
    ];
    const drafts = pantryDraftsFromChecked(items, categoriesByKey([{ key: 'milk', category: 'dairy' }]));
    expect(drafts).toEqual([
      { name: 'milk', key: 'milk', category: 'dairy', quantity: 1, unit: 'l', state: 'raw', expiry_date: null },
      { name: 'saffron', key: 'saffron', category: 'other', quantity: 1, unit: 'g', state: 'raw', expiry_date: null },
    ]);
  });

  it('first known category wins', () => {
    const map = categoriesByKey([
      { key: 'egg', category: 'dairy' },
      { key: 'egg', category: 'other' },
    ]);
    expect(map.get('egg')).toBe('dairy');
  });
});
