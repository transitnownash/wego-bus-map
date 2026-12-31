import React from 'react';
import PropTypes from 'prop-types';
import { STATUS_BADGES, getDelayStatus } from './performanceStatus';
import { formatSignedDelay } from '../util';

function DelayBadge({ seconds, className = '' }) {
  const badge = STATUS_BADGES[getDelayStatus(seconds)];
  const text = Math.round(seconds / 60) === 0 ? badge.label : formatSignedDelay(seconds);
  return (
    <span className={`badge ${badge.className} ${className}`} title={badge.label}>{text}</span>
  );
}

DelayBadge.propTypes = {
  seconds: PropTypes.number.isRequired,
  className: PropTypes.string,
};

export default DelayBadge;
