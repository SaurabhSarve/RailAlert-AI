const { estimateTravel } = require('./distanceService');

const LIVE_LOCATION_MAX_AGE_MINUTES = Number(process.env.LIVE_LOCATION_MAX_AGE_MINUTES || 10);

function hasCoords(loc) {
  return Boolean(loc) && Number.isFinite(loc.lat) && Number.isFinite(loc.lng);
}

function pickCurrentLocation(alert, overrideLocation) {
  if (hasCoords(overrideLocation)) return overrideLocation;
  if (hasCoords(alert?.liveUserLocation)) {
    const updatedAt = new Date(alert.liveUserLocation.updatedAt).getTime();
    const now = Date.now();
    const maxAgeMs = LIVE_LOCATION_MAX_AGE_MINUTES * 60 * 1000;
    if (Number.isFinite(updatedAt) && now - updatedAt <= maxAgeMs) {
      return alert.liveUserLocation;
    }
  }
  if (hasCoords(alert?.userLocation)) return alert.userLocation;
  return null;
}

async function getArrivalSnapshot(alert, now = new Date(), overrideLocation = null) {
  const currentLocation = pickCurrentLocation(alert, overrideLocation);
  if (!hasCoords(currentLocation) || !hasCoords(alert?.stationLocation)) {
    return null;
  }

  const travel = await estimateTravel({
    from: { lat: Number(currentLocation.lat), lng: Number(currentLocation.lng) },
    to: { lat: Number(alert.stationLocation.lat), lng: Number(alert.stationLocation.lng) },
    departureTime: alert.departureTime || now.toISOString()
  });

  const eta = new Date(now.getTime() + travel.durationInMinutes * 60 * 1000);
  const departureTs = new Date(alert.departureTime).getTime();
  const minutesToDeparture = Number.isFinite(departureTs)
    ? Math.floor((departureTs - now.getTime()) / 60000)
    : null;

  return {
    travelMinutes: travel.durationInMinutes,
    distanceKm: travel.distanceInKm,
    expectedArrivalTime: eta.toISOString(),
    minutesToDeparture
  };
}

function buildArrivalMessage({ alert, snapshot }) {
  if (!snapshot) {
    return (
      alert.message ||
      `Train ${alert.trainNumber}: leave by ${new Date(alert.recommendedLeaveAt).toLocaleTimeString()}`
    );
  }

  const expectedArrival = new Date(snapshot.expectedArrivalTime).toLocaleTimeString();
  const minutesToDepartureText =
    snapshot.minutesToDeparture === null
      ? 'unknown'
      : `${snapshot.minutesToDeparture} min`;

  return `Train ${alert.trainNumber}: current travel time to ${alert.stationName} is ${snapshot.travelMinutes} min (${snapshot.distanceKm} km). If you leave now, expected arrival is ${expectedArrival}. Train departure in ${minutesToDepartureText}.`;
}

module.exports = { getArrivalSnapshot, buildArrivalMessage };
