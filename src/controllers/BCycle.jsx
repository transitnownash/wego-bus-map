import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import PropTypes from 'prop-types';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faBicycle, faClock, faExclamationTriangle, faMapMarkedAlt,
} from '@fortawesome/free-solid-svg-icons';
import TransitMap from '../components/TransitMap';
import LoadingScreen from '../components/LoadingScreen';
import { getJSON, renderUnixTimestamp } from '../util';
import DataFetchError from '../components/DataFetchError';
import TitleBar from '../components/TitleBar';
import Footer from '../components/Footer';
import usePolling from '../hooks/usePolling';

const GBFS_BASE_URL = 'https://gbfs.bcycle.com/bcycle_nashville';
const REFRESH_GBFS_TTL = 60 * 1000;

function RentalLinks({ station }) {
  return (
    <div className="btn-group" role="group" aria-label={`Rent at ${station.name}`}>
      <a href={station.rental_uris.ios} className="btn btn-sm btn-outline-secondary" target={'_blank'} rel={'noreferrer'}>iOS</a>
      <a href={station.rental_uris.android} className="btn btn-sm btn-outline-secondary" target={'_blank'} rel={'noreferrer'}>Android</a>
    </div>
  );
}

RentalLinks.propTypes = {
  station: PropTypes.shape({
    name: PropTypes.string.isRequired,
    rental_uris: PropTypes.shape({
      ios: PropTypes.string.isRequired,
      android: PropTypes.string.isRequired,
    }).isRequired,
  }).isRequired,
};

