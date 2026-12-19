import { planNotifications, type PlannedNotification } from '@/domain';

import { describeNext, describeWhen, fingerprintOf, isOurs, reconcile, type ScheduledEntry } from '../reconcile';

// Friday 2027-01-01, 08:00 local.
const NOW = new Date(2027, 0, 1, 8, 0);

function item(name: string, expiry: string | null, status: 'active' | 'used' = 'active') {
  return { id: name, name, status, expiry_date: expiry };
}

function scheduledFrom(plan: PlannedNotification[]): ScheduledEntry[] {
  return plan.map((n) => ({ id: n.id, fingerprint: fingerprintOf(n) }));
}

describe('isOurs', () => {
  it('recognises plan ids only', () => {
    expect(isOurs('expiry-2027-01-03')).toBe(true);
    expect(isOurs('some-other-app-reminder')).toBe(false);
    expect(isOurs('')).toBe(false);
  });
});

describe('reconcile', () => {
  const plan = planNotifications([item('Milk', '2027-01-05'), item('Spinach', '2027-01-08')], NOW);

  it('schedules the whole plan when nothing is scheduled', () => {
    const result = reconcile([], plan);
    expect(result.cancel).toEqual([]);
    expect(result.schedule.map((n) => n.id)).toEqual([
      'expiry-2027-01-03',
      'expiry-2027-01-05',
      'expiry-2027-01-06',
      'expiry-2027-01-08',
    ]);
  });

  it('does nothing when the device already matches the plan', () => {
    expect(reconcile(scheduledFrom(plan), plan)).toEqual({ cancel: [], schedule: [] });
  });

  it('cancels ours that are no longer planned and schedules the missing ones', () => {
    const next = planNotifications([item('Spinach', '2027-01-08'), item('Eggs', '2027-01-04')], NOW);
    const result = reconcile(scheduledFrom(plan), next);
    expect(result.cancel.sort()).toEqual(['expiry-2027-01-03', 'expiry-2027-01-05']);
    expect(result.schedule.map((n) => n.id)).toEqual(['expiry-2027-01-02', 'expiry-2027-01-04']);
  });

  it('reschedules a day whose content changed', () => {
    const grown = planNotifications(
      [item('Milk', '2027-01-05'), item('Cream', '2027-01-05'), item('Spinach', '2027-01-08')],
      NOW,
    );
    const result = reconcile(scheduledFrom(plan), grown);
    expect(result.cancel.sort()).toEqual(['expiry-2027-01-03', 'expiry-2027-01-05']);
    expect(result.schedule.map((n) => n.id)).toEqual(['expiry-2027-01-03', 'expiry-2027-01-05']);
    expect(result.schedule[0].body).toBe('2 items expire in 2 days.');
  });

  it('never touches notifications that are not ours', () => {
    const foreign: ScheduledEntry[] = [
      { id: 'dentist', fingerprint: null },
      { id: 'expiry-legacy-without-fingerprint', fingerprint: null },
    ];
    const result = reconcile(foreign, []);
    expect(result.cancel).toEqual(['expiry-legacy-without-fingerprint']);
  });

  it('cancels everything of ours for an empty plan', () => {
    expect(reconcile(scheduledFrom(plan), []).cancel).toHaveLength(plan.length);
  });

  it('caps the schedule at the limit, keeping the soonest', () => {
    const result = reconcile([], plan, 2);
    expect(result.schedule.map((n) => n.id)).toEqual(['expiry-2027-01-03', 'expiry-2027-01-05']);
    const shrunk = reconcile(scheduledFrom(plan), plan, 2);
    expect(shrunk.cancel.sort()).toEqual(['expiry-2027-01-06', 'expiry-2027-01-08']);
    expect(shrunk.schedule).toEqual([]);
  });
});

describe('describeWhen', () => {
  it('uses today, tomorrow, a weekday within the week, then a full date', () => {
    expect(describeWhen(new Date(2027, 0, 1, 9), NOW)).toBe('today 09:00');
    expect(describeWhen(new Date(2027, 0, 2, 9), NOW)).toBe('tomorrow 09:00');
    expect(describeWhen(new Date(2027, 0, 5, 9), NOW)).toBe('Tuesday 09:00');
    expect(describeWhen(new Date(2027, 0, 12, 9), NOW)).toBe('Tuesday 12 January 09:00');
  });
});

describe('describeNext', () => {
  it('says nothing is scheduled for an empty plan', () => {
    expect(describeNext([], NOW)).toBe('Nothing scheduled');
  });

  it('describes the first planned notification', () => {
    const plan = planNotifications(
      [item('Milk', '2027-01-07'), item('Cream', '2027-01-07'), item('Eggs', '2027-01-07')],
      NOW,
    );
    expect(describeNext(plan, NOW)).toBe('Next: 3 items expire in 2 days, Tuesday 09:00');
  });

  it('ignores items without an expiry or not active', () => {
    const plan = planNotifications([item('Rice', null), item('Old milk', '2027-01-07', 'used')], NOW);
    expect(describeNext(plan, NOW)).toBe('Nothing scheduled');
  });
});
