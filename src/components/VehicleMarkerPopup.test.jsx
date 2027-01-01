import React from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import VehicleMarkerPopup from './VehicleMarkerPopup';

import vehiclePositionsFixture from '../fixtures/vehicle_positions.json';
import tripFixture from '../fixtures/trips-270708.json';
import agenciesFixture from '../fixtures/agencies.json';
import routeFixture from '../fixtures/routes-4.json';

test('renders VehicleMarkerPopup', () => {
  const div = document.createElement('div');
  const root = createRoot(div);
  const vehiclePositionData = vehiclePositionsFixture.find((i) => i.id === '1703');
  const agency = agenciesFixture.data[0];
  root.render(
    <MemoryRouter>
      <VehicleMarkerPopup vehiclePositionData={vehiclePositionData} route={routeFixture} trip={tripFixture} agency={agency} />
    </MemoryRouter>,
  );
});
