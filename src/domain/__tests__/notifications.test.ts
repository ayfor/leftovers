import { planNotifications } from '../notifications';
import { item, TODAY } from './fixtures';

describe('planNotifications', () => {
  it('plans 09:00 two days before and on the day', () => {
    const plan = planNotifications([item({ name: 'Milk', expiry_date: '2027-01-10' })], TODAY);
    expect(plan).toHaveLength(2);
    expect(plan[0]).toMatchObject({ id: 'expiry-2027-01-08', title: 'Use it soon', body: 'Milk expires in 2 days.' });
    expect(plan[0].date).toEqual(new Date(2027, 0, 8, 9, 0, 0));
    expect(plan[1]).toMatchObject({ id: 'expiry-2027-01-10', title: 'Use it today', body: 'Milk expires today.' });
  });

  it('skips items without expiry or not active', () => {
    expect(
      planNotifications(
        [item({ expiry_date: null }), item({ expiry_date: '2027-01-10', status: 'used' })],
        TODAY,
      ),
    ).toEqual([]);
  });

  it('never schedules in the past', () => {
    // Expires tomorrow: the two-days-before slot (yesterday) is gone.
    const tomorrow = planNotifications([item({ expiry_date: '2027-01-03' })], TODAY);
    expect(tomorrow.map((p) => p.id)).toEqual(['expiry-2027-01-03']);
    // Expires today, before 09:00: keep today's 09:00.
    expect(planNotifications([item({ expiry_date: '2027-01-02' })], TODAY)).toHaveLength(1);
    // Expires today, after 09:00: nothing.
    expect(planNotifications([item({ expiry_date: '2027-01-02' })], new Date(2027, 0, 2, 9, 0, 0))).toEqual([]);
    // Already expired: nothing.
    expect(planNotifications([item({ expiry_date: '2026-12-25' })], TODAY)).toEqual([]);
  });

  it('groups items sharing a day into one notification', () => {
    const plan = planNotifications(
      [
        item({ name: 'Milk', expiry_date: '2027-01-10' }),
        item({ name: 'Eggs', expiry_date: '2027-01-10' }),
        item({ name: 'Kale', expiry_date: '2027-01-10' }),
      ],
      TODAY,
    );
    expect(plan.map((p) => p.body)).toEqual(['3 items expire in 2 days.', '3 items expire today.']);
    expect(plan[0].expiringSoon).toEqual(['Milk', 'Eggs', 'Kale']);
  });

  it('merges "today" and "in 2 days" on the same day, at most one per day', () => {
    const plan = planNotifications(
      [item({ name: 'Milk', expiry_date: '2027-01-08' }), item({ name: 'Bread', expiry_date: '2027-01-10' })],
      TODAY,
    );
    const ids = plan.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    const jan8 = plan.find((p) => p.id === 'expiry-2027-01-08');
    expect(jan8).toMatchObject({ title: 'Use it today', body: 'Milk expires today; Bread expires in 2 days.' });
    expect(ids).toEqual(['expiry-2027-01-06', 'expiry-2027-01-08', 'expiry-2027-01-10']);
  });
});
