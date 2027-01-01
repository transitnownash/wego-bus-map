import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { getJSON } from '../util';
import { circleFeature } from '../lib/mapLayers';

const GTFS_BASE_URL = import.meta.env.VITE_GTFS_BASE_URL;
export const SEARCH_DISTANCE_IN_METERS = 1609;

export function useNearbyStops(position) {
  const [stops, setStops] = useState([]);
  useEffect(() => {
    if (position === null) {
      return;
    }
    getJSON(`${GTFS_BASE_URL}/stops/near/${position.latitude.toFixed(4)},${position.longitude.toFixed(4)}/${SEARCH_DISTANCE_IN_METERS}.json`)
      .then((s) => setStops(s.data));
  }, [position]);
  return stops;
}

export function locationCircleFeatures(position) {
  const center = [position.longitude, position.latitude];
  return [
    circleFeature(center, position.accuracy, { color: '#3388ff', fill: true }),
    circleFeature(center, SEARCH_DISTANCE_IN_METERS, { color: '#666', dashed: true }),
  ];
}

function LocationMarker({ accuracy }) {
  return (<><strong>Your location.</strong><br />Accuracy: {accuracy.toFixed(1)} meters</>);
}

LocationMarker.propTypes = {
  accuracy: PropTypes.number.isRequired,
};

export default LocationMarker;
