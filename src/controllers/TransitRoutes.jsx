import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import TitleBar from '../components/TitleBar';
import LoadingScreen from '../components/LoadingScreen';
import L from 'leaflet';
import { getJSON, formatShapePoints } from '../util';
import Footer from '../components/Footer';
import DataFetchError from '../components/DataFetchError';
import TransitRouteHeader from '../components/TransitRouteHeader';
import RouteLegend from '../components/RouteLegend';
import TransitMap from '../components/TransitMap';
import usePolling from '../hooks/usePolling';
import usePerformance, { findRoutePerformance } from '../hooks/usePerformance';

const GTFS_BASE_URL = import.meta.env.VITE_GTFS_BASE_URL;
const REFRESH_ALERTS_TTL = 60 * 1000;

function TransitRoutes() {
  const [routes, setRouteData] = useState({});
  const [alerts, setAlerts] = useState({});
  const [routeShapes, setRouteShapes] = useState([]);
  const [isRoutesLoaded, setRoutesLoaded] = useState(false);
  const [isRouteShapesLoaded, setRouteShapesLoaded] = useState(false);
  const [isAlertLoaded, setAlertLoaded] = useState(false);
  const [dataFetchError, setDataFetchError] = useState(false);
  const [selectedColors, setSelectedColors] = useState([]);
  const map = useRef(null);
  const navigate = useNavigate();
  const performance = usePerformance();

  // Consolidated check that things are ready to go
  const isUIReady = [isRoutesLoaded, isRouteShapesLoaded, isAlertLoaded].every((a) => a === true);

  useEffect(() => {
    getJSON(`${GTFS_BASE_URL}/routes.json`)
      .then((r) => {
        setRouteData(r.data);
        setRoutesLoaded(true);
        return Promise.all(r.data.map((route) => getJSON(`${GTFS_BASE_URL}/routes/${route.route_gid}/shapes.json`, { params: { per_page: 200 } })
          .then((rs) => rs.data.map((shape) => ({
            ...shape,
            route_color: route.route_color,
            tooltip: `${route.route_short_name} - ${route.route_long_name}`,
            shapeEventHandlers: { click: () => navigate(`/routes/${route.route_gid}`) },
          })))));
      })
      .then((shapesByRoute) => setRouteShapes(shapesByRoute.flat()))
      .then(() => setRouteShapesLoaded(true))
      .catch((error) => setDataFetchError(error));

    getJSON(`${GTFS_BASE_URL}/realtime/alerts.json`)
      .then((data) => setAlerts(data))
      .then(() => setAlertLoaded(true))
      .catch((error) => setDataFetchError(error));
  }, [navigate]);

  usePolling(() => getJSON(`${GTFS_BASE_URL}/realtime/alerts.json`)
    .then((data) => setAlerts(data)), REFRESH_ALERTS_TTL, isUIReady);

  if (!isUIReady) {
    return (<LoadingScreen />);
  }

  if (dataFetchError) {
    return (<DataFetchError error={dataFetchError} />);
  }

  const toggleColor = (color) => setSelectedColors((prev) => (
    prev.includes(color) ? prev.filter((c) => c !== color) : [...prev, color]
  ));
  const isShown = (item) => selectedColors.length === 0 || selectedColors.includes(item.route_color?.toUpperCase());

  const visibleShapes = routeShapes.filter(isShown);
  const sortedRoutes = routes.filter(isShown).sort((a, b) => parseInt(a.route_short_name, 10) - parseInt(b.route_short_name, 10));

  return (
    <div>
      <TitleBar></TitleBar>
      <div className="container transit-routes">
        <div className="position-relative">
          <TransitMap key={selectedColors.join()} routes={routes} routeShapes={visibleShapes} map={map} minZoom={8} bounds={visibleShapes.length > 0 ? L.latLngBounds(formatShapePoints(visibleShapes.flatMap((s) => s.points))) : undefined} shapeWeight={4}></TransitMap>
          {visibleShapes.length === 0 && (
            <div className="map-message alert alert-light shadow-sm">No routes in this category are running today.</div>
          )}
        </div>
        <RouteLegend selectedColors={selectedColors} onToggle={toggleColor} />
        {sortedRoutes.map((item, _index) => {
          const routeAlerts = alerts.filter((a) => Array.isArray(a.alert?.informed_entity)
            && a.alert.informed_entity.some((ent) => ent.route_id === item.route_short_name));
          return (<TransitRouteHeader key={item.id} route={item} alerts={routeAlerts} showRouteType={true} performance={findRoutePerformance(performance, item.route_gid)}></TransitRouteHeader>);
        })}
      </div>
      <Footer></Footer>
    </div>
  );
}

export default TransitRoutes;
