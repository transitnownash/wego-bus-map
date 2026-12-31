import { useEffect, useState } from 'react';
import usePolling from './usePolling';
import { getJSON } from '../util';

const GTFS_BASE_URL = import.meta.env.VITE_GTFS_BASE_URL;
const REFRESH_PERFORMANCE_TTL = 30 * 1000;

// Supplementary data: failures leave it null rather than surfacing an error.
export default function usePerformance() {
  const [performance, setPerformance] = useState(null);

  const fetchPerformance = () => getJSON(`${GTFS_BASE_URL}/realtime/performance.json`)
    .then((data) => setPerformance(data?.summary ? data : null))
    .catch(() => setPerformance(null));

  useEffect(() => {
    fetchPerformance();
  }, []);

  usePolling(fetchPerformance, REFRESH_PERFORMANCE_TTL);

  return performance;
}

export function findRoutePerformance(performance, routeGid) {
  return performance?.routes.find((r) => r.route_gid === routeGid) || null;
}

export function findTripPerformance(performance, tripGid) {
  return performance?.routes.flatMap((r) => r.trips).find((t) => t.trip_gid === tripGid) || null;
}
