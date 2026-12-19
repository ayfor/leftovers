import { atRisk, urgency, urgencyLabel } from '../urgency';
import { item, TODAY } from './fixtures';

describe('urgency', () => {
  it.each([
    [null, 'none'],
    ['2026-12-31', 'expired'],
    ['2027-01-01', 'expired'],
    ['2027-01-02', 'urgent'],
    ['2027-01-04', 'urgent'],
    ['2027-01-05', 'soon'],
    ['2027-01-07', 'soon'],
    ['2027-01-08', 'fine'],
  ])('expiry %p is %p', (expiry_date, expected) => {
    expect(urgency({ expiry_date }, TODAY)).toBe(expected);
  });

  it('labels with a word', () => {
    expect(urgencyLabel({ expiry_date: null }, TODAY)).toBeNull();
    expect(urgencyLabel({ expiry_date: '2027-01-01' }, TODAY)).toBe('expired');
    expect(urgencyLabel({ expiry_date: '2027-01-02' }, TODAY)).toBe('today');
    expect(urgencyLabel({ expiry_date: '2027-01-03' }, TODAY)).toBe('1 day');
    expect(urgencyLabel({ expiry_date: '2027-01-06' }, TODAY)).toBe('4 days');
  });
});

describe('atRisk', () => {
  it('ignores fine, undated, fresh items and non-active items', () => {
    const items = [
      item({ expiry_date: '2027-01-20' }),
      item({ expiry_date: null }),
      item({ expiry_date: '2027-01-01', status: 'used' }),
      item({ expiry_date: '2027-01-01', status: 'wasted' }),
    ];
    expect(atRisk(items, TODAY)).toEqual([]);
  });

  it('flags expired, urgent and soon with their reason', () => {
    const result = atRisk(
      [
        item({ name: 'soon', expiry_date: '2027-01-06' }),
        item({ name: 'expired', expiry_date: '2026-12-30' }),
        item({ name: 'urgent', expiry_date: '2027-01-03' }),
      ],
      TODAY,
    );
    expect(result.map((r) => [r.item.name, r.reasons, r.days])).toEqual([
      ['expired', ['expired'], -3],
      ['urgent', ['urgent'], 1],
      ['soon', ['soon'], 4],
    ]);
  });

  it('flags partly used items untouched for 3 days, not 2', () => {
    const idle = item({ name: 'idle', quantity: 2, quantity_remaining: 1, updated_at: '2026-12-30T12:00:00' });
    const recent = item({ name: 'recent', quantity: 2, quantity_remaining: 1, updated_at: '2026-12-31T12:00:00' });
    const full = item({ name: 'full', updated_at: '2026-12-29T12:00:00' });
    const result = atRisk([idle, recent, full], TODAY);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ item: idle, reasons: ['partly_used'], urgency: 'none', days: null });
  });

  it('flags forgotten items (14 days without an update), even with no expiry', () => {
    const old = item({ name: 'old', updated_at: '2026-12-19T09:00:00' });
    const result = atRisk([old], TODAY);
    expect(result[0].reasons).toEqual(['forgotten']);
  });

  it('collects every reason and sorts most urgent first, then by days', () => {
    const many = item({
      name: 'many',
      expiry_date: '2027-01-03',
      quantity: 4,
      quantity_remaining: 1,
      updated_at: '2026-12-01T09:00:00',
    });
    const lessUrgent = item({ name: 'later', expiry_date: '2027-01-04' });
    const forgotten = item({ name: 'forgotten', updated_at: '2026-12-01T09:00:00' });
    const result = atRisk([forgotten, lessUrgent, many], TODAY);
    expect(result.map((r) => r.item.name)).toEqual(['many', 'later', 'forgotten']);
    expect(result[0].reasons).toEqual(['urgent', 'partly_used', 'forgotten']);
  });
});
