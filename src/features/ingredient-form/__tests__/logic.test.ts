import { AMBIGUOUS_COMMA_MESSAGE } from '@/domain';
import {
  defaultFormValues,
  expiryForChoice,
  formatDay,
  isNotFoundError,
  isValidISODate,
  makeIngredientSchema,
  parseAmount,
  remainingAfterQuantityEdit,
  suggestedExpiryDays,
  toIngredientPatch,
  toNewIngredient,
  valuesFromIngredient,
  type IngredientFormValues,
} from '../logic';

/** Saturday 2027-01-02. */
const TODAY = new Date(2027, 0, 2, 8, 0, 0);

const values = (overrides: Partial<IngredientFormValues> = {}): IngredientFormValues => ({
  name: 'Rice',
  category: 'grain',
  quantity: '500',
  unit: 'g',
  state: 'cooked',
  expiry: '2027-01-05',
  ...overrides,
});

describe('parseAmount', () => {
  it('reads decimals with a point or comma', () => {
    expect(parseAmount('250')).toBe(250);
    expect(parseAmount(' 1.5 ')).toBe(1.5);
    expect(parseAmount('1,5')).toBe(1.5);
    expect(parseAmount('.5')).toBe(0.5);
  });

  it('is NaN for blank or junk', () => {
    expect(parseAmount('')).toBeNaN();
    expect(parseAmount('abc')).toBeNaN();
    expect(parseAmount('1.2.3')).toBeNaN();
    expect(parseAmount('-2')).toBeNaN();
  });

  it('rejects "1,000" rather than reading it as 1', () => {
    expect(parseAmount('1,000')).toBeNaN();
    expect(parseAmount('0,25')).toBe(0.25);
  });
});

describe('dates', () => {
  it('accepts only real calendar dates', () => {
    expect(isValidISODate('2027-01-05')).toBe(true);
    expect(isValidISODate('2028-02-29')).toBe(true);
    expect(isValidISODate('2027-02-29')).toBe(false);
    expect(isValidISODate('2027-1-5')).toBe(false);
    expect(isValidISODate('tomorrow')).toBe(false);
  });

  it('maps quick choices to dates', () => {
    expect(expiryForChoice(3, TODAY)).toBe('2027-01-05');
    expect(expiryForChoice(30, TODAY)).toBe('2027-02-01');
    expect(expiryForChoice(null, TODAY)).toBe('');
  });

  it('formats a day, adding the year only when it differs', () => {
    expect(formatDay('2027-01-05', TODAY)).toBe('Tue 5 Jan');
    expect(formatDay('2026-12-31', TODAY)).toBe('Thu 31 Dec 2026');
  });
});

describe('suggested expiry', () => {
  it('gives a leftover three days whatever it was', () => {
    expect(suggestedExpiryDays('meat', 'leftover')).toBe(3);
    expect(suggestedExpiryDays('grain', 'leftover')).toBe(3);
  });

  it('uses category for raw food and none for shelf-stable items', () => {
    expect(suggestedExpiryDays('seafood', 'raw')).toBe(1);
    expect(suggestedExpiryDays('produce', 'raw')).toBe(5);
    expect(suggestedExpiryDays('pantry', 'raw')).toBeNull();
    expect(suggestedExpiryDays('produce', 'frozen')).toBe(90);
  });

  it('seeds the new form with produce defaults', () => {
    expect(defaultFormValues(TODAY)).toMatchObject({ category: 'produce', state: 'raw', expiry: '2027-01-07' });
  });
});

describe('remainingAfterQuantityEdit', () => {
  it('follows the total for an untouched item', () => {
    expect(remainingAfterQuantityEdit({ quantity: 500, quantity_remaining: 500, status: 'active' }, 750)).toBe(750);
    expect(remainingAfterQuantityEdit({ quantity: 500, quantity_remaining: 500, status: 'active' }, 200)).toBe(200);
  });

  it('keeps the used amount for a partly used item', () => {
    expect(remainingAfterQuantityEdit({ quantity: 500, quantity_remaining: 300, status: 'active' }, 400)).toBe(200);
    expect(remainingAfterQuantityEdit({ quantity: 500, quantity_remaining: 300, status: 'active' }, 1000)).toBe(800);
  });

  it('never goes below 0 or above the new total', () => {
    expect(remainingAfterQuantityEdit({ quantity: 500, quantity_remaining: 300, status: 'active' }, 100)).toBe(0);
    // Data that is already inconsistent (remaining above total) is pulled back to the total.
    expect(remainingAfterQuantityEdit({ quantity: 100, quantity_remaining: 150, status: 'active' }, 80)).toBe(80);
  });

  it('keeps a finished item at 0', () => {
    expect(remainingAfterQuantityEdit({ quantity: 2, quantity_remaining: 0, status: 'used' }, 3)).toBe(0);
  });
});

