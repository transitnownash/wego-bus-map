import React, { useState } from 'react';
import PropTypes from 'prop-types';
import L from 'leaflet';
import { Tooltip, OverlayTrigger } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import AlertModal from './AlertModal';
import { countStatuses, describeCounts } from './performanceStatus';
import { formatSignedDelay } from '../util';
import busIcon from '../resources/bus.svg';
import trainIcon from '../resources/train.svg';
import './TransitRouteHeader.scss';

function TransitRouteHeader({ route, alerts = [], showRouteType = false, performance = null }) {
  const [alertModalShow, setAlertModalShow] = useState(false);

  if (typeof route !== 'object' || !route.route_gid) {
    return (<div className="transit-route-header">Not Assigned to Route</div>);
  }

  const routeStyle = {
    backgroundColor: `#${route.route_color}`,
    color: `#${route.route_text_color}`,
  };

  let vehicleIcon = busIcon;
  if (route?.route_type === '2') {
    vehicleIcon = trainIcon;
  }

  const routeAlertIcon = (
    <span className="transit-route-header-alert-trigger" onClick={() => setAlertModalShow(true)}>
      <FontAwesomeIcon icon={faExclamationTriangle} fixedWidth={true}></FontAwesomeIcon>
    </span>
  );

  return (
    <div className="transit-route-header d-flex" style={routeStyle} title={route.route_desc}>
      {showRouteType && (
        <div>
          <img className="me-2" style={{ height: '1.5rem' }} src={vehicleIcon} alt="Icon" title={`Route Type: ${route?.route_type}` } />
        </div>
      )}
      <div className="flex-grow-1 align-bottom">
        <Link to={`/routes/${route.route_gid}`}><span className="badge text-bg-light">{route.route_short_name}</span> {route.route_long_name}</Link>
      </div>
      {performance && performance.median_delay_seconds !== null && (
        <div className="ms-2">
          <OverlayTrigger placement={'top'} overlay={<Tooltip>{`Median delay \u00b7 ${describeCounts(countStatuses(performance.trips))}`}</Tooltip>}>
            <Link to="/performance" className="badge text-bg-light transit-route-header-performance">{formatSignedDelay(performance.median_delay_seconds)}</Link>
          </OverlayTrigger>
        </div>
      )}
      <div>
        {alerts.length > 0 && (
          <div className="ms-2">
            {L.Browser.mobile === false ? (
              <OverlayTrigger placement={'top'} overlay={<Tooltip>{alerts.length > 1 ? `${alerts.length} alerts` : '1 alert'}</Tooltip>}>
                {routeAlertIcon}
              </OverlayTrigger>
            ) : (
              <>{routeAlertIcon}</>
            )}
            <AlertModal alerts={alerts} show={alertModalShow} onHide={() => setAlertModalShow(false)} routes={[route]}></AlertModal>
          </div>
        )}
      </div>
    </div>
  );
}

TransitRouteHeader.propTypes = {
  route: PropTypes.object.isRequired,
  alerts: PropTypes.array,
  showRouteType: PropTypes.bool,
  performance: PropTypes.shape({
    median_delay_seconds: PropTypes.number,
    trips: PropTypes.array.isRequired,
  }),
};

export default TransitRouteHeader;
