import React from 'react';

export const REALTIME_DATA_STATUS_CHANGE_EVENT = 'realtime-data-status-change';
const realtimeEndpointStatus = new Map();

function buildRequestUrl(url, params) {
  if (!params) {
    return url;
  }

  const requestUrl = new URL(url, window.location.origin);
  Object.entries(params).forEach(([key, value]) => {
    if (typeof value !== 'undefined' && value !== null) {
      requestUrl.searchParams.set(key, value);
    }
  });

  return requestUrl.toString();
}

function isRealtimeUrl(url) {
  try {
    const parsedUrl = new URL(url, window.location.origin);
    return parsedUrl.pathname.includes('/realtime/');
  } catch (_error) {
    return String(url).includes('/realtime/');
  }
}

function toRealtimePath(url) {
  try {
    const parsedUrl = new URL(url, window.location.origin);
    return parsedUrl.pathname;
  } catch (_error) {
    return String(url);
  }
}

function emitRealtimeStatusChange() {
  if (typeof window === 'undefined') {
    return;
  }
  window.dispatchEvent(new CustomEvent(REALTIME_DATA_STATUS_CHANGE_EVENT, {
    detail: {
      isRealtimeAvailable: getIsRealtimeDataAvailable(),
    },
  }));
}

function setRealtimeEndpointStatus(url, isAvailable) {
  if (!isRealtimeUrl(url)) {
    return;
  }

  const endpoint = toRealtimePath(url);
  const previousStatus = realtimeEndpointStatus.get(endpoint);
  if (previousStatus === isAvailable) {
    return;
  }

  realtimeEndpointStatus.set(endpoint, isAvailable);
  emitRealtimeStatusChange();
}

export function getIsRealtimeDataAvailable() {
  for (const isAvailable of realtimeEndpointStatus.values()) {
    if (!isAvailable) {
      return false;
    }
  }
  return true;
}

export function resetRealtimeStatusForTests() {
  realtimeEndpointStatus.clear();
}

