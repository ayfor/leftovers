import type { NotificationsAdapter, PermissionState } from '../adapter.types';
import type { ScheduledEntry } from '../reconcile';

export interface FakeAdapter extends NotificationsAdapter {
  /** The device's pending notifications, keyed by id. */
  pending: Map<string, ScheduledEntry & { title: string; body: string; date: Date }>;
  permission: PermissionState;
  /** Permission returned by the next requestPermission call. */
  afterRequest: PermissionState;
  calls: string[];
  /** Simulates the user tapping a notification. */
  tap: (id: string) => void;
}

export function createFakeAdapter(overrides: Partial<Pick<FakeAdapter, 'supported' | 'permission' | 'afterRequest'>> = {}): FakeAdapter {
  const listeners = new Set<(id: string) => void>();
  const fake: FakeAdapter = {
    supported: true,
    pending: new Map(),
    permission: { status: 'granted', canAskAgain: true },
    afterRequest: { status: 'granted', canAskAgain: true },
    calls: [],
    getPermission: jest.fn(async () => {
      fake.calls.push('getPermission');
      return fake.permission;
    }),
    requestPermission: jest.fn(async () => {
      fake.calls.push('requestPermission');
      fake.permission = fake.afterRequest;
      return fake.permission;
    }),
    getScheduled: jest.fn(async () => [...fake.pending.values()].map(({ id, fingerprint }) => ({ id, fingerprint }))),
    cancel: jest.fn(async (id: string) => {
      fake.calls.push(`cancel:${id}`);
      fake.pending.delete(id);
    }),
    schedule: jest.fn(async (n, fingerprint) => {
      fake.calls.push(`schedule:${n.id}`);
      fake.pending.set(n.id, { id: n.id, fingerprint, title: n.title, body: n.body, date: n.date });
    }),
    onTap: jest.fn((listener: (id: string) => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }),
    tap: (id) => listeners.forEach((l) => l(id)),
    ...overrides,
  };
  return fake;
}
