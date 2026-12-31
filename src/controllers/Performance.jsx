import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import TitleBar from '../components/TitleBar';
import Footer from '../components/Footer';
import LoadingScreen from '../components/LoadingScreen';
import DataFetchError from '../components/DataFetchError';
import DelayHistogram from '../components/DelayHistogram';
import RoutePerformanceRow, { RoutePerformanceHeader } from '../components/RoutePerformanceRow';
import PerformanceLegend from '../components/PerformanceLegend';
import HelpTip from '../components/HelpTip';
import usePolling from '../hooks/usePolling';
import { getJSON, formatSignedDelay, renderUnixTimestamp } from '../util';

const GTFS_BASE_URL = import.meta.env.VITE_GTFS_BASE_URL;
const REFRESH_PERFORMANCE_TTL = 30 * 1000;
const STALE_AFTER_SECONDS = 120;

const formatPct = (value) => `${Math.round(value * 100)}%`;

function sortRoutes(a, b) {
  if (a.median_delay_seconds === null) return 1;
  if (b.median_delay_seconds === null) return -1;
  return b.median_delay_seconds - a.median_delay_seconds;
}

function NextUpdateCountdown({ at }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const intervalId = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(intervalId);
  }, []);

  const seconds = Math.ceil((at - now) / 1000);
  return (<span>{seconds > 0 ? `Next update in ${seconds}s` : 'Updating\u2026'}</span>);
}

NextUpdateCountdown.propTypes = {
  at: PropTypes.number.isRequired,
};