// Wrapper for fetch
export async function getJSON(url, options = {}) {
  const {
    timeout = 60000 * 2,
    params,
    headers,
    ...fetchOptions
  } = options;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(buildRequestUrl(url, params), {
      ...fetchOptions,
      headers: {
        Accept: 'application/json',
        ...headers,
      },
      signal: controller.signal,
    });

    // Realtime provider outages can return 503; degrade gracefully with empty data.
    if (response.status === 503 && isRealtimeUrl(url)) {
      setRealtimeEndpointStatus(url, false);
      return [];
    }

    if (response.ok && isRealtimeUrl(url)) {
      setRealtimeEndpointStatus(url, true);
    }

    if (!response.ok) {
      const error = new Error(`${response.status} ${response.statusText}`);
      error.name = 'HttpError';
      error.code = `HTTP_${response.status}`;
      error.response = {
        status: response.status,
        statusText: response.statusText,
        url: response.url,
      };
      throw error;
    }

    return response.json();
  } catch (error) {
    if (error.name === 'AbortError' || error.name === 'HttpError') {
      throw error;
    }

    error.name = 'FetchError';
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

export function formatPct(value) {
  return `${Math.round(value * 100)}%`;
}

export function formatSignedDelay(seconds) {
  const minutes = Math.round(seconds / 60);
  if (minutes === 0) {
    return '0 min';
  }
  const sign = minutes > 0 ? '+' : '\u2212';
  const abs = Math.abs(minutes);
  const hours = Math.floor(abs / 60);
  const rest = abs % 60;
  if (hours === 0) {
    return `${sign}${rest} min`;
  }
  return rest === 0 ? `${sign}${hours} hr` : `${sign}${hours} hr ${rest} min`;
}

const ROUTE_TYPE_NAMES = {
  0: 'Streetcar', 1: 'Subway', 2: 'Train', 3: 'Bus', 4: 'Ferry', 5: 'Cable Tram', 6: 'Aerial Lift', 7: 'Funicular', 11: 'Trolleybus', 12: 'Monorail',
};

export function routeTypeName(routeType) {
  return ROUTE_TYPE_NAMES[routeType] || `Type ${routeType}`;
}

const isBroadEntity = (ie) => typeof ie.route_id === 'undefined'
  && typeof ie.stop_id === 'undefined'
  && typeof ie.trip === 'undefined';

// An alert whose informed entity targets the whole agency, not a route type, route, stop or trip
export function isSystemWideAlert(alert) {
  return Array.isArray(alert?.informed_entity) && alert.informed_entity.some((ie) => typeof ie.agency_id !== 'undefined'
    && typeof ie.route_type === 'undefined'
    && isBroadEntity(ie));
}

// Route types an alert targets as a whole (entity with route_type but no route, stop or trip)
export function getAlertRouteTypes(alert) {
  if (!Array.isArray(alert?.informed_entity)) {
    return [];
  }
  return alert.informed_entity
    .filter((ie) => typeof ie.route_type !== 'undefined' && isBroadEntity(ie))
    .map((ie) => String(ie.route_type));
}

export function alertAppliesToRoute(alert, route) {
  if (isSystemWideAlert(alert) || getAlertRouteTypes(alert).includes(String(route?.route_type))) {
    return true;
  }
  return Array.isArray(alert?.informed_entity) && alert.informed_entity
    .filter((ie) => typeof ie.route_id !== 'undefined')
    .some((ie) => String(ie.route_id) === String(route?.route_gid) || String(ie.route_id) === String(route?.route_short_name));
}

// Format a timestamp to human readable
export function renderUnixTimestamp(timestamp, format) {
  if (!timestamp || typeof timestamp === 'undefined') {
    return (<>N/A</>);
  }
  if (!format || typeof format === 'undefined') {
    format = {
      year: '2-digit', day: 'numeric', month: 'numeric', hour: 'numeric', minute: '2-digit',
    };
  }
  const displayTimestamp = new Date(timestamp * 1000).toLocaleString([], format);
  return (
    <span title={timestamp}>{displayTimestamp}</span>
  );
}

// Convert degrees to ordinal direction
export function renderBearing(bearing) {
  if (!bearing || typeof bearing === 'undefined') {
    return (<>N/A</>);
  }
  const val = Math.floor((bearing / 22.5) + 0.5);
  const arr = [
    'N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE',
    'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW',
    'NW', 'NNW',
  ];
  const bearingDisplay = arr[(val % 16)];
  return (
    <span title={bearing}>{bearingDisplay}</span>
  );
}

// Convert meters per second into miles per hour
export function renderSpeed(speed) {
  if (!speed || typeof speed === 'undefined') {
    return (<>N/A</>);
  }
  const displaySpeed = `${Math.round(speed * 2.2369)} mph`;
  return (
    <span title={speed}>{displaySpeed}</span>
  );
}

// Format shape points as GeoJSON [lon, lat] coordinates
export function formatShapePoints(points) {
  return (points.map((p, _i) => [Number(p.lon), Number(p.lat)]));
}

// [[west, south], [east, north]] around [lon, lat] coordinates
export function boundsOf(coordinates) {
  if (coordinates.length === 0) {
    return undefined;
  }
  const lons = coordinates.map((c) => c[0]);
  const lats = coordinates.map((c) => c[1]);
  return [[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]];
}

export function canHover() {
  return window.matchMedia ? window.matchMedia('(hover: hover)').matches : true;
}

// Before this hour, a GTFS time may belong to the previous service day (trips that run past midnight)
const SERVICE_DAY_ROLLOVER_HOUR = 4;

function gtfsTimeToSeconds(time) {
  const [hour, minute, second] = time.split(':').map(Number);
  return (hour * 3600) + (minute * 60) + (second || 0);
}

function parseServiceDayTime(time, dayOffset, now) {
  const [hour, minute, second] = time.split(':').map(Number);
  const date = new Date(now);
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hour, minute, second || 0, 0);
  return date;
}

function getServiceDayOffset(time, now) {
  if (now.getHours() >= SERVICE_DAY_ROLLOVER_HOUR) {
    return 0;
  }
  const today = parseServiceDayTime(time, 0, now);
  const yesterday = parseServiceDayTime(time, -1, now);
  return Math.abs(yesterday - now) < Math.abs(today - now) ? -1 : 0;
}

