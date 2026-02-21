const axios = require('axios');

const ENDPOINT_CANDIDATES = [
  process.env.RAPIDAPI_PNR_ENDPOINT,
  '/getPNRStatus/{pnr}',
  '/getPNRStatus/:pnr',
  '/pnrStatus',
  '/api/v3/getPNRStatus',
  '/getPNRStatus'
].filter(Boolean);

const PARAM_CANDIDATES = [
  process.env.RAPIDAPI_PNR_PARAM,
  'pnr',
  'pnrNumber'
].filter(Boolean);

function buildProviderError(error) {
  const status = error.response?.status;
  const providerMessage =
    error.response?.data?.message ||
    error.response?.data?.error ||
    error.response?.statusText ||
    null;
  const err = new Error(
    providerMessage
      ? `PNR provider error: ${providerMessage}`
      : 'PNR provider unavailable. Check RAPIDAPI key/quota.'
  );
  err.status = status === 401 || status === 403 ? 502 : 503;
  return err;
}

function isMissingEndpointError(error) {
  const msg = String(error.response?.data?.message || '').toLowerCase();
  return error.response?.status === 404 || msg.includes('does not exist') || msg.includes('endpoint');
}

function resolvePnrTarget(pnr) {
  return {
    baseURL: process.env.RAPIDAPI_PNR_BASE_URL || process.env.RAILWAY_API_BASE_URL,
    host: process.env.RAPIDAPI_PNR_HOST || process.env.RAPIDAPI_HOST,
    key: process.env.RAPIDAPI_KEY,
    pnr
  };
}

function resolveEndpointPath(endpoint, pnr) {
  return endpoint.replace('{pnr}', pnr).replace(':pnr', pnr);
}

async function requestPnrWithFallback(pnr) {
  const target = resolvePnrTarget(pnr);
  let lastError;

  for (const endpoint of ENDPOINT_CANDIDATES) {
    const resolvedPath = resolveEndpointPath(endpoint, pnr);
    const hasPathPnr = resolvedPath.includes(pnr);

    if (hasPathPnr) {
      try {
        const response = await axios.get(`${target.baseURL}${resolvedPath}`, {
          headers: {
            'x-rapidapi-host': target.host,
            'x-rapidapi-key': target.key
          },
          timeout: 8000
        });
        return response.data;
      } catch (error) {
        lastError = error;
        if (!isMissingEndpointError(error)) {
          throw error;
        }
      }
    }

    for (const paramName of PARAM_CANDIDATES) {
      try {
        const response = await axios.get(`${target.baseURL}${resolvedPath}`, {
          params: { [paramName]: pnr },
          headers: {
            'x-rapidapi-host': target.host,
            'x-rapidapi-key': target.key
          },
          timeout: 8000
        });
        return response.data;
      } catch (error) {
        lastError = error;
        if (!isMissingEndpointError(error)) {
          throw error;
        }
      }
    }
  }

  throw lastError || new Error('PNR provider endpoint not reachable');
}

async function getPnrDetails(pnr) {
  if (!process.env.RAPIDAPI_KEY) {
    const err = new Error('RAPIDAPI_KEY is required for real PNR data');
    err.status = 500;
    throw err;
  }

  let data;
  try {
    data = await requestPnrWithFallback(pnr);
  } catch (error) {
    throw buildProviderError(error);
  }

  const ok = data?.success === true || data?.status === true;
  if (!ok) {
    const err = new Error('Invalid PNR number');
    err.status = 400;
    throw err;
  }

  const body = data.data || data.body || {};
  const trainNumber = String(
    body.train_number || body.trainNo || body.train_num || body.trainNumber || body.train_no || ''
  ).trim();
  const boardingStationCode = String(
    body.boarding_station_code ||
      body.boardingStationCode ||
      body.boarding_point ||
      body.from_station_code ||
      body.boardingPoint ||
      ''
  ).trim();
  const destinationStationCode = String(
    body.destination_station_code ||
      body.destinationStationCode ||
      body.to_station_code ||
      body.destination ||
      body.destinationStation ||
      ''
  ).trim();

  if (!trainNumber || !boardingStationCode || !destinationStationCode) {
    const err = new Error('PNR response missing mandatory fields');
    err.status = 502;
    throw err;
  }

  return {
    pnr: String(pnr),
    trainNumber,
    trainName: body.train_name || body.trainName || body.train || null,
    passengerStatus: body.booking_status || body.current_status || body.passengerStatus || 'CNF',
    boardingStationCode,
    destinationStationCode,
    dateOfJourney: body.date_of_journey || body.doj || body.dateOfJourney || null,
    raw: data
  };
}

async function getRawPnrStatus(pnr) {
  if (!process.env.RAPIDAPI_KEY) {
    const err = new Error('RAPIDAPI_KEY is required for raw PNR data');
    err.status = 500;
    throw err;
  }

  try {
    return await requestPnrWithFallback(pnr);
  } catch (error) {
    throw buildProviderError(error);
  }
}

module.exports = { getPnrDetails, getRawPnrStatus };
