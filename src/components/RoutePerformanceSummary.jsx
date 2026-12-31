import React from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import PerformanceShareBar from './PerformanceShareBar';
import PerformanceLegend from './PerformanceLegend';
import HelpTip from './HelpTip';
import { countStatuses, describeCounts } from './performanceStatus';
import { formatSignedDelay } from '../util';

function RoutePerformanceSummary({ performance }) {
  const counts = countStatuses(performance.trips);

  return (
    <section className="card my-3">
      <div className="card-body">
        <div className="d-flex flex-wrap align-items-baseline justify-content-between gap-2 mb-3">
          <div className="d-flex align-items-baseline gap-3">
            <span>
              <span className="performance-stat-label me-1"><HelpTip tip="Half of trips in service are running later than this, half earlier.">Median delay</HelpTip></span>
              <strong>{performance.median_delay_seconds === null ? 'N/A' : formatSignedDelay(performance.median_delay_seconds)}</strong>
            </span>
            <span>
              <span className="performance-stat-label me-1">In service</span>
              <strong>{performance.trips_in_service}</strong>
            </span>
          </div>
          <Link to="/performance" className="small">System performance</Link>
        </div>
        <PerformanceShareBar className="mb-3" values={counts} label={describeCounts(counts)} />
        <PerformanceLegend values={counts} />
      </div>
    </section>
  );
}

RoutePerformanceSummary.propTypes = {
  performance: PropTypes.shape({
    median_delay_seconds: PropTypes.number,
    trips_in_service: PropTypes.number,
    trips: PropTypes.array.isRequired,
  }).isRequired,
};

export default RoutePerformanceSummary;
