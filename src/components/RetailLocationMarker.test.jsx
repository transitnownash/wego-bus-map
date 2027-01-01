import React from 'react';
import { render, screen } from '@testing-library/react';
import RetailLocationMarker, { retailLocationFeature } from './RetailLocationMarker';

import retailLocations from '../fixtures/retail_locations.json';

const retailLocation = retailLocations.data[0];

test('renders RetailLocationMarker', () => {
  render(<RetailLocationMarker retailLocation={retailLocation} />);
  expect(screen.getByText(retailLocation.name)).toBeInTheDocument();
});

test('retailLocationFeature', () => {
  const feature = retailLocationFeature('r', { ...retailLocation, can_buy_media: false });
  expect(feature.geometry.coordinates).toEqual([Number(retailLocation.longitude), Number(retailLocation.latitude)]);
  expect(feature.properties).toMatchObject({ icon: 'retail-reload-only', size: 0.75 });
});
