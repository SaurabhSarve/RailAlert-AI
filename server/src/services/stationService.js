const mapboxClient = require('../config/mapboxApi');

const STATION_CODE_OVERRIDES = {
  NGP: { name: 'Nagpur', location: { lat: 21.1458, lng: 79.0882 } },
  BD: { name: 'Badnera Junction', location: { lat: 20.8585, lng: 77.7317 } },
  BDU: { name: 'Badnera Junction', location: { lat: 20.8585, lng: 77.7317 } },
  CSTM: { name: 'Mumbai CSMT', location: { lat: 18.9398, lng: 72.8355 } },
  CSMT: { name: 'Mumbai CSMT', location: { lat: 18.9398, lng: 72.8355 } }
};

function looksLikeStationCode(value) {
  const text = String(value || '').trim();
  return /^[A-Z0-9]{2,5}$/.test(text);
}

async function getStationByCode(code, stationNameHint, options = {}) {
  if (!process.env.MAPBOX_ACCESS_TOKEN) {
    const err = new Error('MAPBOX_ACCESS_TOKEN is required for real station location');
    err.status = 500;
    throw err;
  }

  const hint = String(stationNameHint || '').trim();
  const normalizedCode = String(code || '').trim();
  const knownStation = STATION_CODE_OVERRIDES[normalizedCode.toUpperCase()];
  if (knownStation) {
    return {
      code: normalizedCode || null,
      name: !looksLikeStationCode(hint) && hint ? hint : knownStation.name,
      location: knownStation.location
    };
  }

  const useHint = hint && !looksLikeStationCode(hint);
  const searchTerm = useHint ? hint : `${normalizedCode} railway station`;
  const proximity =
    Number.isFinite(options?.proximity?.lat) && Number.isFinite(options?.proximity?.lng)
      ? `${options.proximity.lng},${options.proximity.lat}`
      : undefined;

  const { data } = await mapboxClient.get(
    `/geocoding/v5/mapbox.places/${encodeURIComponent(searchTerm)}.json`,
    {
      params: {
        country: 'in',
        limit: 1,
        types: 'place,locality,neighborhood,address,poi',
        ...(proximity ? { proximity } : {}),
        access_token: process.env.MAPBOX_ACCESS_TOKEN
      }
    }
  );

  const first = data?.features?.[0];
  const [lng, lat] = first?.center || [];
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    const err = new Error(`Failed to geocode station: ${searchTerm}`);
    err.status = 502;
    throw err;
  }

  return {
    code: code || null,
    name: stationNameHint || first?.place_name || String(code || 'Unknown Station'),
    location: {
      lat: Number(lat),
      lng: Number(lng)
    }
  };
}

module.exports = { getStationByCode };