function BCycle() {
  const [bCycleStations, setBCycleStations] = useState([]);
  const [bCycleStationsStatus, setBCycleStationStatus] = useState([]);
  const [isBCycleStationsLoaded, setBCycleStationsLoaded] = useState(false);
  const [isBCycleStationsStatusLoaded, setBCycleStationsStatusLoaded] = useState(false);
  const [bCycleRegions, setBCycleRegions] = useState([]);
  const [isBCycleRegionsLoaded, setBCycleRegionsLoaded] = useState(false);
  const [isMapRendered, setMapRendered] = useState(false);
  const [dataFetchError, setDataFetchError] = useState(false);
  const map = useRef(null);

  // Consolidated check that things are ready to go
  const isUIReady = [isBCycleStationsLoaded, isBCycleStationsStatusLoaded, isBCycleRegionsLoaded].every((a) => a === true);

  useEffect(() => {
    getJSON(`${GBFS_BASE_URL}/station_information.json`)
      .then((s) => setBCycleStations(s.data.stations))
      .then(() => setBCycleStationsLoaded(true))
      .catch((error) => setDataFetchError(error));

    getJSON(`${GBFS_BASE_URL}/station_status.json`)
      .then((s) => setBCycleStationStatus(s.data.stations))
      .then(() => setBCycleStationsStatusLoaded(true))
      .catch((error) => setDataFetchError(error));

    getJSON(`${GBFS_BASE_URL}/system_regions.json`)
      .then((s) => setBCycleRegions(s.data.regions))
      .then(() => setBCycleRegionsLoaded(true))
      .catch((error) => setDataFetchError(error));
  }, []);

  usePolling(() => getJSON(`${GBFS_BASE_URL}/station_status.json`)
    .then((s) => setBCycleStationStatus(s.data.stations)), REFRESH_GBFS_TTL, isUIReady);

  // Combine BCycle data into one hash, dropping stations with no status
  const stationsWithStatus = useMemo(() => {
    if (bCycleStations.length === 0 || bCycleStationsStatus.length === 0) {
      return bCycleStations;
    }
    const statusById = new Map(bCycleStationsStatus.map((s) => [s.station_id, s]));
    return bCycleStations
      .map((station) => ({ ...station, status: statusById.get(station.station_id) }))
      .filter((station) => station.status);
  }, [bCycleStations, bCycleStationsStatus]);

  const stationsByRegion = useMemo(() => {
    const regionNames = new Map(bCycleRegions.map((r) => [r.region_id, r.region_name]));
    const groups = new Map();
    stationsWithStatus
      .filter((station) => station.status?.is_installed)
      .forEach((station) => {
        const name = regionNames.get(station.region_id) ?? 'Other';
        if (!groups.has(name)) groups.set(name, []);
        groups.get(name).push(station);
      });
    return [...groups.entries()]
      .sort(([a], [b]) => (a === 'Other') - (b === 'Other') || a.localeCompare(b))
      .map(([name, stations]) => ({
        name,
        slug: `region-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        stations: stations.sort((a, b) => a.name.localeCompare(b.name)),
        bikes: stations.reduce((sum, s) => sum + (s.status.is_renting ? s.status.num_bikes_available : 0), 0),
        docks: stations.reduce((sum, s) => sum + (s.status.is_returning ? s.status.num_docks_available : 0), 0),
      }));
  }, [stationsWithStatus, bCycleRegions]);

  if (dataFetchError) {
    return (<DataFetchError error={dataFetchError}></DataFetchError>);
  }

  if (!isUIReady) {
    return (<LoadingScreen />);
  }

  // Calculate system stats
  const initialValue = 0;
  const totalStations = stationsWithStatus.reduce(
    (previousValue, currentValue) => previousValue + (currentValue.status.is_installed),
    initialValue,
  );
  const bikesAvailable = stationsWithStatus.reduce(
    (previousValue, currentValue) => previousValue + (currentValue.status.is_renting ? currentValue.status.num_bikes_available : 0),
    initialValue,
  );
  const docksAvailable = stationsWithStatus.reduce(
    (previousValue, currentValue) => previousValue + (currentValue.status.is_returning ? currentValue.status.num_docks_available : 0),
    initialValue,
  );
  const offlineStations = stationsWithStatus.reduce(
    (previousValue, currentValue) => previousValue + (currentValue.status.is_renting == 0 || currentValue.status.is_returning == 0 ? 1 : 0),
    initialValue,
  );

  // Set the map to center on the available stations
  const allPoints = [];
  stationsWithStatus.map((s) => allPoints.push([s.lat, s.lon]));
  const getStationBounds = L.latLngBounds(allPoints);
  const center = getStationBounds.getCenter();

  if (map.current && !isMapRendered) {
    map.current.fitBounds(getStationBounds, { padding: [25, 25] });
    setMapRendered(true);
  }

  return (
    <div>
      <TitleBar />
      <div className="container">
        <TransitMap map={map} bCycleStations={stationsWithStatus} center={center}></TransitMap>
        <div className="row my-5">
          <div className="col-sm-3 text-center">
            <div>
              <div className="display-1 my-2">{totalStations}</div>
              <div className="badge text-bg-info">Total Stations</div>
            </div>
          </div>
          <div className="col-sm-3 text-center">
            <div>
              <div className="display-1 my-2">{offlineStations}</div>
              <div className="badge text-bg-warning">Offline Stations</div>
            </div>
          </div>
          <div className="col-sm-3 text-center">
            <div>
              <div className="display-1 my-2">{bikesAvailable}</div>
              <div className="badge text-bg-primary">Bikes Available</div>
            </div>
          </div>
          <div className="col-sm-3 text-center">
            <div>
              <div className="display-1 my-2">{docksAvailable}</div>
              <div className="badge text-bg-secondary">Docks Available</div>
            </div>
          </div>
        </div>
        <nav className="d-flex flex-wrap justify-content-center gap-2 mb-4">
          {stationsByRegion.map((region) => (
            <a key={region.slug} className="btn btn-outline-secondary btn-sm" href={`#${region.slug}`}>
              {region.name} <span className="badge text-bg-secondary ms-1">{region.stations.length}</span>
            </a>
          ))}
        </nav>
        {stationsByRegion.map((region) => (
          <section key={region.slug} id={region.slug} className="card mb-4">
            <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
              <h2 className="h5 mb-0">{region.name}</h2>
              <div className="small">
                <span className="badge text-bg-primary me-1"><FontAwesomeIcon icon={faBicycle} fixedWidth={true}></FontAwesomeIcon> {region.bikes} bikes</span>
                <span className="badge text-bg-secondary">{region.docks} docks</span>
              </div>
            </div>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0 bcycle-region-table">
                <thead>
                  <tr className="small text-body-secondary">
                    <th scope="col">Station</th>
                    <th scope="col" className="text-center">Bikes</th>
                    <th scope="col" className="text-center">Docks</th>
                    <th scope="col" className="text-end d-none d-sm-table-cell">Rent</th>
                    <th scope="col" className="text-end d-none d-md-table-cell">Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {region.stations.map((station) => (
                    <tr key={station.station_id}>
                      <td>
                        <div className="fw-bold">{station.name}</div>
                        <a className="small" href={`https://www.google.com/maps/dir/?api=1&travelmode=transit&destination=${station.lat}%2C${station.lon}`} rel='noreferrer' target="_blank">
                          <FontAwesomeIcon icon={faMapMarkedAlt} fixedWidth={true}></FontAwesomeIcon> {station.address}
                        </a>
                        <div className="d-sm-none mt-1"><RentalLinks station={station} /></div>
                        {!station.status.is_renting && (
                          <div className="badge text-bg-warning d-block mt-1 text-start"><FontAwesomeIcon icon={faExclamationTriangle} fixedWidth={true}></FontAwesomeIcon> Not Renting Bikes</div>
                        )}
                        {!station.status.is_returning && (
                          <div className="badge text-bg-warning d-block mt-1 text-start"><FontAwesomeIcon icon={faExclamationTriangle} fixedWidth={true}></FontAwesomeIcon> Not Allowing Returns</div>
                        )}
                      </td>
                      <td className={`text-center fs-4 ${(!station.status.is_renting || station.status.num_bikes_available === 0) ? 'opacity-50' : ''}`}>
                        {station.status.num_bikes_available}
                      </td>
                      <td className={`text-center fs-4 ${(!station.status.is_returning || station.status.num_docks_available === 0) ? 'opacity-50' : ''}`}>
                        {station.status.num_docks_available}
                      </td>
                      <td className="text-end d-none d-sm-table-cell">
                        <RentalLinks station={station} />
                      </td>
                      <td className="text-end small text-body-secondary d-none d-md-table-cell">
                        <FontAwesomeIcon icon={faClock} fixedWidth={true}></FontAwesomeIcon> {renderUnixTimestamp(station.status.last_reported)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
      <Footer />
    </div>
  );
}

export default BCycle;
