import { cancelOurs, queueCancelOurs, queueSync, syncSchedule } from '../sync';

import { createFakeAdapter } from './fake-adapter';

const NOW = new Date(2027, 0, 1, 8, 0);
const items = [
  { id: '1', name: 'Milk', status: 'active' as const, expiry_date: '2027-01-05' },
  { id: '2', name: 'Spinach', status: 'active' as const, expiry_date: '2027-01-08' },
];

describe('syncSchedule', () => {
  it('schedules the plan when enabled and granted, and is idempotent', async () => {
    const fake = createFakeAdapter();
    const first = await syncSchedule(fake, { items, enabled: true, now: NOW });
    expect(first.scheduled).toHaveLength(4);
    expect([...fake.pending.keys()].sort()).toEqual([
      'expiry-2027-01-03',
      'expiry-2027-01-05',
      'expiry-2027-01-06',
      'expiry-2027-01-08',
    ]);
    const second = await syncSchedule(fake, { items, enabled: true, now: NOW });
    expect(second).toEqual({ cancelled: [], scheduled: [] });
  });

  it('follows pantry changes without touching other notifications', async () => {
    const fake = createFakeAdapter();
    fake.pending.set('dentist', { id: 'dentist', fingerprint: null, title: 'Dentist', body: '', date: NOW });
    await syncSchedule(fake, { items, enabled: true, now: NOW });
    await syncSchedule(fake, { items: [items[1]], enabled: true, now: NOW });
    expect([...fake.pending.keys()].sort()).toEqual(['dentist', 'expiry-2027-01-06', 'expiry-2027-01-08']);
  });

  it('cancels ours when turned off, without asking for permission', async () => {
    const fake = createFakeAdapter();
    await syncSchedule(fake, { items, enabled: true, now: NOW });
    fake.calls.length = 0;
    await syncSchedule(fake, { items, enabled: false, now: NOW });
    expect(fake.pending.size).toBe(0);
    expect(fake.calls).not.toContain('getPermission');
    expect(fake.calls).not.toContain('requestPermission');
  });

  it('plans nothing (and never prompts) when permission is not granted', async () => {
    const fake = createFakeAdapter({ permission: { status: 'denied', canAskAgain: false } });
    const result = await syncSchedule(fake, { items, enabled: true, now: NOW });
    expect(result.scheduled).toEqual([]);
    expect(fake.requestPermission).not.toHaveBeenCalled();
  });

  it('is a no-op on an unsupported platform (web)', async () => {
    const fake = createFakeAdapter({ supported: false });
    expect(await syncSchedule(fake, { items, enabled: true, now: NOW })).toEqual({ cancelled: [], scheduled: [] });
    expect(fake.getScheduled).not.toHaveBeenCalled();
  });
});

describe('cancelOurs', () => {
  it('cancels only our notifications', async () => {
    const fake = createFakeAdapter();
    await syncSchedule(fake, { items, enabled: true, now: NOW });
    fake.pending.set('dentist', { id: 'dentist', fingerprint: null, title: 'Dentist', body: '', date: NOW });
    await cancelOurs(fake);
    expect([...fake.pending.keys()]).toEqual(['dentist']);
  });
});

describe('queueSync', () => {
  it('runs syncs one after another and survives a failure', async () => {
    const fake = createFakeAdapter();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    (fake.getScheduled as jest.Mock).mockRejectedValueOnce(new Error('boom'));
    const failed = queueSync(fake, { items, enabled: true, now: NOW });
    const ok = queueSync(fake, { items, enabled: true, now: NOW });
    expect(await failed).toEqual({ cancelled: [], scheduled: [] });
    expect((await ok).scheduled).toHaveLength(4);
    warn.mockRestore();
  });

  it('cancels after a sync already in flight, so sign-out leaves nothing behind', async () => {
    const fake = createFakeAdapter();
    const inFlight = queueSync(fake, { items, enabled: true, now: NOW });
    const cancelled = queueCancelOurs(fake);
    await Promise.all([inFlight, cancelled]);
    expect(fake.pending.size).toBe(0);
  });

  it('cancelling never rejects', async () => {
    const fake = createFakeAdapter();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    (fake.getScheduled as jest.Mock).mockRejectedValueOnce(new Error('boom'));
    await expect(queueCancelOurs(fake)).resolves.toBeUndefined();
    warn.mockRestore();
  });
});
