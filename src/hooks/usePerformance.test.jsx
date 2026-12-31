import { vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import performanceFixture from '../fixtures/performance.json';

let response;

vi.mock('../util', async () => {
  const actual = await vi.importActual('../util');
  return { ...actual, getJSON: vi.fn(() => response()) };
});

import usePerformance, { findRoutePerformance, findTripPerformance } from './usePerformance';

describe('usePerformance', () => {
  test('returns the payload when it has a summary', async () => {
    response = () => Promise.resolve(performanceFixture);
    const { result } = renderHook(() => usePerformance());
    await waitFor(() => expect(result.current).toEqual(performanceFixture));
  });

  test('returns null when unavailable or failing', async () => {
    response = () => Promise.resolve([]);
    const { result } = renderHook(() => usePerformance());
    await waitFor(() => expect(result.current).toBeNull());

    response = () => Promise.reject(new Error('down'));
    const { result: failed } = renderHook(() => usePerformance());
    await waitFor(() => expect(failed.current).toBeNull());
  });
});

describe('performance lookups', () => {
  test('finds a route and a trip', () => {
    expect(findRoutePerformance(performanceFixture, '14').median_delay_seconds).toBe(626);
    expect(findRoutePerformance(performanceFixture, 'nope')).toBeNull();
    expect(findTripPerformance(performanceFixture, '387500').status).toBe('late');
    expect(findTripPerformance(performanceFixture, 'nope')).toBeNull();
  });

  test('handle missing data', () => {
    expect(findRoutePerformance(null, '14')).toBeNull();
    expect(findTripPerformance(null, '387500')).toBeNull();
  });
});
