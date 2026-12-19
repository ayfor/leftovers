import { addDays, daysSince, daysUntil, toISODate } from '../dates';
import { applyIngredientEvent } from '../events';
import { normaliseKey, singularise } from '../keys';
import { convert, dimensionOf } from '../units';
import { TODAY } from './fixtures';

describe('dates', () => {
  it('counts calendar days ignoring time of day', () => {
    expect(daysUntil('2027-01-02', TODAY)).toBe(0);
    expect(daysUntil('2027-01-03', new Date(2027, 0, 2, 23, 59))).toBe(1);
    expect(daysUntil('2027-01-01', TODAY)).toBe(-1);
    expect(daysUntil('2027-02-01', TODAY)).toBe(30);
  });

  it('is DST safe', () => {
    expect(daysUntil('2027-03-15', new Date(2027, 2, 13, 12))).toBe(2);
    expect(daysUntil('2027-11-08', new Date(2027, 10, 6, 12))).toBe(2);
  });

  it('formats and adds days across month and year ends', () => {
    expect(toISODate(TODAY)).toBe('2027-01-02');
    expect(addDays('2027-01-01', -2)).toBe('2026-12-30');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('daysSince is never negative', () => {
    expect(daysSince('2026-12-19T10:00:00', TODAY)).toBe(14);
    expect(daysSince('2027-01-05T10:00:00', TODAY)).toBe(0);
  });

  it('rejects garbage dates', () => {
    expect(() => daysUntil('soon', TODAY)).toThrow('Invalid date');
  });
});

describe('normaliseKey', () => {
  it.each([
    ['  Tomatoes ', 'tomato'],
    ['Cherry Tomatoes', 'cherry tomato'],
    ['Scallions', 'green onion'],
    ['spring onions', 'green onion'],
    ['Eggs!', 'egg'],
    ['Berries', 'berry'],
    ['Peaches', 'peach'],
    ['bay leaves', 'bay leaf'],
    ["Confectioners' sugar", 'icing sugar'],
    ['Jalapeño', 'jalapeno'],
    ['half-and-half', 'half and half'],
    ['Hummus', 'hummus'],
    ['asparagus', 'asparagus'],
    ['Glasses', 'glass'],
    ['rice', 'rice'],
    ['', ''],
    ['!!!', ''],
  ])('%p -> %p', (input, expected) => {
    expect(normaliseKey(input)).toBe(expected);
  });

  it('only singularises the last word', () => {
    expect(normaliseKey('Brussels sprouts')).toBe('brussels sprout');
  });

  it('leaves short words alone', () => {
    expect(singularise('gas')).toBe('gas');
  });
});

describe('convert', () => {
  it('converts within mass', () => {
    expect(convert(1.5, 'kg', 'g')).toBe(1500);
    expect(convert(250, 'g', 'kg')).toBe(0.25);
  });

  it('converts within volume', () => {
    expect(convert(1, 'cup', 'ml')).toBe(250);
    expect(convert(3, 'tsp', 'tbsp')).toBe(1);
    expect(convert(1, 'l', 'cup')).toBe(4);
    expect(convert(1, 'tbsp', 'cup')).toBe(0.06);
  });

  it('returns the same quantity for the same unit', () => {
    expect(convert(0.3, 'pc', 'pc')).toBe(0.3);
  });

  it('returns null across dimensions', () => {
    expect(convert(1, 'g', 'ml')).toBeNull();
    expect(convert(1, 'pc', 'kg')).toBeNull();
    expect(convert(1, 'cup', 'pc')).toBeNull();
  });

  it('knows each dimension', () => {
    expect(dimensionOf('kg')).toBe('mass');
    expect(dimensionOf('tsp')).toBe('volume');
    expect(dimensionOf('pc')).toBe('count');
  });
});

describe('applyIngredientEvent', () => {
  const now = '2027-01-02T08:00:00.000Z';
  const base = { quantity: 500, quantity_remaining: 300, status: 'active' as const, finished_at: null };

  it('partial use reduces the remainder and stays active', () => {
    expect(applyIngredientEvent(base, 'use', 100, now)).toEqual({
      quantity: 500,
      quantity_remaining: 200,
      status: 'active',
      finished_at: null,
    });
  });

  it('using the rest finishes it as used', () => {
    expect(applyIngredientEvent(base, 'use', 300, now)).toMatchObject({ quantity_remaining: 0, status: 'used', finished_at: now });
  });

  it('over-use floors at zero', () => {
    expect(applyIngredientEvent(base, 'use', 999, now).quantity_remaining).toBe(0);
  });

  it('partial waste stays active; full waste finishes as wasted', () => {
    expect(applyIngredientEvent(base, 'waste', 50, now).status).toBe('active');
    expect(applyIngredientEvent(base, 'waste', 300, now)).toMatchObject({ status: 'wasted', finished_at: now });
  });

  it('adjust is a signed correction that never finishes the item', () => {
    expect(applyIngredientEvent(base, 'adjust', -400, now)).toMatchObject({ quantity_remaining: 0, status: 'active' });
    expect(applyIngredientEvent(base, 'adjust', 300, now)).toMatchObject({ quantity: 600, quantity_remaining: 600 });
  });

  it('rejects negative use and non-finite amounts', () => {
    expect(() => applyIngredientEvent(base, 'use', -1, now)).toThrow();
    expect(() => applyIngredientEvent(base, 'adjust', Number.NaN, now)).toThrow();
  });
});