function Performance() {
  const [performance, setPerformance] = useState(null);
  const [routes, setRoutes] = useState([]);
  const [isPerformanceLoaded, setPerformanceLoaded] = useState(false);
  const [isRoutesLoaded, setRoutesLoaded] = useState(false);
  const [dataFetchError, setDataFetchError] = useState(false);
  const [nextUpdateAt, setNextUpdateAt] = useState(null);

  const isUIReady = isPerformanceLoaded && isRoutesLoaded;
  const fetchPerformance = () => getJSON(`${GTFS_BASE_URL}/realtime/performance.json`).then(setPerformance);

  useEffect(() => {
    fetchPerformance()
      .then(() => setPerformanceLoaded(true))
      .catch(setDataFetchError);

    getJSON(`${GTFS_BASE_URL}/routes.json`)
      .then((r) => setRoutes(r.data))
      .then(() => setRoutesLoaded(true))
      .catch(setDataFetchError);
  }, []);

  useEffect(() => {
    if (isUIReady) {
      setNextUpdateAt(Date.now() + REFRESH_PERFORMANCE_TTL);
    }
  }, [isUIReady]);

  usePolling(() => {
    setNextUpdateAt(Date.now() + REFRESH_PERFORMANCE_TTL);
    return fetchPerformance();
  }, REFRESH_PERFORMANCE_TTL, isUIReady);

  if (dataFetchError) {
    return (<DataFetchError error={dataFetchError} />);
  }

  if (!isUIReady) {
    return (<LoadingScreen />);
  }

  const isAvailable = performance && !Array.isArray(performance) && performance.summary;
  const summary = performance?.summary;
  const routeTrips = isAvailable ? performance.routes : [];
  const inServiceDelays = routeTrips.flatMap((r) => r.trips)
    .filter((t) => ['early', 'on_time', 'late'].includes(t.status))
    .map((t) => t.delay_seconds);
  const isStale = isAvailable && (Date.now() / 1000 - performance.generated_at) > STALE_AFTER_SECONDS;
  const routesByGid = Object.fromEntries(routes.map((r) => [r.route_gid, r]));

  return (
    <div>
      <TitleBar></TitleBar>
      <div className="container performance">
        <h1 className="h3 mb-1">System Performance</h1>
        <p className="text-body-secondary small mb-3">A snapshot of how transit is running against the schedule right now.</p>

        {!isAvailable && (
          <div className="alert alert-warning">
            Real-time performance data is unavailable right now. {nextUpdateAt && <NextUpdateCountdown at={nextUpdateAt} />}
          </div>
        )}

        {isAvailable && (
          <>
            <section className="card mb-4">
              <div className="card-body">
                <div className="d-flex flex-wrap align-items-end justify-content-between gap-2">
                  <div className="d-flex align-items-baseline gap-2">
                    <span className="performance-headline">{formatPct(summary.on_time_pct)}</span>
                    <span className="h5 mb-0">on time</span>
                  </div>
                  <div className="small text-body-secondary text-sm-end">
                    <div>
                      Updated {renderUnixTimestamp(performance.generated_at, { hour: 'numeric', minute: '2-digit', second: '2-digit' })}
                      {isStale && <span className="badge bg-warning text-dark ms-2">Stale</span>}
                    </div>
                    {nextUpdateAt && <NextUpdateCountdown at={nextUpdateAt} />}
                  </div>
                </div>
                <div className="performance-share-bar my-3" role="img" aria-label={`${formatPct(summary.early_pct)} early, ${formatPct(summary.on_time_pct)} on time, ${formatPct(summary.late_pct)} late`}>
                  {[['early', summary.early_pct], ['on_time', summary.on_time_pct], ['late', summary.late_pct]].filter(([, pct]) => pct > 0).map(([status, pct]) => (
                    <span key={status} className={`perf-${status}`} style={{ flexGrow: pct }}></span>
                  ))}
                </div>
                <PerformanceLegend values={{ early: formatPct(summary.early_pct), on_time: formatPct(summary.on_time_pct), late: formatPct(summary.late_pct) }} />
                <div className="performance-stats mt-3">
                  <div className="row row-cols-2 row-cols-md-4 g-3">
                    <div className="col">
                      <div className="performance-stat-label">In service</div>
                      <div className="performance-stat-value">{inServiceDelays.length}</div>
                    </div>
                    <div className="col">
                      <div className="performance-stat-label"><HelpTip tip="Half of trips in service are running later than this, half earlier.">Median delay</HelpTip></div>
                      <div className="performance-stat-value">{summary.median_trip_delay_seconds === null ? 'N/A' : formatSignedDelay(summary.median_trip_delay_seconds)}</div>
                    </div>
                    <div className="col">
                      <div className="performance-stat-label"><HelpTip tip="Waiting at their first stop before their scheduled start. Not counted in the percentages.">Not yet departed</HelpTip></div>
                      <div className="performance-stat-value">{summary.trips_not_departed}</div>
                    </div>
                    <div className="col">
                      <div className="performance-stat-label">Canceled</div>
                      <div className="performance-stat-value">{summary.trips_canceled}</div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section className="mb-4">
              <div className="d-flex flex-wrap justify-content-between align-items-baseline mb-2">
                <h2 className="h5 mb-0">Delay distribution</h2>
                <span className="small text-body-secondary">Minutes from schedule. Shaded band is on time.</span>
              </div>
              <DelayHistogram delays={inServiceDelays} />
            </section>

            <section className="mb-4">
              <div className="d-flex flex-wrap justify-content-between align-items-baseline mb-2">
                <h2 className="h5 mb-0">Routes</h2>
                <span className="small text-body-secondary">Worst median delay first. Tap a route for its trips.</span>
              </div>
              <RoutePerformanceHeader />
              {[...routeTrips].sort(sortRoutes).map((r) => (
                <RoutePerformanceRow key={r.route_gid} route={routesByGid[r.route_gid]} performance={r} />
              ))}
            </section>
          </>
        )}

        <p className="small text-body-secondary mt-4 mb-0">
          Unofficial. Calculated from WeGo&apos;s real-time predictions, not confirmed arrivals.
        </p>
      </div>
      <Footer></Footer>
    </div>
  );
}

export default Performance;
