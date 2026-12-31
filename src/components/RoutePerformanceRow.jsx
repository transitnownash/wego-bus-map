import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { OverlayTrigger, Tooltip } from 'react-bootstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChevronDown, faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { formatSignedDelay, parseGtfsTime } from '../util';
import './RoutePerformanceRow.scss';

const STATUS_BADGES = {
  on_time: { label: 'On time', className: 'perf-on_time' },
  early: { label: 'Early', className: 'perf-early' },
  late: { label: 'Late', className: 'perf-late' },
  not_departed: { label: 'Not departed', className: 'text-bg-light border' },
  canceled: { label: 'Canceled', className: 'bg-danger text-white' },
  no_data: { label: 'No data', className: 'bg-secondary text-white' },
};

const IN_SERVICE = ['early', 'on_time', 'late'];

const formatTime = (time) => parseGtfsTime(time).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

// GTFS times are zero-padded HH:MM:SS (24:xx+ past midnight), so string order is time order.
const byStartTime = (a, b) => (a.start_time ?? '99').localeCompare(b.start_time ?? '99');

const SEGMENTS = [
  { status: 'early', label: 'early' },
  { status: 'on_time', label: 'on time' },
  { status: 'late', label: 'late' },
];

export function RoutePerformanceHeader() {
  return (
    <div className="route-performance-grid route-performance-header small text-body-secondary">
      <span className="route-performance-cell-name">Route</span>
      <span className="route-performance-cell-delay">Median delay</span>
      <span className="route-performance-cell-trips">In service</span>
      <span className="route-performance-cell-bar">Early / on time / late</span>
    </div>
  );
}

function RoutePerformanceRow({ route, performance }) {
  const [isOpen, setOpen] = useState(false);
  const counts = SEGMENTS.map((s) => ({ ...s, count: performance.trips.filter((t) => t.status === s.status).length }));
  const total = counts.reduce((sum, s) => sum + s.count, 0);
  const summaryLabel = counts.map((s) => `${s.count} ${s.label}`).join(' · ');
  const badgeStyle = route ? { backgroundColor: `#${route.route_color}`, color: `#${route.route_text_color}` } : {};

  return (
    <div className="route-performance">
      <button type="button" className="route-performance-grid route-performance-toggle" onClick={() => setOpen(!isOpen)} aria-expanded={isOpen}>
        <span className="route-performance-cell-name">
          <FontAwesomeIcon icon={isOpen ? faChevronDown : faChevronRight} fixedWidth={true} className="text-body-secondary" />
          <span className="route-performance-badge" style={badgeStyle}>{route?.route_short_name || performance.route_gid}</span>
          <span className="route-performance-long-name">{route?.route_long_name}</span>
        </span>
        <span className="route-performance-cell-delay">
          {performance.median_delay_seconds === null ? 'No data' : formatSignedDelay(performance.median_delay_seconds)}
        </span>
        <span className="route-performance-cell-trips text-body-secondary">
          {performance.trips_in_service} {performance.trips_in_service === 1 ? 'trip' : 'trips'}
        </span>
        <OverlayTrigger placement="top" overlay={<Tooltip>{summaryLabel}</Tooltip>}>
          <span className="route-performance-cell-bar route-performance-bar" role="img" aria-label={summaryLabel}>
            {total > 0 && counts.filter((s) => s.count > 0).map((s) => (
              <span key={s.status} className={`route-performance-segment perf-${s.status}`} style={{ flexGrow: s.count }}></span>
            ))}
          </span>
        </OverlayTrigger>
      </button>
      {isOpen && (
        <div className="route-performance-trips">
          <table className="table table-sm mb-0">
            <thead>
              <tr><th>Trip</th><th>Delay</th><th>Next stop</th></tr>
            </thead>
            <tbody>
              {[...performance.trips].sort(byStartTime).map((trip) => {
                const badge = STATUS_BADGES[trip.status] || STATUS_BADGES.no_data;
                const isInService = IN_SERVICE.includes(trip.status);
                return (
                  <tr key={trip.trip_gid}>
                    <td>
                      <Link to={`/trips/${trip.trip_gid}`}>{trip.trip_headsign || trip.trip_gid}</Link>
                      {trip.start_time && trip.end_time && (
                        <div className="small text-body-secondary"><span className="text-nowrap">{formatTime(trip.start_time)}</span> &ndash; <span className="text-nowrap">{formatTime(trip.end_time)}</span></div>
                      )}
                    </td>
                    <td className="text-nowrap">
                      <span className={`badge ${badge.className}`}>{isInService ? formatSignedDelay(trip.delay_seconds) : badge.label}</span>
                      {isInService && <div className="small text-body-secondary">{badge.label}</div>}
                      {trip.status === 'not_departed' && typeof trip.delay_seconds === 'number' && (
                        <div className="small text-body-secondary">Expected {formatSignedDelay(trip.delay_seconds)}</div>
                      )}
                    </td>
                    <td>{trip.next_stop_code ? <Link to={`/stops/${trip.next_stop_code}`}>{trip.next_stop_name}</Link> : (trip.next_stop_name || '-')}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

RoutePerformanceRow.propTypes = {
  route: PropTypes.object,
  performance: PropTypes.shape({
    route_gid: PropTypes.string.isRequired,
    median_delay_seconds: PropTypes.number,
    trips_in_service: PropTypes.number,
    trips: PropTypes.array.isRequired,
  }).isRequired,
};

export default RoutePerformanceRow;
