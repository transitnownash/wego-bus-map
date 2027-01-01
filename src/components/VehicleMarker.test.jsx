import React from 'react';
import { render, screen } from '@testing-library/react';
import VehicleMarker, { vehicleFeature, vehicleKey } from './VehicleMarker';

import vehiclePositionsFixture from '../fixtures/vehicle_positions.json';
import routeFixture from '../fixtures/routes-4.json';

const vehiclePositionData = vehiclePositionsFixture.find((i) => i.id === '1703');

test('vehicleFeature', () => {
  const feature = vehicleFeature(vehiclePositionData, '1703', routeFixture, false);
  const { latitude, longitude, bearing } = vehiclePositionData.vehicle.position;
  expect(feature.geometry.coordinates).toEqual([longitude, latitude]);
  expect(feature.properties).toMatchObject({
    key: '1703', group: 'vehicles', icon: 'bus', opacity: 1, shadow: 'bus-shadow', bearing,
  });
});

test('vehicleFeature marks offline, stale and train vehicles', () => {
  expect(vehicleFeature(vehiclePositionData, 'k', {}, true).properties).toMatchObject({ icon: 'bus-offline', opacity: 0.25 });
  expect(vehicleFeature(vehiclePositionData, 'k', { ...routeFixture, route_type: '2' }, false).properties.icon).toBe('train');
});

test('vehicleKey falls back to index', () => {
  expect(vehicleKey({ vehicle: {} }, 3)).toBe('3');
});

test('renders VehicleMarker with overlays', () => {
  const feature = vehicleFeature(vehiclePositionData, '1703', routeFixture, false);
  render(<VehicleMarker features={[feature]} filter={['literal', true]} overlays={[{ key: '1703', render: () => <span>popup</span> }]} />);
  expect(screen.getByTestId('source-vehicles')).toHaveAttribute('data-count', '1');
  expect(screen.getByText('popup')).toBeInTheDocument();
});
