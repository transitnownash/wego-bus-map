import React from 'react';
import { render, screen } from '@testing-library/react';
import MockDate from 'mockdate';
import TripProgressBar from './TripProgressBar';

import tripFixture from '../fixtures/trips-270708.json';
import tripUpdatesFixture from '../fixtures/trip_updates.json';

afterEach(() => {
  MockDate.reset();
});

test('renders TripProgressBar', () => {
  MockDate.set('Fri Jul 22 2022 22:10:00 GMT-0500');
  const tripUpdates = tripUpdatesFixture.filter((i) => i.trip_update.trip.trip_id === tripFixture.trip_gid);
  const { container } = render(
    <TripProgressBar trip={tripFixture} tripUpdates={tripUpdates} />,
  );
  expect(container.querySelector('.trip-progress-bar > .progress > div')).toHaveStyle({ width: '17.551%' });
  expect(screen.getByText('2.44 mi')).toBeInTheDocument();
  expect(container).toMatchSnapshot();
});

test('renders TripProgressBar for completed trip', () => {
  MockDate.set('Fri Jul 22 2022 23:59:00 GMT-0500');
  const { container } = render(
    <TripProgressBar trip={tripFixture} tripUpdates={[]} />,
  );
  expect(container.querySelector('.trip-progress-bar-completed')).toBeInTheDocument();
  expect(container.querySelector('.trip-progress-bar > .progress > div')).toHaveStyle({ width: '100%' });
  expect(screen.getByText('13.92 mi')).toBeInTheDocument();
  expect(container).toMatchSnapshot();
});

test('renders empty TripProgressBar for trip not yet started', () => {
  MockDate.set('Fri Jul 22 2022 10:45:00 GMT-0500');
  const { container } = render(
    <TripProgressBar trip={tripFixture} tripUpdates={[]} />,
  );
  expect(container.querySelector('.trip-progress-bar-empty')).toBeInTheDocument();
  expect(container).toMatchSnapshot();
});

test('uses vehicle position along the shape when on route', () => {
  MockDate.set('Fri Jul 22 2022 22:10:00 GMT-0500');
  const tripUpdates = tripUpdatesFixture.filter((i) => i.trip_update.trip.trip_id === tripFixture.trip_gid);
  const vehiclePosition = {
    vehicle: {
      position: { latitude: 36.151656, longitude: -86.798715 },
      timestamp: Date.now() / 1000,
    },
  };
  render(<TripProgressBar trip={tripFixture} tripUpdates={tripUpdates} vehiclePosition={vehiclePosition} />);
  expect(screen.getByText('1.84 mi')).toBeInTheDocument();
});

test('falls back to stop times when vehicle is off route or stale', () => {
  MockDate.set('Fri Jul 22 2022 22:10:00 GMT-0500');
  const tripUpdates = tripUpdatesFixture.filter((i) => i.trip_update.trip.trip_id === tripFixture.trip_gid);
  const offRoute = { vehicle: { position: { latitude: 36.3, longitude: -86.5 }, timestamp: Date.now() / 1000 } };
  const { unmount } = render(<TripProgressBar trip={tripFixture} tripUpdates={tripUpdates} vehiclePosition={offRoute} />);
  expect(screen.getByText('2.44 mi')).toBeInTheDocument();
  unmount();

  const stale = { vehicle: { position: { latitude: 36.151656, longitude: -86.798715 }, timestamp: (Date.now() / 1000) - 600 } };
  render(<TripProgressBar trip={tripFixture} tripUpdates={tripUpdates} vehiclePosition={stale} />);
  expect(screen.getByText('2.44 mi')).toBeInTheDocument();
});
