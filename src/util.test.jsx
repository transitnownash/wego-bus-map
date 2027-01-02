import React from 'react';
import { afterEach, beforeAll, afterAll, expect, test, vi } from 'vitest';
import {
  renderBearing, formatDistanceTraveled, renderSpeed, renderUnixTimestamp, getJSON, formatShapePoints, boundsOf, isStopTimeUpdateLaterThanNow, formatStopTimeUpdate, isTimeRangeIncludesNow, isTimeLaterThanNow, getTripScheduleStatus, getStopScheduleStatus, getIsRealtimeDataAvailable, parseGtfsTime, projectStopTimeUpdates, getShapeDistanceTraveled, resetRealtimeStatusForTests, REALTIME_DATA_STATUS_CHANGE_EVENT, isLikelyBot, formatSignedDelay, isSystemWideAlert, getAlertRouteTypes, alertAppliesToRoute,
} from './util';
import agenciesFixture from './fixtures/agencies.json';

const originalDate = Date.now;

beforeAll(() => {
  Date.now = () => Date.parse('Sun May 28 2023 12:00:00 GMT-0500 (Central Daylight Time)');
});

afterAll(() => {
  Date.now = originalDate;
});

afterEach(() => {
  vi.restoreAllMocks();
  resetRealtimeStatusForTests();
});

test('test getJSON', () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify(agenciesFixture), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
      },
    }),
  );

  return getJSON('https://gtfs.transitnownash.org/agencies.json')
    .then((a) => {
      expect(a.data.length).toEqual(1);
      expect(a.data[0].agency_name).toEqual('WeGo Public Transit');
      expect(globalThis.fetch).toHaveBeenCalledWith(
        'https://gtfs.transitnownash.org/agencies.json',
        expect.objectContaining({
          headers: expect.objectContaining({
            Accept: 'application/json',
          }),
        }),
      );
    });
});

test('test getJSON with params', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify({ data: [] }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
      },
    }),
  );

  await getJSON('https://gtfs.transitnownash.org/routes.json', {
    params: {
      date: '2026-04-28',
      per_page: 200,
    },
  });

  expect(globalThis.fetch).toHaveBeenCalledWith(
    'https://gtfs.transitnownash.org/routes.json?date=2026-04-28&per_page=200',
    expect.any(Object),
  );
});

test('getJSON returns empty array for realtime 503 responses', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response('', {
      status: 503,
      statusText: 'Service Unavailable',
    }),
  );

  const data = await getJSON('https://gtfs.transitnownash.org/realtime/vehicle_positions.json');
  expect(data).toEqual([]);
  expect(getIsRealtimeDataAvailable()).toEqual(false);
});

test('getJSON marks realtime as available again after successful response', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
    new Response('', {
      status: 503,
      statusText: 'Service Unavailable',
    }),
  ).mockResolvedValueOnce(
    new Response(JSON.stringify([]), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
      },
    }),
  );

  await getJSON('https://gtfs.transitnownash.org/realtime/trip_updates.json');
  expect(getIsRealtimeDataAvailable()).toEqual(false);

  await getJSON('https://gtfs.transitnownash.org/realtime/trip_updates.json');
  expect(getIsRealtimeDataAvailable()).toEqual(true);
});

test('getJSON throws for non-realtime 503 responses', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response('', {
      status: 503,
      statusText: 'Service Unavailable',
    }),
  );

  await expect(getJSON('https://gtfs.transitnownash.org/routes.json')).rejects.toMatchObject({
    name: 'HttpError',
    code: 'HTTP_503',
  });
});

test('getJSON emits realtime status change events on outage and recovery', async () => {
  const handler = vi.fn();
  window.addEventListener(REALTIME_DATA_STATUS_CHANGE_EVENT, handler);

  vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
    new Response('', {
      status: 503,
      statusText: 'Service Unavailable',
    }),
  ).mockResolvedValueOnce(
    new Response(JSON.stringify([]), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
      },
    }),
  );

  await getJSON('https://gtfs.transitnownash.org/realtime/alerts.json');
  await getJSON('https://gtfs.transitnownash.org/realtime/alerts.json');

  expect(handler).toHaveBeenCalledTimes(2);
  expect(handler.mock.calls[0][0].detail.isRealtimeAvailable).toEqual(false);
  expect(handler.mock.calls[1][0].detail.isRealtimeAvailable).toEqual(true);

  window.removeEventListener(REALTIME_DATA_STATUS_CHANGE_EVENT, handler);
});

