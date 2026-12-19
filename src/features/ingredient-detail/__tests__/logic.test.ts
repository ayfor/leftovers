import { AMBIGUOUS_COMMA_MESSAGE } from '@/domain';

import { checkUseAmount, eventLabel, quickAmounts, remainingOfTotal } from '../logic';

describe('checkUseAmount', () => {
  it('accepts an amount up to what is left', () => {
    expect(checkUseAmount('100', 300, 'g')).toEqual({ ok: true, amount: 100 });
    expect(checkUseAmount('300', 300, 'g')).toEqual({ ok: true, amount: 300 });
    expect(checkUseAmount('0,5', 1, 'pc')).toEqual({ ok: true, amount: 0.5 });
  });

  it('explains an ambiguous comma instead of reading "1,000" as 1', () => {
    expect(checkUseAmount('1,000', 5000, 'g')).toEqual({ ok: false, error: AMBIGUOUS_COMMA_MESSAGE });
  });

  it('explains bad amounts', () => {
    expect(checkUseAmount('', 300, 'g')).toEqual({ ok: false, error: 'Enter a number, for example 100' });
    expect(checkUseAmount('0', 300, 'g')).toEqual({ ok: false, error: 'Must be more than 0' });
    expect(checkUseAmount('301', 300, 'g')).toEqual({ ok: false, error: 'Only 300 g left' });
    expect(checkUseAmount('-5', 300, 'g')).toEqual({ ok: false, error: 'Enter a number, for example 100' });
  });

  it('treats an amount within display rounding of what is left as all of it', () => {
    // 0.4375 pc left is shown as "0.44": typing what is shown must not be refused.
    expect(checkUseAmount('0.44', 0.4375, 'pc')).toEqual({ ok: true, amount: 0.4375 });
    // Typing 0.434 would otherwise leave an active item reading "0 of 1 pc".
    expect(checkUseAmount('0.434', 0.4375, 'pc')).toEqual({ ok: true, amount: 0.4375 });
    expect(checkUseAmount('0.43', 0.4375, 'pc')).toEqual({ ok: true, amount: 0.43 });
    expect(checkUseAmount('0.45', 0.4375, 'pc')).toEqual({ ok: false, error: 'Only 0.44 pc left' });
  });

  it('has no floating point residue', () => {
    expect(checkUseAmount('0.3', 0.1 + 0.2, 'l')).toEqual({ ok: true, amount: 0.1 + 0.2 });
  });
});

describe('quickAmounts', () => {
  it('offers a quarter, half and all', () => {
    expect(quickAmounts(400)).toEqual([
      { label: 'Quarter', amount: 100 },
      { label: 'Half', amount: 200 },
      { label: 'All', amount: 400 },
    ]);
  });

  it('drops empty choices', () => {
    expect(quickAmounts(0)).toEqual([]);
  });
});

describe('labels', () => {
  it('describes events in the item unit', () => {
    expect(eventLabel('use', 200, 'g')).toBe('Used 200 g');
    expect(eventLabel('waste', 1, 'pc')).toBe('Wasted 1 pc');
    expect(eventLabel('adjust', 50, 'ml')).toBe('Adjusted +50 ml');
    expect(eventLabel('adjust', -0.5, 'l')).toBe('Adjusted −0.5 l');
  });

  it('shows remaining of total', () => {
    expect(remainingOfTotal(300, 500, 'g')).toBe('300 of 500 g');
    expect(remainingOfTotal(1 / 3, 1, 'pc')).toBe('0.33 of 1 pc');
  });
});
