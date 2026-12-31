import React from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { formatPct } from '../util';

function PerformanceButton({ summary }) {
  return (
    <Link to="/performance" className="btn btn-sm btn-primary bg-dark text-white">
      <span className="badge bg-light text-dark">{formatPct(summary.on_time_pct)}</span>&nbsp;
      On Time
    </Link>
  );
}

PerformanceButton.propTypes = {
  summary: PropTypes.shape({
    on_time_pct: PropTypes.number.isRequired,
  }).isRequired,
};

export default PerformanceButton;
