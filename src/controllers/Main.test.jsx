
import { vi } from 'vitest';
import React from 'react';
import { screen, waitFor } from '@testing-library/react';
import { renderWithRouter } from '../test-utils';
import performanceFixture from '../fixtures/performance.json';

let performanceResponse = performanceFixture;

vi.mock('../util', async () => {
  const actual = await vi.importActual('../util');
  return {
    ...actual,
    getJSON: vi.fn((url) => {
      if (url.includes('/realtime/performance.json')) {
        return Promise.resolve(performanceResponse);
      }
      if (url.includes('/routes.json') || url.includes('/agencies.json') || url.includes('services7.arcgis.com')) {
        return Promise.resolve({ data: [] });
      }
      if (url.includes('/realtime/alerts.json') || url.includes('/realtime/trip_updates.json') || url.includes('/realtime/vehicle_positions.json')) {
        return Promise.resolve([]);
      }
      if (url.includes('station_information.json') || url.includes('station_status.json')) {
        return Promise.resolve({ data: { stations: [] } });
      }
      return Promise.resolve({});
    }),
  };
});

import Main from './Main';

test('renders Main', async () => {
  renderWithRouter(<Main />, { route: '/' });

  await waitFor(() => {
    expect(screen.queryByText(/Loading/i)).not.toBeInTheDocument();
  });
});

test('fetches each endpoint once on load', async () => {
  const { getJSON } = await import('../util');
  getJSON.mockClear();
  renderWithRouter(<Main />, { route: '/' });

  await waitFor(() => {
    expect(screen.queryByText(/Loading/i)).not.toBeInTheDocument();
  });

  const urls = getJSON.mock.calls.map(([url]) => url);
  expect(urls).toHaveLength(9);
  expect(new Set(urls).size).toBe(urls.length);
});

test('shows system on-time share linking to performance', async () => {
  performanceResponse = performanceFixture;
  renderWithRouter(<Main />, { route: '/' });

  const link = await screen.findByRole('link', { name: /40%\s+On Time/ });
  expect(link).toHaveAttribute('href', '/performance');
});

test('hides on-time share when performance is unavailable', async () => {
  performanceResponse = [];
  renderWithRouter(<Main />, { route: '/' });

  await waitFor(() => {
    expect(screen.queryByText(/Loading/i)).not.toBeInTheDocument();
  });
  expect(screen.queryByRole('link', { name: /On Time/ })).toBeNull();
  performanceResponse = performanceFixture;
});
