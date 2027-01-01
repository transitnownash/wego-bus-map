import React from 'react';
import PropTypes from 'prop-types';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowsRotate,
  faDirections, faMapMarkedAlt,
  faStore, faCreditCard,
  faConciergeBell,
} from '@fortawesome/free-solid-svg-icons';

export function retailLocationFeature(key, retailLocation) {
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [Number(retailLocation.longitude), Number(retailLocation.latitude)] },
    properties: {
      key,
      icon: retailLocation.can_buy_media ? 'retail-full-service' : 'retail-reload-only',
      size: retailLocation.can_buy_media ? 1 : 0.75,
    },
  };
}

function RetailLocationMarker({
  retailLocation = {}, isTooltip = false,
}) {
  const headerColor = retailLocation.can_buy_media ? 'purple' : '#444444';

  const content = (
    <div style={{ minWidth: '300px', maxWidth: '500px', overflow: 'hidden' }}>
      <div className="stop-name d-flex" style={{backgroundColor: headerColor}}>
        <div className="flex-grow-1">
          {retailLocation.name}
        </div>
      </div>
      <div>
        <dl className={'row'}>
          {retailLocation.merchant && retailLocation.merchant !== retailLocation.name && (
            <>
              <dt className={'col-5'}><FontAwesomeIcon icon={faStore} fixedWidth={true}></FontAwesomeIcon> Merchant</dt>
              <dd className={'col-7'}>{retailLocation.merchant}</dd>
            </>
          )}
          <dt className={'col-5'}><FontAwesomeIcon icon={faMapMarkedAlt} fixedWidth={true}></FontAwesomeIcon> Address</dt>
          <dd className={'col-7'}>{[retailLocation.address, retailLocation.zip].filter(Boolean).join(' ')}</dd>
          {retailLocation.service_type && (
            <>
              <dt className={'col-5'}><FontAwesomeIcon icon={faConciergeBell} fixedWidth={true}></FontAwesomeIcon>Service</dt>
              <dd className={'col-7'}>{retailLocation.service_type}</dd>
            </>
          )}
          <dt className={'col-5'}><FontAwesomeIcon icon={faCreditCard} fixedWidth={true}></FontAwesomeIcon> Buy Card?</dt>
          <dd className={'col-7'}>{retailLocation.can_buy_media ? 'Yes' : 'No'}</dd>
          <dt className={'col-5'}><FontAwesomeIcon icon={faArrowsRotate} fixedWidth={true}></FontAwesomeIcon> Reload?</dt>
          <dd className={'col-7'}>{retailLocation.can_reload_media ? 'Yes' : 'No'}</dd>
        </dl>
      </div>
    </div>
  );

  if (isTooltip) {
    return content;
  }

  return (
    <>
      {content}
      <div className="text-center my-2"><a href={`https://www.google.com/maps/dir/?api=1&travelmode=transit&destination=${retailLocation.latitude}%2C${retailLocation.longitude}`} className="btn bg-secondary text-light btn-sm" target="_blank" rel="noreferrer"><FontAwesomeIcon icon={faDirections} fixedWidth={true} /> Directions</a></div>
    </>
  );
}

RetailLocationMarker.propTypes = {
  retailLocation: PropTypes.object.isRequired,
  isTooltip: PropTypes.bool,
};

export default RetailLocationMarker;
