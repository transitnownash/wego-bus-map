import React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Link } from 'react-router-dom';
import transitNowIcon from '../resources/transitnow.png';
import './MapLinks.scss';
import { OverlayTrigger, Tooltip } from 'react-bootstrap';
import NAV_LINKS from './navLinks';

function MapLinks() {
  return (
    <div className="map-links">
      {NAV_LINKS.map(({ to, label, icon }) => (
        <OverlayTrigger key={to} placement='left' overlay={<Tooltip>{label}</Tooltip>}>
          <Link to={to} className="leaflet-control" aria-label={label}>
            {to === '/about'
              ? <img src={transitNowIcon} height="35" width="35" alt="Transit Now" />
              : <FontAwesomeIcon icon={icon} fixedWidth={true} size={'2x'} />}
          </Link>
        </OverlayTrigger>
      ))}
    </div>
  );
}

export default MapLinks;
