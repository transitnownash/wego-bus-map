import React from 'react';
import PropTypes from 'prop-types';
import {
  getAlertRouteTypes, isSystemWideAlert, renderUnixTimestamp, routeTypeName,
} from '../util';
import dayjs from 'dayjs';
import './AlertItem.scss';
import { Link } from 'react-router-dom';
import StopCode from './StopCode.jsx';

function AlertItem({
  alert,
  route = {
    route_color: '#999',
    route_long_name: 'Route Unavailable',
    route_short_name: '00',
  },
}) {
  const systemWide = isSystemWideAlert(alert);
  const routeTypes = getAlertRouteTypes(alert);
  const broadTitle = systemWide
    ? 'System-wide Alert'
    : routeTypes.length > 0 && `All ${routeTypes.map(routeTypeName).join(' & ')} Routes`;
  const alertStyle = broadTitle
    ? { borderColor: '#000', backgroundColor: '#000', color: '#fff' }
    : {
      borderColor: (route.route_color) ? `#${route.route_color}` : '#eee',
      backgroundColor: (route.route_color) ? `#${route.route_color}` : '#eee',
      color: (route.route_text_color) ? `#${route.route_text_color}` : '#000',
    };
  const informedStops = alert.informed_entity.filter((ie) => typeof ie.stop_id !== 'undefined');

  const htmlCleanupRegex = /(<([^>]+)>)/gi;

  const alert_cause = (typeof alert.cause !== 'undefined')
    ? (<>{alert.cause} - </>)
    : (<></>);

  const alert_effect = (typeof alert.effect !== 'undefined')
    ? (<>{alert.effect} - </>)
    : (<></>);

  return (
    <div className="card mb-3">
      <div className="card-header alert-item-header" style={alertStyle}>
        <strong>
          {broadTitle || <Link to={`/routes/${route.route_gid}`}>{route.route_short_name} - {route.route_long_name}</Link>}
        </strong>
      </div>
      <div className="card-body alert-item-text">
        <p>
          {dayjs().isBefore(dayjs.unix(alert.active_period[0].start)) && (
            <span><span className="badge bg-secondary text-bg-secondary">Future</span>&nbsp;</span>
          )}
          <strong>{alert.header_text.translation[0].text.replace(htmlCleanupRegex, '')}</strong>
        </p>
        {alert.description_text.translation[0].text.replace(htmlCleanupRegex, '')}
        {informedStops.length > 0 && (
          <>
            <hr />
              <ul className="list-inline">
                <li className="list-inline-item"><strong>Stops:</strong></li>
                {informedStops.map((item, key) => (<li key={key} className="list-inline-item"><StopCode stop={{ stop_code: item.stop_id }}/></li>))}
            </ul>
          </>
        )}
      </div>
      <div className="card-footer alert-item-footer" style={alertStyle}>
        {alert_cause}
        {alert_effect}
        <strong>Start:</strong> {renderUnixTimestamp(alert.active_period[0].start)}
        {(alert.active_period[0].end && alert.active_period[0].end < 32503701600)
          && <>&nbsp;-&nbsp;<strong>End:</strong> {renderUnixTimestamp(alert.active_period[0].end)}</>
        }
      </div>
    </div>
  );
}

AlertItem.propTypes = {
  alert: PropTypes.object.isRequired,
  route: PropTypes.object,
};

export default AlertItem;