describe('schema', () => {
  const schema = makeIngredientSchema();
  const issues = (v: IngredientFormValues, s = schema) => {
    const r = s.safeParse(v);
    return r.success ? {} : Object.fromEntries(r.error.issues.map((i) => [i.path[0], i.message]));
  };

  it('accepts a valid ingredient and a blank expiry', () => {
    expect(issues(values())).toEqual({});
    expect(issues(values({ expiry: '' }))).toEqual({});
  });

  it('explains each bad field', () => {
    expect(issues(values({ name: '   ', quantity: 'lots', expiry: '5 Jan' }))).toEqual({
      name: 'Give it a name',
      quantity: 'Enter a number, for example 250',
      expiry: 'Enter the date as YYYY-MM-DD',
    });
    expect(issues(values({ expiry: '2027-02-30' })).expiry).toBe('That date does not exist');
    expect(issues(values({ quantity: '0' })).quantity).toBe('Must be more than 0');
    expect(issues(values({ quantity: '1,000' })).quantity).toBe(AMBIGUOUS_COMMA_MESSAGE);
  });

  it('in edit mode, refuses a total at or below what is already used', () => {
    const edit = makeIngredientSchema({ used: 200 });
    expect(issues(values({ quantity: '200' }), edit).quantity).toMatch(/200 g is already used/);
    expect(issues(values({ quantity: '201' }), edit)).toEqual({});
  });
});

describe('payloads', () => {
  it('builds a new ingredient without user_id', () => {
    const input = toNewIngredient(values({ name: '  Rice ', quantity: '1,5', expiry: '' }));
    expect(input).toEqual({
      name: 'Rice',
      category: 'grain',
      quantity: 1.5,
      unit: 'g',
      state: 'cooked',
      expiry_date: null,
    });
    expect(input).not.toHaveProperty('user_id');
  });

  it('patches with a consistent remainder', () => {
    const patch = toIngredientPatch(values({ quantity: '400' }), { quantity: 500, quantity_remaining: 300, status: 'active' });
    expect(patch).toMatchObject({ quantity: 400, quantity_remaining: 200, expiry_date: '2027-01-05' });
  });

  it('keeps stored precision in the edit field, so an untouched save does not change the total', () => {
    const item = { name: 'Eggs', category: 'dairy' as const, quantity: 0.125, unit: 'pc' as const, state: 'raw' as const, expiry_date: null };
    const v = valuesFromIngredient(item);
    expect(v.quantity).toBe('0.125');
    expect(toIngredientPatch(v, { quantity: 0.125, quantity_remaining: 0.0625, status: 'active' })).toMatchObject({
      quantity: 0.125,
      quantity_remaining: 0.0625,
    });
  });

  it('round-trips an ingredient into form values', () => {
    expect(
      valuesFromIngredient({ name: 'Milk', category: 'dairy', quantity: 1.25, unit: 'l', state: 'raw', expiry_date: null }),
    ).toEqual({ name: 'Milk', category: 'dairy', quantity: '1.25', unit: 'l', state: 'raw', expiry: '' });
  });
});

describe('isNotFoundError', () => {
  it('recognises no-row and bad-id errors only', () => {
    expect(isNotFoundError({ code: 'PGRST116', message: 'no rows' })).toBe(true);
    expect(isNotFoundError({ code: '22P02', message: 'invalid uuid' })).toBe(true);
    expect(isNotFoundError({ code: '500', message: 'boom' })).toBe(false);
    expect(isNotFoundError(new Error('network'))).toBe(false);
    expect(isNotFoundError(null)).toBe(false);
  });
});
