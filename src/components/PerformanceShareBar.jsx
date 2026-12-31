import React from 'react';
import PropTypes from 'prop-types';
import { IN_SERVICE } from './performanceStatus';

function PerformanceShareBar({ values, label, className = '', ...rest }) {
  return (
    <span {...rest} className={`performance-share-bar ${className}`} role="img" aria-label={label}>
      {IN_SERVICE.filter((status) => values[status] > 0).map((status) => (
        <span key={status} className={`perf-${status}`} style={{ flexGrow: values[status] }}></span>
      ))}
    </span>
  );
}

PerformanceShareBar.propTypes = {
  values: PropTypes.shape({
    early: PropTypes.number,
    on_time: PropTypes.number,
    late: PropTypes.number,
  }).isRequired,
  label: PropTypes.string.isRequired,
  className: PropTypes.string,
};

export default PerformanceShareBar;
