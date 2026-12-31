import { vi } from 'vitest';
import React from 'react';
import { screen, waitFor } from '@testing-library/react';
import { renderWithRoute } from '../test-utils';
import routeFixture from '../fixtures/routes-4.json';
import routeTripsFixture from '../fixtures/routes-4-trips.json';
import performanceFixture from '../fixtures/performance.json';

const routePerformance = { ...performanceFixture.routes[0], route_gid: '4' };
let performanceResponse;

vi.mock('../util', async () => {
  const actual = await vi.importActual('../util');
  return {
    ...actual,
    getJSON: vi.fn((url) => {
      if (url.includes('/realtime/performance.json')) return Promise.resolve(performanceResponse);
      if (url.includes('/realtime/')) return Promise.resolve([]);
      if (url.includes('/routes/4/trips.json')) return Promise.resolve(routeTripsFixture);
      if (url.includes('/routes/4/')) return Promise.resolve({ data: [] });
      if (url.includes('/routes/4.json')) return Promise.resolve(routeFixture);
      return Promise.resolve({ data: [] });
    }),
  };
});

import TransitRoute from './TransitRoute';

const renderRoute = async () => {
  renderWithRoute(<TransitRoute />, { route: '/routes/4', path: '/routes/:route_id' });
  await waitFor(() => expect(screen.queryByText(/Loading/i)).not.toBeInTheDocument());
};

test('shows the route performance summary', async () => {
  performanceResponse = { ...performanceFixture, routes: [routePerformance] };
  await renderRoute();

  expect(await screen.findByText('+10 min')).toBeInTheDocument();
  expect(screen.getByRole('img', { name: '0 early · 1 on time · 2 late' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'System performance' })).toHaveAttribute('href', '/performance');
});

test('omits the summary when performance is unavailable', async () => {
  performanceResponse = [];
  await renderRoute();

  expect(screen.getByText('SHELBY')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'System performance' })).toBeNull();
});
