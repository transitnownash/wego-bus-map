import React, {
  useState, useCallback, useEffect, useImperativeHandle, useMemo, useRef,
} from 'react';
import PropTypes from 'prop-types';
import {
  Map as MapGL, Layer, Popup, Source,
} from 'react-map-gl/maplibre';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import './TransitMap.scss';
import VehicleMarker, { vehicleFeature, vehicleKey } from './VehicleMarker';
import VehicleMarkerPopup from './VehicleMarkerPopup';
import VehicleMarkerTooltip from './VehicleMarkerTooltip';
import StopMarker, { stopCircleFeatures, stopFeature } from './StopMarker';
import BCycleMarker, { bCycleFeature, isStationInstalled } from './BCycleMarker';
import RetailLocationMarker, { retailLocationFeature } from './RetailLocationMarker';
import LocationMarker, { locationCircleFeatures, useNearbyStops } from './LocationMarker';
import LocateButton from './LocateButton';
import MapLayersControl from './MapLayersControl';
import {
  canHover, formatShapePoints, getJSON, isVehiclePositionStale, projectStopTimeUpdates,
} from '../util';
import { addMapImage, loadMapImages } from '../lib/mapImages';
import {
  collection, EMPTY_COLLECTION, enforceLayerOrder, ICON_LAYOUT,
} from '../lib/mapLayers';
import useColorScheme from '../hooks/useColorScheme';

// MapLibre resolves its worker relative to its own module, which bundling breaks
maplibregl.setWorkerUrl(maplibreWorkerUrl);

const CARTO_API_KEY = import.meta.env.VITE_CARTO_API_KEY;
const GTFS_BASE_URL = import.meta.env.VITE_GTFS_BASE_URL;
const EMPTY_OBJECT = {};
const EMPTY_ARRAY = [];

const STYLE_URLS = {
  light: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
  dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
};

const ATTRIBUTION = { customAttribution: '<a href="http://www.wegotransit.com" target="blank">WeGo</a>' };

// [[west, south], [east, north]]
const REGION_MAX_BOUNDS = [[-87.579122, 35.486335], [-86.097066, 36.725005]];
// MapLibre keeps the whole viewport inside maxBounds, so pad it to let wide maps zoom out to the region
const MAP_MAX_BOUNDS = [[-88.6, 34.9], [-85.1, 37.3]];

// Interactive layer -> kind of thing it draws
const LAYER_TYPES = {
  vehicles: 'vehicle',
  stops: 'stop',
  'nearby-stops': 'nearby',
  bcycle: 'bcycle',
  retail: 'retail',
  'user-location': 'user',
  routes: 'route',
};
const INTERACTIVE_LAYER_IDS = Object.keys(LAYER_TYPES);

const LAYER_LABELS = {
  vehicles: 'Vehicles',
  vehiclesNoRoute: 'Vehicles (No Route)',
  routes: 'Routes',
  stops: 'Stops',
  bcycle: 'BCycle Stations',
  retail: 'QuickTicket Retailers',
  cityBorder: 'City Border',
};

const DEFAULT_VISIBILITY = {
  vehicles: true,
  vehiclesNoRoute: false,
  routes: true,
  stops: true,
  bcycle: true,
  retail: false,
  cityBorder: true,
};

const STOP_LAYOUT = {
  ...ICON_LAYOUT,
  'icon-image': ['get', 'icon'],
  'icon-size': ['interpolate', ['linear'], ['zoom'], 11, ['*', 0.7, ['get', 'size']], 16, ['*', 1.2, ['get', 'size']]],
  'symbol-sort-key': ['case', ['in', 'stop', ['get', 'icon']], ['case', ['in', 'timepoint', ['get', 'icon']], 1, 0], 2],
};
const STOP_PAINT = { 'icon-opacity': ['get', 'opacity'] };
const CIRCLE_FILL_PAINT = { 'fill-color': ['get', 'color'], 'fill-opacity': 0.2 };
const CIRCLE_LINE_PAINT = { 'line-color': ['get', 'color'], 'line-width': 3 };
// Bottom clears the bottom-left buttons
const POPUP_PAN_PADDING = {
  top: 10, right: 10, bottom: 80, left: 10,
};