test('getJSON does not emit realtime status change event for non-realtime endpoint failure', async () => {
  const handler = vi.fn();
  window.addEventListener(REALTIME_DATA_STATUS_CHANGE_EVENT, handler);

  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response('', {
      status: 503,
      statusText: 'Service Unavailable',
    }),
  );

  await expect(getJSON('https://gtfs.transitnownash.org/routes.json')).rejects.toMatchObject({
    name: 'HttpError',
    code: 'HTTP_503',
  });

  expect(handler).not.toHaveBeenCalled();
  window.removeEventListener(REALTIME_DATA_STATUS_CHANGE_EVENT, handler);
});

test('test renderUnixTimestamp', () => {
  expect(renderUnixTimestamp(1658680814)).toEqual(<span title={1658680814}>7/24/22, 11:40 AM</span>);
  expect(renderUnixTimestamp(1658680814, { hour: '2-digit', minute: '2-digit' })).toEqual(<span title={1658680814}>11:40 AM</span>);
});

test('test renderBearing', () => {
  expect(renderBearing(125)).toEqual(<span title={125}>SE</span>);
  expect(renderBearing(20)).toEqual(<span title={20}>NNE</span>);
  expect(renderBearing(undefined)).toEqual(<>N/A</>);
});

test('test renderSpeed', () => {
  expect(renderSpeed(10)).toEqual(<span title={10}>22 mph</span>);
  expect(renderSpeed(undefined)).toEqual(<>N/A</>);
});

test('formatShapePoints', () => {
  const points = [
    { lat: 10, lon: 11 },
    { lat: 12, lon: 13 },
  ];
  expect(formatShapePoints(points)).toEqual([
    [11, 10],
    [13, 12],
  ]);
});

test('boundsOf', () => {
  expect(boundsOf([])).toBeUndefined();
  expect(boundsOf([[-86.8, 36.2], [-86.7, 36.1], [-86.9, 36.0]])).toEqual([[-86.9, 36.0], [-86.7, 36.2]]);
});

test('isStopTimeUpdateLaterThanNow', () => {
  const stopTime = {
    departure_time: '11:55:00',
  };
  const stopUpdate = {
    departure: {
      time: 1685293700,
    },
  };
  expect(isStopTimeUpdateLaterThanNow(stopTime, stopUpdate)).toEqual(true);
  expect(isStopTimeUpdateLaterThanNow(stopTime, {})).toEqual(false);
});

test('isTimeLaterThanNow', () => {
  expect(isTimeLaterThanNow(' 9:05:00')).toEqual(false);
  expect(isTimeLaterThanNow('12:05:00')).toEqual(true);
});

test('isTimeRangeIncludesNow', () => {
  expect(isTimeRangeIncludesNow('11:05:00', '12:30:00')).toEqual(true);
  expect(isTimeRangeIncludesNow('12:05:00', '12:30:00')).toEqual(false);
});

function withNow(date, fn) {
  const previous = Date.now;
  Date.now = () => date.getTime();
  try {
    fn();
  } finally {
    Date.now = previous;
  }
}

test('parseGtfsTime resolves times past 24:00', () => {
  const now = new Date(2023, 4, 28, 23, 45);
  expect(parseGtfsTime('24:15:00', now)).toEqual(new Date(2023, 4, 29, 0, 15));
  expect(parseGtfsTime(undefined, now)).toBeNull();
});

test('after midnight, late-night times resolve to the previous service day', () => {
  withNow(new Date(2023, 4, 29, 0, 20), () => {
    expect(isTimeLaterThanNow('23:30:00')).toEqual(false);
    expect(isTimeLaterThanNow('24:15:00')).toEqual(false);
    expect(isTimeLaterThanNow('24:45:00')).toEqual(true);
    expect(isTimeLaterThanNow('05:00:00')).toEqual(true);
    expect(isTimeRangeIncludesNow('23:30:00', '24:45:00')).toEqual(true);
    expect(isTimeRangeIncludesNow('23:00:00', '24:15:00')).toEqual(false);
  });
});

test('before midnight, trips ending after 24:00 are still upcoming', () => {
  withNow(new Date(2023, 4, 28, 23, 45), () => {
    expect(isTimeLaterThanNow('24:15:00')).toEqual(true);
    expect(isTimeRangeIncludesNow('23:30:00', '24:15:00')).toEqual(true);
  });
});

test('projectStopTimeUpdates carries delay to stops past the last update', () => {
  const stopTimes = [
    { stop_sequence: 1, stop_gid: 'A', departure_time: '10:00:00' },
    { stop_sequence: 2, stop_gid: 'B', departure_time: '10:05:00' },
    { stop_sequence: 3, stop_gid: 'C', departure_time: '10:10:00' },
    { stop_sequence: 4, stop_gid: 'D', arrival_time: '10:20:00' },
  ];
  const updates = [
    { stop_sequence: 1, departure: { time: 1000 } },
    { stop_sequence: 2, arrival: { time: 1300 } },
  ];
  expect(projectStopTimeUpdates(stopTimes, updates)).toEqual([
    ...updates,
    { stop_sequence: 3, stop_id: 'C', departure: { time: 1600 }, projected: true },
    { stop_sequence: 4, stop_id: 'D', departure: { time: 2200 }, projected: true },
  ]);
});