// Convert a GTFS HH:MM:SS time (may exceed 24h) into a Date on the service day nearest now
export function parseGtfsTime(time, now = new Date(Date.now())) {
  if (!time) {
    return null;
  }
  return parseServiceDayTime(time, getServiceDayOffset(time, now), now);
}

// Check if HH:MM:SS is after now
export function isTimeLaterThanNow(time) {
  const now = new Date(Date.now());
  return parseGtfsTime(time, now) > now;
}

export function isStopTimeUpdateLaterThanNow(stopTime, stopUpdate) {
  let time = 0;

  // Calculate with stopUpdate, if available
  if (JSON.stringify(stopUpdate) !== '{}') {
    if (typeof stopUpdate.departure !== 'undefined') {
      time = stopUpdate.departure.time;
    } else if (typeof stopUpdate.arrival !== 'undefined') {
      time = stopUpdate.arrival.time;
    }
    if (time * 1000 > Date.now()) {
      return true;
    }
    return false;
  }

  // Fall back to scheduled time
  // Guard against undefined stopTime or departure_time
  if (!stopTime || !stopTime.departure_time) {
    return false;
  }
  return isTimeLaterThanNow(stopTime.departure_time);
}

// Check if a start and end time in HH:MM contains now
export function isTimeRangeIncludesNow(start_time, end_time) {
  const now = new Date(Date.now());
  const dayOffset = getServiceDayOffset(start_time, now);
  const t1 = parseServiceDayTime(start_time, dayOffset, now);
  const t2 = parseServiceDayTime(end_time, dayOffset, now);
  return (t1 < now && now < t2);
}

export function isVehiclePositionStale(vehiclePositionData) {
  return (Date.now() / 1000) - vehiclePositionData.vehicle.timestamp > 120;
}

const EARTH_RADIUS_METERS = 6371000;

function distanceInMeters(lat1, lon1, lat2, lon2) {
  const toRadians = Math.PI / 180;
  const x = (lon2 - lon1) * toRadians * Math.cos(((lat1 + lat2) / 2) * toRadians);
  const y = (lat2 - lat1) * toRadians;
  return Math.sqrt((x * x) + (y * y)) * EARTH_RADIUS_METERS;
}

// Distance along a shape at the vehicle's position, or null if it's off the shape (e.g. detour).
// Each pass of the shape near the vehicle yields its nearest point; the pass closest to the
// expected distance wins, so switchbacks and loops resolve correctly.
export function getShapeDistanceTraveled(points, latitude, longitude, expectedDistance, toleranceMeters = 100) {
  if (!Array.isArray(points) || typeof latitude !== 'number' || typeof longitude !== 'number') {
    return null;
  }
  const passes = [];
  let current = null;
  points.forEach((point) => {
    const meters = distanceInMeters(latitude, longitude, parseFloat(point.lat), parseFloat(point.lon));
    if (meters > toleranceMeters) {
      current = null;
      return;
    }
    if (!current) {
      current = { meters, distance: parseFloat(point.dist_traveled) };
      passes.push(current);
    } else if (meters < current.meters) {
      current.meters = meters;
      current.distance = parseFloat(point.dist_traveled);
    }
  });
  if (passes.length === 0) {
    return null;
  }
  return passes.reduce((best, pass) => (
    Math.abs(pass.distance - expectedDistance) < Math.abs(best.distance - expectedDistance) ? pass : best
  )).distance;
}

// Convert kilometers to miles
export function formatDistanceTraveled(kilometers) {
  if (!kilometers) {
    return 'Start';
  }
  return `${(kilometers * 0.62137).toFixed(2)} mi`;
}

