import { vi } from 'vitest';
import React from 'react';
import { screen, waitFor } from '@testing-library/react';
import { renderWithRoute } from '../test-utils';
import tripFixture from '../fixtures/trips-270708.json';
import routesFixture from '../fixtures/routes.json';
import performanceFixture from '../fixtures/performance.json';

let tripStatus;
let stopSequence;

vi.mock('../util', async () => {
  const actual = await vi.importActual('../util');
  return {
    ...actual,
    getJSON: vi.fn((url) => {
      if (url.includes('/realtime/performance.json')) {
        return Promise.resolve({
          ...performanceFixture,
          routes: [{ route_gid: '3', median_delay_seconds: 360, trips_in_service: 1, trips: [{ trip_gid: '270708', status: tripStatus, delay_seconds: 360, stop_sequence: stopSequence, next_stop_code: 'IGNORED', next_stop_name: 'Ignored' }] }],
        });
      }
      if (url.includes('/realtime/')) return Promise.resolve([]);
      if (url.includes('/block.json')) return Promise.resolve([]);
      if (url.includes('/trips/270708.json')) return Promise.resolve(structuredClone(tripFixture));
      if (url.includes('/routes.json')) return Promise.resolve(routesFixture);
      return Promise.resolve({ data: [] });
    }),
  };
});

import Trip from './Trip';

const renderTrip = async () => {
  renderWithRoute(<Trip />, { route: '/trips/270708', path: '/trips/:trip_id' });
  await waitFor(() => expect(screen.queryByText(/Loading/i)).not.toBeInTheDocument());
};

test('shows schedule adherence and next stop for in-service trips', async () => {
  tripStatus = 'late';
  stopSequence = 4;
  await renderTrip();

  expect(await screen.findByText('6 min behind schedule')).toBeInTheDocument();
  expect(screen.getByText('Next Stop')).toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: '8TH AVE S & BROADWAY AVE SB' })[0]).toHaveAttribute('href', '/stops/8ABROSN');
});

test('hides adherence, and next stop when it is the first stop, for trips not yet departed', async () => {
  tripStatus = 'not_departed';
  stopSequence = 1;
  await renderTrip();

  expect(screen.getByText('270708')).toBeInTheDocument();
  expect(screen.queryByText(/behind schedule/)).toBeNull();
  expect(screen.queryByText('Next Stop')).toBeNull();
});
