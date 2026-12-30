import React from 'react';
import PropTypes from 'prop-types';
import { ProgressBar } from 'react-bootstrap';
import {
  formatDistanceTraveled, getShapeDistanceTraveled, isTimeLaterThanNow, isVehiclePositionStale, projectStopTimeUpdates,
} from '../util';

function TripProgressBar({ trip, tripUpdates = [], vehiclePosition }) {
  // Guard against missing or empty stop_times
  if (!trip.stop_times || !Array.isArray(trip.stop_times) || trip.stop_times.length === 0) {
    return null;
  }

  const lastStopTime = trip.stop_times[trip.stop_times.length - 1];
  if (!lastStopTime || !lastStopTime.shape_dist_traveled) {
    return null;
  }

  function renderEmptyProgressBar() {
    return (
      <div className="trip-progress-bar trip-progress-bar-empty my-4">
        <ProgressBar min={0} max={100} label={''} now={0}></ProgressBar>
      </div>
    );
  }

  function renderCompleteProgressBar() {
    return (
      <div className="trip-progress-bar trip-progress-bar-completed my-4">
        <ProgressBar min={0} max={totalTripDistance} label={formatDistanceTraveled(totalTripDistance)} now={totalTripDistance}></ProgressBar>
      </div>
    );
  }

  let currentStopDistance = 0;
  let totalTripDistance = lastStopTime.shape_dist_traveled;

  // If no updates provided, render either empty or completed bar based on static schedule
  if (tripUpdates.length === 0 || typeof tripUpdates[0].trip_update === 'undefined') {
    if (lastStopTime.arrival_time && !isTimeLaterThanNow(lastStopTime.arrival_time)) {
      return renderCompleteProgressBar();
    }
    // Trip hasn't completed and there's no updates; Assume it's before tracking picks it up
    return renderEmptyProgressBar();
  }

  const currentStopUpdate = projectStopTimeUpdates(trip.stop_times, tripUpdates[0].trip_update.stop_time_update).find((item) => {
    if (typeof item.departure !== 'undefined' && item.departure.time * 1000 > Date.now()) {
      return true;
    }
    if (typeof item.arrival !== 'undefined' && item.arrival.time * 1000 > Date.now()) {
      return true;
    }
    return false;
  });
  if (typeof currentStopUpdate === 'undefined') {
    return renderCompleteProgressBar();
  }
  const currentStop = trip.stop_times.find((i) => i.stop_sequence == currentStopUpdate.stop_sequence);

  // Start of trip
  if (!currentStop.shape_dist_traveled) {
    return renderEmptyProgressBar();
  }

  currentStopDistance = parseFloat(currentStop.shape_dist_traveled);

  if (vehiclePosition?.vehicle?.position && !isVehiclePositionStale(vehiclePosition)) {
    const { latitude, longitude } = vehiclePosition.vehicle.position;
    const shapeDistance = getShapeDistanceTraveled(trip.shape?.points, latitude, longitude, currentStopDistance);
    if (shapeDistance !== null) {
      currentStopDistance = shapeDistance;
    }
  }

  return (
    <div className="trip-progress-bar my-4">
      <ProgressBar min={0} max={totalTripDistance} label={formatDistanceTraveled(currentStopDistance)} now={currentStopDistance}></ProgressBar>
    </div>
  );
}

TripProgressBar.propTypes = {
  trip: PropTypes.object.isRequired,
  tripUpdates: PropTypes.any,
  vehiclePosition: PropTypes.object,
};

export default TripProgressBar;
