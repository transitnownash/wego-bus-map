import circle from '@turf/circle';

export const EMPTY_COLLECTION = { type: 'FeatureCollection', features: [] };

export function collection(features) {
  return { type: 'FeatureCollection', features };
}

export function circleFeature(center, radiusMeters, properties) {
  return circle(center, radiusMeters / 1000, { steps: 64, units: 'kilometers', properties });
}

export const ICON_LAYOUT = {
  'icon-allow-overlap': true,
  'icon-ignore-placement': true,
};

// Bottom to top. Layers mount and remount (after a style swap) in no particular order
export const LAYER_ORDER = [
  'city-border',
  'routes-casing',
  'routes',
  'stop-circles-fill',
  'stop-circles-line',
  'location-circles-fill',
  'location-circles-line',
  'location-circles-dashed',
  'vehicle-shadows',
  'stops',
  'nearby-stops',
  'retail',
  'bcycle',
  'vehicles',
  'user-location',
];

export function enforceLayerOrder(map) {
  const present = map.getLayersOrder().filter((id) => LAYER_ORDER.includes(id));
  const wanted = LAYER_ORDER.filter((id) => present.includes(id));
  if (present.join() !== wanted.join()) {
    wanted.forEach((id) => map.moveLayer(id));
  }
}
