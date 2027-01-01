import React from 'react';
import { render, screen } from '@testing-library/react';
import BCycleMarker, { bCycleFeature, isStationInstalled } from './BCycleMarker';

import stationInformationFixture from '../fixtures/bcycle-station_information.json';
import stationStatusFixture from '../fixtures/bcycle-station_status.json';

const station = { ...stationInformationFixture.data.stations[0] };
station.status = stationStatusFixture.data.stations.find((i) => station.station_id === i.station_id);

test('renders BCycleMarker', () => {
  render(<BCycleMarker station={station} />);
  expect(screen.getAllByText(station.name).length).toBeGreaterThan(0);
  expect(screen.getByText('BCycle Nashville')).toBeInTheDocument();
});

test('bCycleFeature', () => {
  expect(isStationInstalled(station)).toBe(true);
  expect(isStationInstalled({})).toBe(false);
  const feature = bCycleFeature(station);
  expect(feature.geometry.coordinates).toEqual([station.lon, station.lat]);
  expect(feature.properties.key).toBe(station.station_id);
});