test('projectStopTimeUpdates uses the last timed update and skips past untimed ones', () => {
  const stopTimes = [
    { stop_sequence: 1, stop_gid: 'A', departure_time: '10:00:00' },
    { stop_sequence: 2, stop_gid: 'B', departure_time: '10:05:00' },
    { stop_sequence: 3, stop_gid: 'C', departure_time: '10:10:00' },
  ];
  const updates = [
    { stop_sequence: 1, departure: { time: 1000 } },
    { stop_sequence: 2, schedule_relationship: 'Skipped' },
  ];
  expect(projectStopTimeUpdates(stopTimes, updates)).toEqual([
    ...updates,
    { stop_sequence: 3, stop_id: 'C', departure: { time: 1600 }, projected: true },
  ]);
});

test('projectStopTimeUpdates leaves complete or empty updates alone', () => {
  const stopTimes = [{ stop_sequence: 1, stop_gid: 'A', departure_time: '10:00:00' }];
  const updates = [{ stop_sequence: 1, departure: { time: 1000 } }];
  expect(projectStopTimeUpdates(stopTimes, updates)).toBe(updates);
  expect(projectStopTimeUpdates(stopTimes, [])).toEqual([]);
});

test('getShapeDistanceTraveled finds the nearest point on the shape', () => {
  const points = [
    { lat: '36.0000', lon: '-86.0000', dist_traveled: '0.0' },
    { lat: '36.0005', lon: '-86.0000', dist_traveled: '0.05' },
    { lat: '36.0010', lon: '-86.0000', dist_traveled: '0.1' },
  ];
  expect(getShapeDistanceTraveled(points, 36.00051, -86.0, 0.1)).toEqual(0.05);
  expect(getShapeDistanceTraveled(points, 36.1, -86.0, 0.1)).toBeNull();
  expect(getShapeDistanceTraveled(undefined, 36.0, -86.0, 0)).toBeNull();
});

test('getShapeDistanceTraveled picks the pass nearest the expected distance on switchbacks', () => {
  const points = [
    { lat: '36.0000', lon: '-86.0000', dist_traveled: '0.0' },
    { lat: '36.0100', lon: '-86.0000', dist_traveled: '1.1' },
    { lat: '36.0000', lon: '-86.0001', dist_traveled: '2.2' },
  ];
  expect(getShapeDistanceTraveled(points, 36.0, -86.00005, 0.3)).toEqual(0.0);
  expect(getShapeDistanceTraveled(points, 36.0, -86.00005, 2.0)).toEqual(2.2);
});

test('test formatDistanceTraveled', () => {
  expect(formatDistanceTraveled(21.9)).toEqual('13.61 mi');
  expect(formatDistanceTraveled(undefined)).toEqual('Start');
});

test('test formatStopTimeUpdate', () => {
  const stopTimeUpdate = {
    departure: {
      time: 1685293700,
    },
  };
  expect(formatStopTimeUpdate(stopTimeUpdate)).toEqual('12:08 PM');
});

test('getTripScheduleStatus with trip-level canceled', () => {
  const tripUpdate = {
    trip_update: {
      trip: { schedule_relationship: 'Canceled' },
      stop_time_update: [{ stop_sequence: 1, schedule_relationship: 'Scheduled' }],
    },
  };
  expect(getTripScheduleStatus(tripUpdate, 1)).toEqual('canceled');
});

test('getTripScheduleStatus with trip-level unscheduled', () => {
  const tripUpdate = {
    trip_update: {
      trip: { schedule_relationship: 'Unscheduled' },
      stop_time_update: [{ stop_sequence: 1, schedule_relationship: 'Scheduled' }],
    },
  };
  expect(getTripScheduleStatus(tripUpdate, 1)).toEqual('unscheduled');
});

test('getTripScheduleStatus with all stops skipped', () => {
  const tripUpdate = {
    trip_update: {
      trip: { schedule_relationship: 'Scheduled' },
      stop_time_update: [
        { stop_sequence: 1, schedule_relationship: 'Skipped' },
        { stop_sequence: 2, schedule_relationship: 'Skipped' },
      ],
    },
  };
  expect(getTripScheduleStatus(tripUpdate, 2)).toEqual('skipped');
});

