import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { useToday } from '../use-today';

describe('useToday', () => {
  let listeners: ((state: AppStateStatus) => void)[];

  beforeEach(() => {
    jest.useFakeTimers();
    listeners = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      listeners.push(listener as (state: AppStateStatus) => void);
      return { remove: () => (listeners = listeners.filter((l) => l !== listener)) } as ReturnType<
        typeof AppState.addEventListener
      >;
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('returns local midnight of the current day', async () => {
    jest.setSystemTime(new Date(2026, 11, 19, 15, 30));
    const { result } = await renderHook(() => useToday());
    expect(result.current).toEqual(new Date(2026, 11, 19));
  });

  it('rolls over just after midnight and keeps identity within a day', async () => {
    jest.setSystemTime(new Date(2026, 11, 19, 23, 58));
    const { result } = await renderHook(() => useToday());
    const first = result.current;

    await act(async () => {
      jest.advanceTimersByTime(60_000);
    });
    expect(result.current).toBe(first);

    await act(async () => {
      jest.advanceTimersByTime(2 * 60_000);
    });
    expect(result.current).toEqual(new Date(2026, 11, 20));

    // And again the next night, from the timer it rescheduled.
    await act(async () => {
      jest.advanceTimersByTime(24 * 60 * 60_000);
    });
    expect(result.current).toEqual(new Date(2026, 11, 21));
  });

  it('catches up when the app returns to the foreground after the timer missed midnight', async () => {
    jest.setSystemTime(new Date(2026, 11, 19, 22, 0));
    const { result } = await renderHook(() => useToday());
    // The phone slept through midnight: the clock moved on but no timer fired.
    jest.setSystemTime(new Date(2026, 11, 20, 8, 0));
    expect(result.current).toEqual(new Date(2026, 11, 19));

    await act(async () => {
      listeners.forEach((l) => l('background'));
    });
    expect(result.current).toEqual(new Date(2026, 11, 19));

    await act(async () => {
      listeners.forEach((l) => l('active'));
    });
    expect(result.current).toEqual(new Date(2026, 11, 20));
  });

  it('returns a fixed date as is, without listening', async () => {
    const fixed = new Date(2027, 0, 5, 12);
    const { result } = await renderHook(() => useToday(fixed));
    expect(result.current).toBe(fixed);
    expect(listeners).toHaveLength(0);
  });

  it('stops listening on unmount', async () => {
    const { unmount } = await renderHook(() => useToday());
    expect(listeners).toHaveLength(1);
    await unmount();
    expect(listeners).toHaveLength(0);
  });
});
