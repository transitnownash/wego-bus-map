import { vi } from 'vitest';
import React from 'react';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithRouter } from '../test-utils';
import routesFixture from '../fixtures/routes.json';
import performanceFixture from '../fixtures/performance.json';

let performanceResponse = performanceFixture;

vi.mock('../util', async () => {
  const actual = await vi.importActual('../util');
  return {
    ...actual,
    getJSON: vi.fn((url) => {
      if (url.includes('/routes.json')) {
        return Promise.resolve(routesFixture);
      }
      if (url.includes('/realtime/performance.json')) {
        return Promise.resolve(performanceResponse);
      }
      return Promise.resolve({});
    }),
  };
});

import Performance from './Performance';

beforeEach(() => {
  performanceResponse = performanceFixture;
});

test('renders summary, histogram, and routes sorted by worst median delay', async () => {
  const { container } = renderWithRouter(<Performance />, { route: '/performance' });

  await waitFor(() => {
    expect(screen.queryByText(/Loading/i)).not.toBeInTheDocument();
  });

  expect(container.querySelector('.performance-headline')).toHaveTextContent('40%');
  expect(screen.getByRole('group', { name: /Delay distribution for 10 trips/ })).toBeInTheDocument();

  const rows = [...container.querySelectorAll('.route-performance .route-performance-badge')].map((el) => el.textContent);
  expect(rows).toEqual(['95', '14', '23', '87']);
  expect(screen.getByText('+59 min')).toBeInTheDocument();
  expect(await screen.findByText(/Next update in \d+s/)).toBeInTheDocument();
});

test('expands a route to show its trips', async () => {
  const { container } = renderWithRouter(<Performance />, { route: '/performance' });

  await waitFor(() => {
    expect(screen.queryByText(/Loading/i)).not.toBeInTheDocument();
  });

  const route87 = [...container.querySelectorAll('.route-performance')].find((el) => el.querySelector('.route-performance-badge').textContent === '87');
  fireEvent.click(within(route87).getByRole('button'));
  expect(await within(route87).findByText('Canceled')).toBeInTheDocument();
  expect(within(route87).getByText((_content, el) => el.tagName === 'DIV' && /^8:00\sAM\s–\s9:12\sAM$/.test(el.textContent))).toBeInTheDocument();
  expect(within(route87).getByRole('link', { name: 'Test Stop 19' })).toHaveAttribute('href', '/stops/STOP19');
});

test('lists trips in order of scheduled start time', async () => {
  const { container } = renderWithRouter(<Performance />, { route: '/performance' });

  await waitFor(() => {
    expect(screen.queryByText(/Loading/i)).not.toBeInTheDocument();
  });

  const route14 = [...container.querySelectorAll('.route-performance')].find((el) => el.querySelector('.route-performance-badge').textContent === '14');
  fireEvent.click(within(route14).getByRole('button'));
  await within(route14).findByRole('table');

  const startTimes = [...route14.querySelectorAll('tbody tr td:first-child .text-nowrap:first-child')].map((el) => el.textContent);
  expect(startTimes[0]).toMatch(/^6:00/);
  expect(startTimes.at(-1)).toMatch(/^6:45/);
});

test('shows unavailable message when the realtime feed is down', async () => {
  performanceResponse = [];
  renderWithRouter(<Performance />, { route: '/performance' });

  expect(await screen.findByText(/performance data is unavailable/i)).toBeInTheDocument();
});
