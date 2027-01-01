import React from 'react';
import PropTypes from 'prop-types';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faBicycle, faClock, faExclamationTriangle, faMapMarkedAlt, faMobile,
} from '@fortawesome/free-solid-svg-icons';
import { renderUnixTimestamp } from '../util';
import './BCycleMarker.scss';

// Ignore if stations doesn't have status, or if it isn't "installed"
export function isStationInstalled(station) {
  return typeof station.status !== 'undefined' && Boolean(station.status.is_installed);
}

export function bCycleFeature(station) {
  const isLimited = !station.status.is_renting || !station.status.is_returning;
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [station.lon, station.lat] },
    properties: { key: station.station_id, opacity: isLimited ? 0.3 : 1.0 },
  };
}

function BCycleMarker({ station, isTooltip = false }) {
  let warning = '';
  if (!station.status.is_renting || !station.status.is_returning) {
    warning = (
      <div className="p-2 mb-2 bg-warning text-bg-warning text-center">
        {!station.status.is_renting && (
          <div><FontAwesomeIcon icon={faExclamationTriangle} fixedWidth={true}></FontAwesomeIcon> Not Renting Bikes</div>
        )}
        {!station.status.is_returning && (
          <div><FontAwesomeIcon icon={faExclamationTriangle} fixedWidth={true}></FontAwesomeIcon> Not Allowing Returns of Bikes</div>
        )}
      </div>
    );
  }

  // Shared between popup and tooltip
  function renderStationHeader() {
    return (
      <>
        <div className="bcycle-station-name">{station.name}</div>
        {warning}
        <div className="row my-3">
          <div className="col-sm-6 text-center">
            <div className={(!station.status.is_renting || station.status.num_bikes_available === 0) ? 'bcycle-inactive' : ''}>
              <div className="h1"><FontAwesomeIcon icon={faBicycle} fixedWidth={true}></FontAwesomeIcon> {station.status.num_bikes_available}</div>
              <div className="badge text-bg-primary">Bikes Available</div>
            </div>
          </div>
          <div className="col-sm-6 text-center">
            <div className={(!station.status.is_returning || station.status.num_docks_available === 0) ? 'bcycle-inactive' : ''}>
              <div className="h1">{station.status.num_docks_available}</div>
              <div className="badge text-bg-secondary">Docks Available</div>
            </div>
          </div>
        </div>
      </>
    );
  }

  if (isTooltip) {
    return (
      <div style={{ width: '300px' }}>
        {renderStationHeader()}
      </div>
    );
  }

  return (
    <>
      <div style={{ width: '300px' }} className="bcycle-marker">
        {renderStationHeader()}
        <hr />
        <dl className="row">
          <dt className="col-5"><FontAwesomeIcon icon={faMapMarkedAlt} fixedWidth={true}></FontAwesomeIcon> Address</dt>
          <dd className="col-7"><a href={`https://www.google.com/maps/dir/?api=1&travelmode=transit&destination=${station.lat}%2C${station.lon}`} rel='noreferrer' target="_blank">{station.address}</a></dd>
          <dt className="col-5"><FontAwesomeIcon icon={faMobile} fixedWidth={true}></FontAwesomeIcon> Rental Link</dt>
          <dd className="col-7">
            <div className="btn-group" role="group">
              <a href={station.rental_uris.ios} className="btn btn-sm btn-outline-secondary" target={'_blank'} rel={'noreferrer'}>iOS</a>
              <a href={station.rental_uris.android} className="btn btn-sm btn-outline-secondary" target={'_blank'} rel={'noreferrer'}>Android</a>
            </div>
          </dd>
          <dt className="col-5"><FontAwesomeIcon icon={faClock} fixedWidth={true}></FontAwesomeIcon> Updated</dt>
          <dd className="col-7">{renderUnixTimestamp(station.status.last_reported)}</dd>
        </dl>
      </div>
      <div className="text-end"><a href="https://nashville.bcycle.com" className="text-muted" target={'_blank'} rel={'noreferrer'}>BCycle Nashville</a></div>
    </>
  );
}

BCycleMarker.propTypes = {
  station: PropTypes.object.isRequired,
  isTooltip: PropTypes.bool,
};

export default BCycleMarker;
