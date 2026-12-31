import React from 'react';
import PropTypes from 'prop-types';
import HelpTip from './HelpTip';

const ITEMS = [
  { status: 'early', label: 'Early', range: 'over 1 min early', tip: 'Running more than 1 minute ahead of schedule. Riders who arrive on time can miss an early departure.' },
  { status: 'on_time', label: 'On time', range: '1 min early to 5 min late', tip: 'The common industry window: no more than 1 minute early or 5 minutes late.' },
  { status: 'late', label: 'Late', range: 'over 5 min late', tip: 'Running more than 5 minutes behind schedule.' },
];

function PerformanceLegend({ values = {} }) {
  return (
    <div className="performance-legend d-flex flex-wrap column-gap-4 row-gap-1 small">
      {ITEMS.map((item) => (
        <span key={item.status}>
          <span className={`performance-legend-swatch me-1 perf-${item.status}`}></span>
          {values[item.status] !== undefined && <strong className="me-1">{values[item.status]}</strong>}
          <HelpTip tip={item.tip}>{item.label}</HelpTip>
          <span className="text-body-secondary ms-1">({item.range})</span>
        </span>
      ))}
    </div>
  );
}

PerformanceLegend.propTypes = {
  values: PropTypes.object,
};

export default PerformanceLegend;
