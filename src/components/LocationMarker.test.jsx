import React from 'react';
import { render, screen } from '@testing-library/react';
import LocationMarker, { locationCircleFeatures } from './LocationMarker';

test('renders LocationMarker', () => {
  render(<LocationMarker accuracy={12.34} />);
  expect(screen.getByText(/Accuracy: 12.3 meters/)).toBeInTheDocument();
});

test('locationCircleFeatures', () => {
  const [accuracy, search] = locationCircleFeatures({ latitude: 36.16, longitude: -86.78, accuracy: 20 });
  expect(accuracy.properties.fill).toBe(true);
  expect(search.properties.dashed).toBe(true);
});
