import { parseQuantityText } from '../quantity';

const value = (text: string) => {
  const r = parseQuantityText(text);
  return r.ok ? r.value : r.reason;
};

describe('parseQuantityText', () => {
  it('reads plain and dotted decimals', () => {
    expect(value('250')).toBe(250);
    expect(value(' 1.5 ')).toBe(1.5);
    expect(value('.5')).toBe(0.5);
    expect(value('2.')).toBe(2);
    expect(value('0')).toBe(0);
  });

  it('reads a comma as a decimal separator when one or two digits end the input', () => {
    expect(value('1,5')).toBe(1.5);
    expect(value('0,25')).toBe(0.25);
    expect(value('12,50')).toBe(12.5);
    expect(value(',5')).toBe(0.5);
  });

  it('rejects ambiguous comma input instead of guessing', () => {
    expect(value('1,000')).toBe('ambiguous_comma');
    expect(value('10,000')).toBe('ambiguous_comma');
    expect(value('1,000.5')).toBe('ambiguous_comma');
    expect(value('1,2,3')).toBe('ambiguous_comma');
    expect(value('1,')).toBe('ambiguous_comma');
    expect(value('1.5,25')).toBe('ambiguous_comma');
  });

  it('rejects blanks and non-numbers', () => {
    expect(value('')).toBe('empty');
    expect(value('   ')).toBe('empty');
    expect(value('abc')).toBe('invalid');
    expect(value('-1')).toBe('invalid');
    expect(value('1e3')).toBe('invalid');
    expect(value('1.2.3')).toBe('invalid');
    expect(value('1,5 kg')).toBe('invalid');
    expect(value('.')).toBe('invalid');
  });
});
