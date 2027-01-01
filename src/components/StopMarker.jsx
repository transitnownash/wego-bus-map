import React from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faClock, faWarning, faLandmark, faDirections,
} from '@fortawesome/free-solid-svg-icons';
import TimePoint from './TimePoint';
import StopTimeSequence from './StopTimeSequence';
import StopAccessibilityInformation from './StopAccessibilityInformation';
import { isStopTimeUpdateLaterThanNow } from '../util';
import StopCode from './StopCode';
import { circleFeature } from '../lib/mapLayers';

const RADIUS_STOP_ALERT_METERS = 80;
// Transit centers the feed doesn't mark as stations (location_type 1)
const TRANSIT_CENTER_STOP_GIDS = ['HBHS', 'MTC_12'];

export function stopIcon(stop) {
  if (stop.stop_gid?.startsWith('MCS')) {
    return 'station-rail';
  }
  if (stop.location_type === '1' || TRANSIT_CENTER_STOP_GIDS.includes(stop.stop_gid)) {
    return 'station-hub';
  }
  if (/PARK (AND|&) RIDE/i.test(stop.stop_name)) {
    return 'park-ride';
  }
  return 'stop';
}

export function stopFeature(key, stop, stopTime = {}, stopUpdate = {}, isPassed = false) {
  const isStale = isPassed || (typeof stopTime.departure_time !== 'undefined' && !isStopTimeUpdateLaterThanNow(stopTime, stopUpdate));
  let size = isStale ? 0.8 : 1;
  if (stopTime.timepoint === '1') {
    size = 1.2;
  }
  let icon = stopIcon(stop);
  if (icon === 'stop' && stopTime.timepoint === '1') {
    icon = 'stop-timepoint';
  }
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [Number(stop.stop_lon), Number(stop.stop_lat)] },
    properties: {
      key, icon: isStale ? `${icon}-stale` : icon, size, opacity: isStale ? 0.75 : 1,
    },
  };
}

export function stopCircleFeatures(stop, stopAlerts = []) {
  if (stopAlerts.length === 0) {
    return [];
  }
  return [circleFeature([Number(stop.stop_lon), Number(stop.stop_lat)], RADIUS_STOP_ALERT_METERS, { color: 'orange' })];
}

function StopMarker({
  stop, stopTime = {}, stopUpdate = {}, stopAlerts = [], isTooltip = false,
}) {
  const content = (
    <div style={{ minWidth: '300px', maxWidth: '500px', overflow: 'hidden' }}>
      <div className="stop-name d-flex">
        <div className="flex-grow-1">
          {stopTime.stop_sequence
            && (<span className="pe-1"><StopTimeSequence stopTime={stopTime}></StopTimeSequence></span>)
          }
          <Link to={`/stops/${stop.stop_code}`}>{stop.stop_name}</Link>
        </div>
      </div>
      {stopTime.timepoint === '1'
        && (<div className="p-2 mb-2 text-center bg-info text-bg-info rounded-bottom" style={{ marginTop: '-1em' }}><FontAwesomeIcon icon={faClock} fixedWidth={true}></FontAwesomeIcon> Timing Stop</div>)
      }
      {stopAlerts.length > 0
        && (<div className="p-2 mb-2 text-center bg-warning text-bg-warning  rounded-bottom" style={{ marginTop: '-1em' }}><FontAwesomeIcon icon={faWarning} fixedWidth={true}></FontAwesomeIcon> System Alert at Stop</div>)
      }
      {stop.parent_station_gid != null
        && (<div className="p-2 mb-2 text-center"><FontAwesomeIcon icon={faLandmark} fixedWidth={true}></FontAwesomeIcon> Inside <Link to={`/stops/${stop.parent_station_gid}`}>{stop.parent_station_gid}</Link></div>)
      }
      <div className="p-2 mb-2 text-center">
        <StopAccessibilityInformation stop={stop}></StopAccessibilityInformation>
      </div>
      <dl className="row">
        {typeof stopTime.arrival_time !== 'undefined'
          && (<>
            <dt className="col-4">Time</dt>
            <dd className="col-8"><TimePoint scheduleData={stopTime} updateData={stopUpdate}></TimePoint></dd>
          </>)
        }
        <dt className="col-4">Code</dt>
        <dd className="col-8"><StopCode stop={stop}/></dd>
        {stop.stop_desc != null
        && <>
          <dt className="col-4">Description</dt>
          <dd className="col-8">{stop.stop_desc ? stop.stop_desc : 'N/A'}</dd>
        </>
        }
      </dl>
    </div>
  );

  if (isTooltip) {
    return content;
  }

  return (
    <>
      {content}
      <div className="text-center my-2"><a href={`https://www.google.com/maps/dir/?api=1&travelmode=transit&destination=${stop.stop_lat}%2C${stop.stop_lon}`} className="btn bg-secondary text-light btn-sm" target="_blank" rel="noreferrer"><FontAwesomeIcon icon={faDirections} fixedWidth={true} /> Directions</a></div>
    </>
  );
}

StopMarker.propTypes = {
  stop: PropTypes.object.isRequired,
  stopTime: PropTypes.object,
  stopUpdate: PropTypes.object,
  stopAlerts: PropTypes.array,
  isTooltip: PropTypes.bool,
};

export default StopMarker;