// Format stop time update time
export function formatStopTimeUpdate(stopTimeUpdate) {
  if (typeof stopTimeUpdate.departure !== 'undefined' && typeof stopTimeUpdate.departure.time === 'number') {
    return new Date(stopTimeUpdate.departure.time * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  if (typeof stopTimeUpdate.arrival !== 'undefined' && typeof stopTimeUpdate.arrival.time === 'number') {
    return new Date(stopTimeUpdate.arrival.time * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  return '--';
}

function getStopTimeUpdateTime(stopTimeUpdate) {
  if (typeof stopTimeUpdate.departure?.time === 'number') {
    return stopTimeUpdate.departure.time;
  }
  if (typeof stopTimeUpdate.arrival?.time === 'number') {
    return stopTimeUpdate.arrival.time;
  }
  return null;
}

// Carry the last reported delay forward to stops the trip update does not reach
export function projectStopTimeUpdates(stopTimes, stopTimeUpdates) {
  if (!Array.isArray(stopTimes) || !Array.isArray(stopTimeUpdates) || stopTimeUpdates.length === 0) {
    return stopTimeUpdates;
  }
  const lastSequence = Math.max(...stopTimeUpdates.map((u) => Number(u.stop_sequence)));
  const reference = stopTimeUpdates
    .filter((u) => getStopTimeUpdateTime(u) !== null)
    .reduce((latest, u) => (!latest || Number(u.stop_sequence) > Number(latest.stop_sequence) ? u : latest), null);
  if (!reference) {
    return stopTimeUpdates;
  }
  const referenceStopTime = stopTimes.find((st) => Number(st.stop_sequence) === Number(reference.stop_sequence));
  const referenceScheduled = referenceStopTime?.departure_time || referenceStopTime?.arrival_time;
  if (!referenceScheduled) {
    return stopTimeUpdates;
  }
  const referenceTime = getStopTimeUpdateTime(reference);
  const projected = stopTimes
    .filter((st) => Number(st.stop_sequence) > lastSequence && (st.departure_time || st.arrival_time))
    .map((st) => ({
      stop_sequence: st.stop_sequence,
      stop_id: st.stop_gid,
      departure: {
        time: referenceTime + gtfsTimeToSeconds(st.departure_time || st.arrival_time) - gtfsTimeToSeconds(referenceScheduled),
      },
      projected: true,
    }));
  return projected.length > 0 ? [...stopTimeUpdates, ...projected] : stopTimeUpdates;
}

export function getTripScheduleStatus(tripUpdate, stopTimesLength) {
  const tripScheduleRel = tripUpdate?.trip_update?.trip?.schedule_relationship;
  if (tripScheduleRel === 'Canceled' || tripScheduleRel === 'Cancelled' || tripScheduleRel === 'Deleted') {
    return 'canceled';
  }
  if (tripScheduleRel === 'Added' || tripScheduleRel === 'Unscheduled' || tripScheduleRel === 'Duplicated') {
    return 'unscheduled';
  }

  const stopUpdates = tripUpdate?.trip_update?.stop_time_update;
  if (!Array.isArray(stopUpdates) || stopUpdates.length === 0) {
    return null;
  }
  if (typeof stopTimesLength === 'number' && stopTimesLength > 0 && stopUpdates.length !== stopTimesLength) {
    return null;
  }

  const firstRel = stopUpdates[0]?.schedule_relationship;
  if (!firstRel) {
    return null;
  }
  const allSame = stopUpdates.every((item) => item.schedule_relationship === firstRel);
  if (!allSame) {
    return null;
  }

  if (firstRel === 'Skipped') {
    return 'skipped';
  }
  if (firstRel === 'No Data') {
    return 'no-data';
  }
  if (firstRel === 'Unscheduled' || firstRel === 'Added' || firstRel === 'Duplicated') {
    return 'unscheduled';
  }
  if (firstRel === 'Canceled' || firstRel === 'Cancelled' || firstRel === 'Deleted') {
    return 'canceled';
  }

  return null;
}

export function getStopScheduleStatus(stopTimeUpdate) {
  const stopScheduleRel = stopTimeUpdate?.schedule_relationship;
  if (stopScheduleRel === 'Canceled' || stopScheduleRel === 'Cancelled' || stopScheduleRel === 'Deleted') {
    return 'canceled';
  }
  if (stopScheduleRel === 'Unscheduled' || stopScheduleRel === 'Added' || stopScheduleRel === 'Duplicated') {
    return 'unscheduled';
  }
  if (stopScheduleRel === 'Skipped') {
    return 'skipped';
  }
  if (stopScheduleRel === 'No Data') {
    return 'no-data';
  }
  return null;
}

const BOT_USER_AGENT = /bot|crawl|spider|slurp|headless|lighthouse|facebookexternalhit/i;

export function isLikelyBot(nav = window.navigator) {
  return Boolean(nav.webdriver) || BOT_USER_AGENT.test(nav.userAgent || '');
}
