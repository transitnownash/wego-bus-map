import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Layer, Source } from 'react-map-gl/maplibre';
import { ICON_LAYOUT } from '../lib/mapLayers';
import './VehicleMarker.scss';

const ANIMATION_DURATION = 1000;

export function vehicleKey(item, index) {
  return String(item.id ?? item.vehicle.vehicle?.id ?? index);
}

export function vehicleFeature(item, key, route, isStale) {
  const { latitude, longitude, bearing } = item.vehicle.position;
  const isOffline = route === undefined || !route.route_gid;
  const kind = route?.route_type === '2' ? 'train' : 'bus';
  const properties = {
    key,
    group: item.vehicle.trip ? 'vehicles' : 'vehiclesNoRoute',
    icon: isOffline ? `${kind}-offline` : kind,
    opacity: isStale ? 0.25 : 1.0,
  };
  if (typeof bearing === 'number') {
    properties.shadow = `${kind}-shadow`;
    properties.bearing = bearing;
  }
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [longitude, latitude] },
    properties,
  };
}

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);

function interpolate(from, to, t) {
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
}

// Glides vehicles from their last drawn position to the latest poll
function useAnimatedFeatures(features) {
  const [displayed, setDisplayed] = useState(features);
  const displayedRef = useRef(features);

  useEffect(() => {
    const from = new Map(displayedRef.current.map((f) => [f.properties.key, f.geometry.coordinates]));
    let frame;
    let start;
    const step = (now) => {
      start ??= now;
      const t = Math.min((now - start) / ANIMATION_DURATION, 1);
      const eased = easeInOut(t);
      const next = features.map((f) => {
        const origin = from.get(f.properties.key);
        if (!origin || t === 1) {
          return f;
        }
        return { ...f, geometry: { type: 'Point', coordinates: interpolate(origin, f.geometry.coordinates, eased) } };
      });
      displayedRef.current = next;
      setDisplayed(next);
      if (t < 1) {
        frame = requestAnimationFrame(step);
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [features]);

  return displayed;
}

// Renders the vehicle layers plus any popup or tooltip pinned to a vehicle, so they move together
function VehicleMarker({
  features, filter, isDark, overlays = [],
}) {
  const displayed = useAnimatedFeatures(features);
  const byKey = new Map(displayed.map((f) => [f.properties.key, f.geometry.coordinates]));

  return (
    <>
      <Source id="vehicles" type="geojson" data={{ type: 'FeatureCollection', features: displayed }}>
        <Layer
          id="vehicle-shadows"
          type="symbol"
          filter={['all', ['has', 'shadow'], filter]}
          layout={{
            ...ICON_LAYOUT,
            'icon-image': isDark ? ['concat', ['get', 'shadow'], '-dark'] : ['get', 'shadow'],
            'icon-rotate': ['get', 'bearing'],
            'icon-rotation-alignment': 'map',
            'icon-offset': [0, 9],
          }}
          paint={{ 'icon-opacity': ['get', 'opacity'] }}
        />
        <Layer
          id="vehicles"
          type="symbol"
          filter={filter}
          layout={{ ...ICON_LAYOUT, 'icon-image': ['get', 'icon'] }}
          paint={{ 'icon-opacity': ['get', 'opacity'] }}
        />
      </Source>
      {overlays.map(({ key, render }) => byKey.has(key) && (
        <React.Fragment key={key}>{render(byKey.get(key))}</React.Fragment>
      ))}
    </>
  );
}

VehicleMarker.propTypes = {
  features: PropTypes.array.isRequired,
  filter: PropTypes.array.isRequired,
  isDark: PropTypes.bool,
  overlays: PropTypes.array,
};

export default VehicleMarker;
