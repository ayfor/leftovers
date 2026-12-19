import { filterIngredients, formatQuantity, hasFilters, NO_FILTERS, sortByExpiry, sortByFinished } from '../logic';

const base = { key: '', state: 'raw' as const, category: 'produce' as const, expiry_date: null as string | null };

describe('sortByExpiry', () => {
  it('puts the soonest expiry first, no date last, then by name', () => {
    const items = [
      { ...base, name: 'Rice', expiry_date: null },
      { ...base, name: 'Milk', expiry_date: '2027-01-05' },
      { ...base, name: 'Apple', expiry_date: null },
      { ...base, name: 'Spinach', expiry_date: '2027-01-03' },
      { ...base, name: 'Cream', expiry_date: '2027-01-05' },
    ];
    expect(sortByExpiry(items).map((i) => i.name)).toEqual(['Spinach', 'Cream', 'Milk', 'Apple', 'Rice']);
  });
});

describe('sortByFinished', () => {
  it('puts the most recently finished first', () => {
    const items = [
      { name: 'A', finished_at: '2027-01-01T10:00:00Z' },
      { name: 'B', finished_at: null },
      { name: 'C', finished_at: '2027-01-02T10:00:00Z' },
    ];
    expect(sortByFinished(items).map((i) => i.name)).toEqual(['C', 'A', 'B']);
  });
});

describe('filterIngredients', () => {
  const items = [
    { ...base, name: 'Green onion', key: 'green onion' },
    { ...base, name: 'Scallions', key: 'green onion', state: 'cooked' as const },
    { ...base, name: 'Milk', key: 'milk', category: 'dairy' as const },
  ];

  it('returns everything with no filters', () => {
    expect(filterIngredients(items, NO_FILTERS)).toHaveLength(3);
    expect(hasFilters(NO_FILTERS)).toBe(false);
  });

  it('searches names case-insensitively and by normalised key', () => {
    expect(filterIngredients(items, { ...NO_FILTERS, query: '  MILK ' }).map((i) => i.name)).toEqual(['Milk']);
    expect(filterIngredients(items, { ...NO_FILTERS, query: 'green' })).toHaveLength(2);
  });

  it('combines category and state filters', () => {
    expect(filterIngredients(items, { ...NO_FILTERS, category: 'dairy' }).map((i) => i.name)).toEqual(['Milk']);
    const f = { ...NO_FILTERS, category: 'produce' as const, state: 'cooked' as const };
    expect(filterIngredients(items, f).map((i) => i.name)).toEqual(['Scallions']);
    expect(hasFilters(f)).toBe(true);
  });
});

describe('formatQuantity', () => {
  it('drops float noise and trailing zeros', () => {
    expect(formatQuantity(250, 'g')).toBe('250 g');
    expect(formatQuantity(0.1 + 0.2, 'l')).toBe('0.3 l');
    expect(formatQuantity(1 / 3, 'cup')).toBe('0.33 cup');
  });
});
