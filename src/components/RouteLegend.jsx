import React from 'react';
import PropTypes from 'prop-types';

export const routeFrequency = [
  { name: 'Frequent', color: 'F32735' },
  { name: 'Local', color: '753CBE' },
  { name: 'Connector', color: '5D5F62' },
  { name: 'Express', color: '00AAE7' },
  { name: 'Train Shuttles', color: '001E61' },
];

function RouteLegend({ selectedColors = [], onToggle = () => {} }) {
  return (
    <div className="d-flex mb-3 justify-content-center flex-wrap">
      {routeFrequency.map((frequency) => {
        const isSelected = selectedColors.includes(frequency.color);
        const isDimmed = selectedColors.length > 0 && !isSelected;
        return (
          <button
            type="button"
            key={frequency.name}
            className="btn mb-1 ms-1 me-1 p-2 px-3 rounded fw-bold border-0"
            aria-pressed={isSelected}
            onClick={() => onToggle(frequency.color)}
            style={{ backgroundColor: `#${frequency.color}`, color: '#FFFFFF', opacity: isDimmed ? 0.35 : 1 }}
          >
            {frequency.name}
          </button>
        );
      })}
    </div>
  );
}

RouteLegend.propTypes = {
  selectedColors: PropTypes.array,
  onToggle: PropTypes.func,
};

export default RouteLegend;