test('getTripScheduleStatus with all stops no-data', () => {
  const tripUpdate = {
    trip_update: {
      trip: { schedule_relationship: 'Scheduled' },
      stop_time_update: [
        { stop_sequence: 1, schedule_relationship: 'No Data' },
        { stop_sequence: 2, schedule_relationship: 'No Data' },
      ],
    },
  };
  expect(getTripScheduleStatus(tripUpdate, 2)).toEqual('no-data');
});

test('getTripScheduleStatus with mixed stop statuses returns null', () => {
  const tripUpdate = {
    trip_update: {
      trip: { schedule_relationship: 'Scheduled' },
      stop_time_update: [
        { stop_sequence: 1, schedule_relationship: 'Skipped' },
        { stop_sequence: 2, schedule_relationship: 'Scheduled' },
      ],
    },
  };
  expect(getTripScheduleStatus(tripUpdate, 2)).toEqual(null);
});

test('getStopScheduleStatus with skipped', () => {
  const stopTimeUpdate = { schedule_relationship: 'Skipped' };
  expect(getStopScheduleStatus(stopTimeUpdate)).toEqual('skipped');
});

test('getStopScheduleStatus with canceled', () => {
  const stopTimeUpdate = { schedule_relationship: 'Canceled' };
  expect(getStopScheduleStatus(stopTimeUpdate)).toEqual('canceled');
});

test('getStopScheduleStatus with unscheduled', () => {
  const stopTimeUpdate = { schedule_relationship: 'Unscheduled' };
  expect(getStopScheduleStatus(stopTimeUpdate)).toEqual('unscheduled');
});

test('getStopScheduleStatus with no-data', () => {
  const stopTimeUpdate = { schedule_relationship: 'No Data' };
  expect(getStopScheduleStatus(stopTimeUpdate)).toEqual('no-data');
});

test('getStopScheduleStatus with no status returns null', () => {
  const stopTimeUpdate = { schedule_relationship: 'Scheduled' };
  expect(getStopScheduleStatus(stopTimeUpdate)).toEqual(null);
});

test('isLikelyBot', () => {
  expect(isLikelyBot({ userAgent: 'Mozilla/5.0 (compatible; ExaSearchBot/1.0; +https://crawler.exa.ai/)' })).toBe(true);
  expect(isLikelyBot({ userAgent: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ShapBot/0.1.0' })).toBe(true);
  expect(isLikelyBot({ userAgent: 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.8127.107 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' })).toBe(true);
  expect(isLikelyBot({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', webdriver: true })).toBe(true);
  expect(isLikelyBot({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1' })).toBe(false);
});

test('formatSignedDelay', () => {
  expect(formatSignedDelay(20)).toBe('0 min');
  expect(formatSignedDelay(240)).toBe('+4 min');
  expect(formatSignedDelay(-60)).toBe('\u22121 min');
  expect(formatSignedDelay(7065)).toBe('+1 hr 58 min');
  expect(formatSignedDelay(-7200)).toBe('\u22122 hr');
});

test('isSystemWideAlert', () => {
  expect(isSystemWideAlert({ informed_entity: [{ agency_id: '1' }] })).toBe(true);
  expect(isSystemWideAlert({ informed_entity: [{ agency_id: '1', route_id: '4' }] })).toBe(false);
  expect(isSystemWideAlert({ informed_entity: [{ route_id: '4' }] })).toBe(false);
  expect(isSystemWideAlert({ informed_entity: [{ agency_id: '1', route_type: 3 }] })).toBe(false);
  expect(isSystemWideAlert({})).toBe(false);
});

test('getAlertRouteTypes', () => {
  expect(getAlertRouteTypes({ informed_entity: [{ route_type: 3 }, { agency_id: '1', route_type: 2 }] })).toEqual(['3', '2']);
  expect(getAlertRouteTypes({ informed_entity: [{ route_type: 3, route_id: '4' }] })).toEqual([]);
});

test('alertAppliesToRoute', () => {
  const bus = { route_gid: '4', route_short_name: '4', route_type: '3' };
  const train = { route_gid: '90', route_short_name: '90', route_type: '2' };
  expect(alertAppliesToRoute({ informed_entity: [{ agency_id: '1' }] }, bus)).toBe(true);
  expect(alertAppliesToRoute({ informed_entity: [{ route_type: 3 }] }, bus)).toBe(true);
  expect(alertAppliesToRoute({ informed_entity: [{ route_type: 3 }] }, train)).toBe(false);
  expect(alertAppliesToRoute({ informed_entity: [{ route_id: '4' }] }, bus)).toBe(true);
  expect(alertAppliesToRoute({ informed_entity: [{ route_id: '4' }] }, train)).toBe(false);
});