function transformRequest(url) {
  if (!CARTO_API_KEY) {
    return undefined;
  }
  const parsed = new URL(url, window.location.href);
  if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.cartocdn.com')) {
    return undefined;
  }
  parsed.searchParams.set('key', CARTO_API_KEY);
  return { url: parsed.toString() };
}

function isWithinRegion(longitude, latitude) {
  const [[west, south], [east, north]] = REGION_MAX_BOUNDS;
  return longitude >= west && longitude <= east && latitude >= south && latitude <= north;
}

// MapLibre popups don't auto-pan like Leaflet's did, so nudge the map until the popup fits
function panToPopup(map, popup) {
  const bounds = map.getContainer().getBoundingClientRect();
  const rect = popup.getBoundingClientRect();
  const overflow = (start, end, min, max, padStart, padEnd) => {
    if (start - padStart < min) {
      return start - padStart - min;
    }
    return end + padEnd > max ? Math.min(end + padEnd - max, start - padStart - min) : 0;
  };
  const p = POPUP_PAN_PADDING;
  const dx = overflow(rect.left, rect.right, bounds.left, bounds.right, p.left, p.right);
  const dy = overflow(rect.top, rect.bottom, bounds.top, bounds.bottom, p.top, p.bottom);
  if (dx || dy) {
    map.panBy([dx, dy]);
  }
}

function visibility(isVisible) {
  return isVisible ? 'visible' : 'none';
}

// Map of key -> first item with that key, matching Array#find semantics
function indexFirst(items, keysOf) {
  const index = new Map();
  items.forEach((item) => {
    keysOf(item).forEach((key) => {
      if (!index.has(key)) {
        index.set(key, item);
      }
    });
  });
  return index;
}

function groupBy(items, keysOf) {
  const groups = new Map();
  items.forEach((item) => {
    keysOf(item).forEach((key) => {
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key).push(item);
    });
  });
  return groups;
}

