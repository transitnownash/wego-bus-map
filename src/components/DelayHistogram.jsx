import React from 'react';
import PropTypes from 'prop-types';
import { OverlayTrigger, Tooltip } from 'react-bootstrap';
import './DelayHistogram.scss';

const MIN_MINUTES = -5;
const MAX_MINUTES = 15;
const ON_TIME_START = -1;
const ON_TIME_END = 5;
const TICKS = [-5, 0, 5, 10, 15];

function buildBins(delays) {
  const bins = [{ label: `More than ${-MIN_MINUTES} min early`, lower: -Infinity, count: 0 }];
  for (let m = MIN_MINUTES; m < MAX_MINUTES; m++) {
    bins.push({ label: `${m} to ${m + 1} min`, lower: m, count: 0 });
  }
  bins.push({ label: `More than ${MAX_MINUTES} min late`, lower: MAX_MINUTES, count: 0 });

  delays.forEach((seconds) => {
    const minutes = Math.floor(seconds / 60);
    const index = Math.min(Math.max(minutes - MIN_MINUTES + 1, 0), bins.length - 1);
    bins[index].count++;
  });
  return bins;
}

function binClass(lower) {
  if (lower < ON_TIME_START) {
    return 'perf-early';
  }
  if (lower >= ON_TIME_END) {
    return 'perf-late';
  }
  return 'perf-on_time';
}

function DelayHistogram({ delays }) {
  const bins = buildBins(delays);
  const maxCount = Math.max(1, ...bins.map((b) => b.count));
  const binIndex = (m) => m - MIN_MINUTES + 1;
  const pct = (index) => `${(index / bins.length) * 100}%`;

  return (
    <figure className="delay-histogram mb-0">
      <div className="delay-histogram-plot" role="group" aria-label={`Delay distribution for ${delays.length} trips`}>
        <div className="delay-histogram-band" style={{ left: pct(binIndex(ON_TIME_START)), width: pct(ON_TIME_END - ON_TIME_START) }}></div>
        {bins.map((bin) => (
          <OverlayTrigger key={bin.label} placement="top" trigger={['hover', 'focus']} overlay={<Tooltip>{`${bin.label}: ${bin.count} ${bin.count === 1 ? 'trip' : 'trips'}`}</Tooltip>}>
            <div className="delay-histogram-bin" tabIndex={0}>
              {bin.count === maxCount && bin.count > 0 && <span className="delay-histogram-value">{bin.count}</span>}
              {bin.count > 0 && <div className={`delay-histogram-bar ${binClass(bin.lower)}`} style={{ height: `${(bin.count / maxCount) * 100}%` }}></div>}
            </div>
          </OverlayTrigger>
        ))}
      </div>
      <div className="delay-histogram-axis">
        {TICKS.map((m) => (
          <span key={m} className="delay-histogram-tick" style={{ left: pct(binIndex(m)) }}>{m > 0 ? `+${m}` : m}</span>
        ))}
      </div>
    </figure>
  );
}

DelayHistogram.propTypes = {
  delays: PropTypes.arrayOf(PropTypes.number).isRequired,
};

export default DelayHistogram;
