const mapboxClient = require('../config/mapboxApi');

async function estimateTravel({ from, to, departureTime }) {
  if (!from || !Number.isFinite(from.lat) || !Number.isFinite(from.lng)) {
    throw new Error('Valid source location is required for travel estimate');
  }

  if (!to || !Number.isFinite(to.lat) || !Number.isFinite(to.lng)) {
    throw new Error('Valid destination location is required for travel estimate');
  }

  if (!process.env.MAPBOX_ACCESS_TOKEN) {
    const err = new Error('MAPBOX_ACCESS_TOKEN is required for real travel-time estimation');
    err.status = 500;
    throw err;
  }

  const matrix = await getMatrixEstimate({ from, to });
  const directions = await getDirectionsRoute({ from, to });

  const matrixDistanceMeters = matrix?.distanceMeters;
  const matrixDurationSeconds = matrix?.durationSeconds;
  const directionDistanceMeters = directions?.distanceMeters;
  const directionDurationSeconds = directions?.durationSeconds;

  const distanceMeters = Number.isFinite(matrixDistanceMeters) ? matrixDistanceMeters : directionDistanceMeters;
  const durationSeconds = Number.isFinite(matrixDurationSeconds) ? matrixDurationSeconds : directionDurationSeconds;

  if (!Number.isFinite(distanceMeters) || !Number.isFinite(durationSeconds)) {
    const err = new Error('Mapbox could not calculate travel distance and duration');
    err.status = 502;
    throw err;
  }

  const distanceInKm = Number((distanceMeters / 1000).toFixed(2));
  const durationInMinutes = Math.ceil(durationSeconds / 60);
  const trafficMultiplier = 1;
  const route = directions?.geometry || null;

  let trafficLevel = 'low';
  if (durationInMinutes > 60) trafficLevel = 'high';
  else if (durationInMinutes > 30) trafficLevel = 'medium';

  return {
    distanceInKm,
    durationInMinutes,
    trafficMultiplier,
    trafficLevel,
    route
  };
}

async function getMatrixEstimate({ from, to }) {
  try {
    const coordinates = `${from.lng},${from.lat};${to.lng},${to.lat}`;
    const { data } = await mapboxClient.get(`/directions-matrix/v1/mapbox/driving/${coordinates}`, {
      params: {
        access_token: process.env.MAPBOX_ACCESS_TOKEN,
        annotations: 'distance,duration'
      }
    });

    return {
      distanceMeters: data?.distances?.[0]?.[1],
      durationSeconds: data?.durations?.[0]?.[1]
    };
  } catch (error) {
    return null;
  }
}

async function getDirectionsRoute({ from, to }) {
  const coordinates = `${from.lng},${from.lat};${to.lng},${to.lat}`;
  const { data } = await mapboxClient.get(`/directions/v5/mapbox/driving/${coordinates}`, {
    params: {
      access_token: process.env.MAPBOX_ACCESS_TOKEN,
      alternatives: false,
      geometries: 'geojson',
      overview: 'full',
      steps: false
    }
  });

  const firstRoute = data?.routes?.[0];
  return {
    geometry: firstRoute?.geometry || null,
    distanceMeters: firstRoute?.distance,
    durationSeconds: firstRoute?.duration
  };
}

module.exports = { estimateTravel };
