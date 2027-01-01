import React from 'react';
import { screen } from '@testing-library/react';
import { renderWithRouter } from '../test-utils';
import StopMarker, { stopCircleFeatures, stopFeature, stopIcon } from './StopMarker';
import stopFixture from '../fixtures/stop-DOVDICWF.json';

test('renders StopMarker popup with directions', () => {
  renderWithRouter(<StopMarker stop={stopFixture} />);
  expect(screen.getByText(stopFixture.stop_name)).toBeInTheDocument();
  expect(screen.getByText('Directions')).toBeInTheDocument();
});

test('renders StopMarker tooltip without directions', () => {
  renderWithRouter(<StopMarker stop={stopFixture} isTooltip={true} />);
  expect(screen.queryByText('Directions')).not.toBeInTheDocument();
});

test('stopFeature', () => {
  const feature = stopFeature('k', stopFixture);
  expect(feature.geometry.coordinates).toEqual([Number(stopFixture.stop_lon), Number(stopFixture.stop_lat)]);
  expect(feature.properties).toEqual({
    key: 'k', icon: 'stop', size: 1, opacity: 1,
  });
  expect(stopFeature('k', stopFixture, { timepoint: '1' }).properties).toMatchObject({ icon: 'stop-timepoint', size: 1.2 });
});

test('stopFeature staleness prefers realtime over the schedule', () => {
  const scheduledPast = { departure_time: '00:00:01' };
  const later = { departure: { time: Math.floor(Date.now() / 1000) + 600 } };
  expect(stopFeature('k', stopFixture, scheduledPast).properties.icon).toBe('stop-stale');
  expect(stopFeature('k', stopFixture, scheduledPast, later).properties.icon).toBe('stop');
  expect(stopFeature('k', stopFixture, { departure_time: '23:59:59' }, {}, true).properties.icon).toBe('stop-stale');
});

test('stopIcon', () => {
  expect(stopIcon(stopFixture)).toBe('stop');
  expect(stopIcon({ stop_gid: 'MCSRVRF', stop_name: 'RIVERFRONT STATION' })).toBe('station-rail');
  expect(stopIcon({ stop_gid: 'MTAMCC', location_type: '1' })).toBe('station-hub');
  expect(stopIcon({ stop_gid: 'HBHS', stop_name: 'HILLSBORO TRANSIT CENTER' })).toBe('station-hub');
  expect(stopIcon({ stop_gid: 'COOLPR', stop_name: 'COOL SPRINGS PARK & RIDE' })).toBe('park-ride');
  expect(stopIcon({ stop_gid: 'MCC4_23', location_type: '0', parent_station_gid: 'MTAMCC' })).toBe('stop');
});

test('stopCircleFeatures', () => {
  expect(stopCircleFeatures(stopFixture)).toHaveLength(0);
  const circles = stopCircleFeatures(stopFixture, [{}]);
  expect(circles.map((c) => c.properties.color)).toEqual(['orange']);
});
