import React, { createRef } from 'react';
import { screen } from '@testing-library/react';
import { renderWithRouter } from '../test-utils';
import TransitMap from './TransitMap';

import vehiclePositionsFixture from '../fixtures/vehicle_positions.json';

test('renders TransitMap', async () => {
  renderWithRouter(<TransitMap map={createRef()} />);
  expect(await screen.findByTestId('layer-city-border')).toBeInTheDocument();
  expect(screen.getByLabelText('Map layers')).toBeInTheDocument();
});

test('renders vehicles and exposes locate', async () => {
  const map = createRef();
  renderWithRouter(<TransitMap map={map} vehicleMarkers={vehiclePositionsFixture} />);
  expect(await screen.findByTestId('source-vehicles')).toHaveAttribute('data-count', String(vehiclePositionsFixture.length));
  expect(typeof map.current.locate).toBe('function');
});