function TransitMap({
  routes = [],
  agencies = [],
  vehicleMarkers = [],
  routeShapes = [],
  routeStops = [],
  alerts = [],
  tripUpdates = [],
  map,
  bCycleStations = [],
  retailLocations = [],
  mapControls = {},
  center = [36.166512, -86.781581],
  zoom = 12,
  minZoom = 10,
  bounds,
  boundsPadding = 25,
  shapeWeight = 8,
}) {
  const mapRef = useRef(null);
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const hoverEnabled = useMemo(canHover, []);

  const [shapes, setShapes] = useState(routeShapes);
  const [stops, setStops] = useState(routeStops);
  const [selected, setSelected] = useState(null);
  const [selectedTrip, setSelectedTrip] = useState(EMPTY_OBJECT);
  const [hovered, setHovered] = useState(null);
  const [cursor, setCursor] = useState('');
  const [location, setLocation] = useState(null);
  const [visible, setVisible] = useState(DEFAULT_VISIBILITY);
  const nearbyStops = useNearbyStops(location);

  const routesById = useMemo(() => indexFirst(routes, (r) => [r.route_gid, r.route_short_name]), [routes]);
  const agenciesById = useMemo(() => indexFirst(agencies, (a) => [a.agency_gid]), [agencies]);
  const tripUpdatesByTripId = useMemo(() => indexFirst(tripUpdates, (i) => [i.trip_update.trip.trip_id]), [tripUpdates]);
  const stopUpdatesByTripId = useMemo(() => {
    const stopsByTripId = groupBy(stops, (s) => [s.trip_gid]);
    const updates = new Map();
    stopsByTripId.forEach((tripStops, tripId) => {
      const tripUpdate = tripUpdatesByTripId.get(tripId);
      if (tripUpdate) {
        updates.set(tripId, projectStopTimeUpdates(tripStops, tripUpdate.trip_update.stop_time_update));
      }
    });
    return updates;
  }, [stops, tripUpdatesByTripId]);
  const alertsByRouteId = useMemo(() => groupBy(alerts, (a) => [a.alert.informed_entity?.[0]?.route_id]), [alerts]);
  // One entry per matching informed entity, so an alert can repeat for a stop
  const alertsByStopId = useMemo(() => groupBy(alerts, (a) => (a.alert.informed_entity || []).map((e) => e.stop_id)), [alerts]);

  const vehicles = useMemo(() => vehicleMarkers.map((item, index) => {
    const key = vehicleKey(item, index);
    if (!item.vehicle.trip) {
      return {
        key, item, route: EMPTY_OBJECT, agency: EMPTY_OBJECT, alerts: EMPTY_ARRAY, feature: vehicleFeature(item, key, EMPTY_OBJECT, isVehiclePositionStale(item)),
      };
    }
    const route = routesById.get(item.vehicle.trip.route_id) || EMPTY_OBJECT;
    return {
      key,
      item,
      route,
      agency: agenciesById.get(route.agency_gid) || EMPTY_OBJECT,
      alerts: alertsByRouteId.get(item.vehicle.trip.route_id) || EMPTY_ARRAY,
      tripUpdate: tripUpdatesByTripId.get(item.vehicle.trip.trip_id),
      feature: vehicleFeature(item, key, route, isVehiclePositionStale(item)),
    };
  }), [vehicleMarkers, routesById, agenciesById, alertsByRouteId, tripUpdatesByTripId]);
  const vehiclesByKey = useMemo(() => new Map(vehicles.map((v) => [v.key, v])), [vehicles]);
  const vehicleFeatures = useMemo(() => vehicles.map((v) => v.feature), [vehicles]);
  const vehicleFilter = useMemo(() => {
    const groups = ['vehicles', 'vehiclesNoRoute'].filter((g) => visible[g]);
    return ['in', ['get', 'group'], ['literal', groups]];
  }, [visible]);

  const shapesByKey = useMemo(() => new Map(shapes.map((s) => [s.shape_gid, s])), [shapes]);
  const shapeData = useMemo(() => collection(shapes.map((item) => ({
    type: 'Feature',
    geometry: { type: 'LineString', coordinates: formatShapePoints(item.points) },
    properties: { key: item.shape_gid, color: `#${item.route_color}` },
  }))), [shapes]);

  const stopEntries = useMemo(() => stops.map((item) => {
    // Composite key keeps repeated stops within a trip distinct
    const key = item.trip_gid ? `${item.trip_gid}-${item.stop_sequence}` : `stop-${item.id ?? item.stop.stop_code}`;
    const stopTimeUpdates = stopUpdatesByTripId.get(item.trip_gid) || EMPTY_ARRAY;
    const sequence = Number(item.stop_sequence);
    const stopUpdate = stopTimeUpdates.find((stu) => Number(stu.stop_sequence) === sequence) || EMPTY_OBJECT;
    // Trip updates drop stops the vehicle has already served
    const isPassed = stopTimeUpdates.length > 0 && stopTimeUpdates.every((stu) => Number(stu.stop_sequence) > sequence);
    const stopAlerts = alertsByStopId.get(item.stop.stop_gid) || EMPTY_ARRAY;
    return {
      key, stop: item.stop, stopTime: item, stopUpdate, stopAlerts, feature: stopFeature(key, item.stop, item, stopUpdate, isPassed),
    };
  }), [stops, stopUpdatesByTripId, alertsByStopId]);
  const nearbyStopEntries = useMemo(() => nearbyStops.map((stop) => {
    const key = `nearby-${stop.id}`;
    return { key, stop, feature: stopFeature(key, stop) };
  }), [nearbyStops]);
  const stopsByKey = useMemo(() => new Map([...stopEntries, ...nearbyStopEntries].map((s) => [s.key, s])), [stopEntries, nearbyStopEntries]);
  const stopData = useMemo(() => collection(stopEntries.map((s) => s.feature)), [stopEntries]);
  const nearbyStopData = useMemo(() => collection(nearbyStopEntries.map((s) => s.feature)), [nearbyStopEntries]);
  const stopCircleData = useMemo(() => collection(stopEntries.flatMap((s) => stopCircleFeatures(s.stop, s.stopAlerts))), [stopEntries]);

  const installedStations = useMemo(() => bCycleStations.filter(isStationInstalled), [bCycleStations]);
  const stationsByKey = useMemo(() => new Map(installedStations.map((s) => [s.station_id, s])), [installedStations]);
  const bCycleData = useMemo(() => collection(installedStations.map(bCycleFeature)), [installedStations]);

  const retailData = useMemo(() => collection(retailLocations.map((item, index) => retailLocationFeature(`retail-${index}`, item))), [retailLocations]);

  const userLocationData = useMemo(() => (location ? collection([{
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [location.longitude, location.latitude] },
    properties: { key: 'user' },
  }]) : EMPTY_COLLECTION), [location]);
  const locationCircleData = useMemo(() => (location ? collection(locationCircleFeatures(location)) : EMPTY_COLLECTION), [location]);

  // ~400 KB of GeoJSON, so keep it out of the main bundle
  const [countyBorders, setCountyBorders] = useState(EMPTY_COLLECTION);
  useEffect(() => {
    let isMounted = true;
    import('../lib/davidson_county_borders.json').then((module) => {
      if (isMounted) {
        setCountyBorders(module.default);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // Layers wait for this so the image resolver is in place before they ask for icons
  const [isMapLoaded, setMapLoaded] = useState(false);
  const onLoad = useCallback((e) => {
    const instance = e.target;
    instance.touchZoomRotate.disableRotation();
    instance.setMissingStyleImageResolver(async (id) => addMapImage(instance, await loadMapImages(), id));
    instance.on('styledata', () => enforceLayerOrder(instance));
    // Narrow maps get a compact attribution that starts expanded over the bottom controls
    instance.once('idle', () => {
      instance.getContainer().querySelector('.maplibregl-compact-show')?.classList.remove('maplibregl-compact-show');
    });
    setMapLoaded(true);
  }, []);

  const locate = useCallback(() => {
    navigator.geolocation.getCurrentPosition((position) => {
      const { latitude, longitude, accuracy } = position.coords;
      if (!isWithinRegion(longitude, latitude)) {
        window.alert('Your location is outside of the bounds of this map.');
        return;
      }
      setLocation({ latitude, longitude, accuracy });
      mapRef.current?.flyTo({ center: [longitude, latitude], zoom: 14 });
    }, (error) => {
      console.error(error);
      window.alert(`Unable to find your location. (${error.message})`);
    }, { timeout: 10000 });
  }, []);
  useImperativeHandle(map, () => ({ locate }), [locate]);

  // Ignore responses for a vehicle that is no longer selected
  const tripRequest = useRef(null);
  const showTripDetails = (vehicle) => {
    tripRequest.current = vehicle.key;
    setSelectedTrip(EMPTY_OBJECT);
    if (!vehicle.item.vehicle.trip) {
      return;
    }
    getJSON(`${GTFS_BASE_URL}/trips/${vehicle.item.vehicle.trip.trip_id}.json`)
      .then((trip) => {
        if (tripRequest.current !== vehicle.key) {
          return;
        }
        trip.shape.route_color = vehicle.route.route_color;
        setShapes([trip.shape]);
        setStops(trip.stop_times);
        setSelectedTrip(trip);
      });
  };

  useEffect(() => {
    if (!selected) {
      return undefined;
    }
    // Watch for size changes too, since vehicle popups grow once their trip loads
    let observer;
    const frame = requestAnimationFrame(() => {
      const map = mapRef.current;
      const popup = map?.getContainer().querySelector('.maplibregl-popup.map-popup');
      if (!popup || typeof ResizeObserver === 'undefined') {
        return;
      }
      observer = new ResizeObserver(() => panToPopup(map, popup));
      observer.observe(popup);
    });
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [selected]);

  const onClick = (e) => {
    const feature = e.features?.[0];
    if (!feature) {
      setSelected(null);
      return;
    }
    const type = LAYER_TYPES[feature.layer.id];
    const { key } = feature.properties;
    if (type === 'route') {
      const shape = shapesByKey.get(key);
      if (shape?.onClick) {
        shape.onClick();
      } else {
        setShapes([]);
        setStops([]);
      }
      return;
    }
    setSelected({ type, key });
    if (type === 'vehicle') {
      showTripDetails(vehiclesByKey.get(key));
    }
  };

  const onMouseMove = (e) => {
    const feature = e.features?.[0];
    setCursor(feature ? 'pointer' : '');
    if (!hoverEnabled) {
      return;
    }
    const type = feature && LAYER_TYPES[feature.layer.id];
    if (!type || type === 'user' || (type === 'route' && !shapesByKey.get(feature.properties.key)?.tooltip)) {
      setHovered(null);
      return;
    }
    const { key } = feature.properties;
    if (type === 'route') {
      setHovered({ type, key, lngLat: [e.lngLat.lng, e.lngLat.lat] });
      return;
    }
    setHovered((h) => (h?.type === type && h.key === key ? h : { type, key }));
  };

  const onMouseOut = () => {
    setHovered(null);
    setCursor('');
  };

  const renderContent = (type, key, isTooltip) => {
    switch (type) {
      case 'vehicle': {
        const v = vehiclesByKey.get(key);
        return isTooltip
          ? <VehicleMarkerTooltip vehiclePositionData={v.item} route={v.route} alerts={v.alerts} />
          : <VehicleMarkerPopup vehiclePositionData={v.item} route={v.route} agency={v.agency} trip={selectedTrip} tripUpdate={v.tripUpdate} alerts={v.alerts} />;
      }
      case 'stop':
      case 'nearby': {
        const s = stopsByKey.get(key);
        return <StopMarker stop={s.stop} stopTime={s.stopTime} stopUpdate={s.stopUpdate} stopAlerts={s.stopAlerts} isTooltip={isTooltip} />;
      }
      case 'bcycle':
        return <BCycleMarker station={stationsByKey.get(key)} isTooltip={isTooltip} />;
      case 'retail':
        return <RetailLocationMarker retailLocation={retailLocations[Number(key.replace('retail-', ''))]} isTooltip={isTooltip} />;
      case 'user':
        return <LocationMarker accuracy={location.accuracy} />;
      case 'route':
        return shapesByKey.get(key).tooltip;
      default:
        return null;
    }
  };

  const positionOf = (overlay) => {
    switch (overlay.type) {
      case 'stop':
      case 'nearby':
        return stopsByKey.get(overlay.key)?.feature.geometry.coordinates;
      case 'bcycle': {
        const station = stationsByKey.get(overlay.key);
        return station && [station.lon, station.lat];
      }
      case 'retail':
        return retailData.features.find((f) => f.properties.key === overlay.key)?.geometry.coordinates;
      case 'user':
        return location && [location.longitude, location.latitude];
      case 'route':
        return shapesByKey.has(overlay.key) ? overlay.lngLat : undefined;
      default:
        return undefined;
    }
  };

  const popupProps = (overlay) => ({
    key: `popup-${overlay.type}-${overlay.key}`,
    offset: overlay.type === 'vehicle' ? 14 : 10,
    anchor: 'bottom',
    maxWidth: 'none',
    closeOnClick: false,
    focusAfterOpen: false,
    className: 'map-popup',
    onClose: () => setSelected(null),
  });

  const tooltipProps = (overlay) => ({
    key: `tooltip-${overlay.type}-${overlay.key}`,
    offset: 14,
    maxWidth: 'none',
    closeButton: false,
    closeOnClick: false,
    focusAfterOpen: false,
    className: 'map-tooltip',
  });

  const renderOverlay = (overlay, props, isTooltip) => {
    const position = positionOf(overlay);
    if (!position) {
      return null;
    }
    return (
      <Popup {...props} longitude={position[0]} latitude={position[1]}>
        {renderContent(overlay.type, overlay.key, isTooltip)}
      </Popup>
    );
  };

  // Hide the tooltip for whatever already has its popup open
  const shownTooltip = hovered && !(selected?.type === hovered.type && selected.key === hovered.key) ? hovered : null;

  // Vehicle popups and tooltips are drawn by VehicleMarker so they glide with the vehicle
  const vehicleOverlays = [];
  [[selected, popupProps, false], [shownTooltip, tooltipProps, true]].forEach(([overlay, propsOf, isTooltip]) => {
    if (overlay?.type === 'vehicle' && vehiclesByKey.has(overlay.key)) {
      const { key, ...props } = propsOf(overlay);
      const content = renderContent('vehicle', overlay.key, isTooltip);
      vehicleOverlays.push({ key: overlay.key, render: ([lng, lat]) => <Popup key={key} {...props} longitude={lng} latitude={lat}>{content}</Popup> });
    }
  });

  const layerOptions = [
    ...(vehicleMarkers.length > 0 ? ['vehicles', 'vehiclesNoRoute'] : []),
    ...(shapes.length > 0 ? ['routes'] : []),
    ...(stops.length > 0 ? ['stops'] : []),
    ...(installedStations.length > 0 ? ['bcycle'] : []),
    ...(retailLocations.length > 0 ? ['retail'] : []),
    'cityBorder',
  ].map((key) => ({ key, label: LAYER_LABELS[key] }));

  const initialViewState = bounds
    ? { bounds, fitBoundsOptions: { padding: boundsPadding } }
    : { latitude: Number(center[0]), longitude: Number(center[1]), zoom };

  const renderPopup = (overlay) => {
    const { key, ...props } = popupProps(overlay);
    return <React.Fragment key={key}>{renderOverlay(overlay, props, false)}</React.Fragment>;
  };
  const renderTooltip = (overlay) => {
    const { key, ...props } = tooltipProps(overlay);
    return <React.Fragment key={key}>{renderOverlay(overlay, props, true)}</React.Fragment>;
  };

  return (
    <div className="transit-map">
      <MapGL
        ref={mapRef}
        mapLib={maplibregl}
        initialViewState={initialViewState}
        mapStyle={STYLE_URLS[colorScheme]}
        transformRequest={transformRequest}
        minZoom={minZoom}
        maxZoom={19}
        maxBounds={MAP_MAX_BOUNDS}
        maxPitch={0}
        dragRotate={false}
        pitchWithRotate={false}
        touchPitch={false}
        doubleClickZoom={false}
        attributionControl={ATTRIBUTION}
        interactiveLayerIds={INTERACTIVE_LAYER_IDS}
        cursor={cursor}
        onLoad={onLoad}
        onClick={onClick}
        onMouseMove={onMouseMove}
        onMouseOut={onMouseOut}
      >
        {isMapLoaded && (
          <>
            <Source id="city-border" type="geojson" data={countyBorders}>
              <Layer id="city-border" type="line" layout={{ visibility: visibility(visible.cityBorder) }} paint={{ 'line-color': 'gray', 'line-opacity': 0.5, 'line-width': 3, 'line-dasharray': [4 / 3, 4 / 3] }} />
            </Source>
            <Source id="routes" type="geojson" data={shapeData}>
              <Layer id="routes-casing" type="line" layout={{ visibility: visibility(visible.routes), 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': '#ffffff', 'line-width': shapeWeight + 4 }} />
              <Layer id="routes" type="line" layout={{ visibility: visibility(visible.routes), 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': ['get', 'color'], 'line-width': shapeWeight }} />
            </Source>
            <Source id="stop-circles" type="geojson" data={stopCircleData}>
              <Layer id="stop-circles-fill" type="fill" layout={{ visibility: visibility(visible.stops) }} paint={CIRCLE_FILL_PAINT} />
              <Layer id="stop-circles-line" type="line" layout={{ visibility: visibility(visible.stops) }} paint={CIRCLE_LINE_PAINT} />
            </Source>
            <Source id="location-circles" type="geojson" data={locationCircleData}>
              <Layer id="location-circles-fill" type="fill" filter={['==', ['get', 'fill'], true]} paint={CIRCLE_FILL_PAINT} />
              <Layer id="location-circles-line" type="line" filter={['!=', ['get', 'dashed'], true]} paint={CIRCLE_LINE_PAINT} />
              <Layer id="location-circles-dashed" type="line" filter={['==', ['get', 'dashed'], true]} paint={{ ...CIRCLE_LINE_PAINT, 'line-dasharray': [20 / 3, 20 / 3] }} />
            </Source>
            <Source id="stops" type="geojson" data={stopData}>
              <Layer id="stops" type="symbol" layout={{ ...STOP_LAYOUT, visibility: visibility(visible.stops) }} paint={STOP_PAINT} />
            </Source>
            <Source id="nearby-stops" type="geojson" data={nearbyStopData}>
              <Layer id="nearby-stops" type="symbol" layout={STOP_LAYOUT} paint={STOP_PAINT} />
            </Source>
            <Source id="retail" type="geojson" data={retailData}>
              <Layer id="retail" type="symbol" layout={{ ...STOP_LAYOUT, visibility: visibility(visible.retail) }} />
            </Source>
            <Source id="bcycle" type="geojson" data={bCycleData}>
              <Layer id="bcycle" type="symbol" layout={{ ...ICON_LAYOUT, 'icon-image': 'bcycle', visibility: visibility(visible.bcycle) }} paint={STOP_PAINT} />
            </Source>
            <VehicleMarker features={vehicleFeatures} filter={vehicleFilter} isDark={isDark} overlays={vehicleOverlays} />
            <Source id="user-location" type="geojson" data={userLocationData}>
              <Layer id="user-location" type="symbol" layout={{ ...ICON_LAYOUT, 'icon-image': isDark ? 'user-location-dark' : 'user-location' }} />
            </Source>
          </>
        )}
        {selected && selected.type !== 'vehicle' && renderPopup(selected)}
        {shownTooltip && shownTooltip.type !== 'vehicle' && renderTooltip(shownTooltip)}
      </MapGL>
      <MapLayersControl options={layerOptions} visible={visible} onChange={setVisible} />
      {mapControls.topRight}
      {(typeof mapControls.bottomLeft !== 'undefined')
        ? mapControls.bottomLeft
        : (
          <div className="d-flex gap-2 map-bottom-left-container">
            <LocateButton buttonAction={locate}></LocateButton>
          </div>
        )
      }
    </div>
  );
}

TransitMap.propTypes = {
  routes: PropTypes.array,
  agencies: PropTypes.array,
  vehicleMarkers: PropTypes.array,
  routeShapes: PropTypes.array,
  routeStops: PropTypes.array,
  alerts: PropTypes.array,
  tripUpdates: PropTypes.array,
  map: PropTypes.any.isRequired,
  bCycleStations: PropTypes.array,
  retailLocations: PropTypes.array,
  mapControls: PropTypes.object,
  center: PropTypes.array,
  zoom: PropTypes.number,
  minZoom: PropTypes.number,
  bounds: PropTypes.array,
  boundsPadding: PropTypes.number,
  shapeWeight: PropTypes.number,
};

export default TransitMap;
