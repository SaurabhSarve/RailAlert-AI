const railwayClient = require('../config/railwayApi');

function parseStationLocation(src) {
  const lat = Number(src?.lat ?? src?.latitude);
  const lng = Number(src?.lng ?? src?.lon ?? src?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

function buildIsoFromDayAndMinute(day, minute, journeyDate) {
  const dayOffset = Math.max(1, Number(day) || 1) - 1;
  const minuteOfDay = Math.max(0, Number(minute) || 0);
  const base = journeyDate ? new Date(journeyDate) : new Date();
  base.setHours(0, 0, 0, 0);
  const result = new Date(base.getTime() + dayOffset * 24 * 60 * 60 * 1000 + minuteOfDay * 60 * 1000);
  return result.toISOString();
}

function parseScheduleBody(trainNumber, raw, journeyDate) {
  if (raw?.success === true && Array.isArray(raw?.data) && raw.data.length > 0) {
    const list = raw.data;
    const firstStop = list.find((item) => item && item.station_code) || list[0] || {};
    const lastStop =
      [...list].reverse().find((item) => item && item.station_code) || list[list.length - 1] || {};

    if (!firstStop.station_code || !lastStop.station_code) {
      const err = new Error('Schedule response missing mandatory fields');
      err.status = 502;
      throw err;
    }

    return {
      trainNumber: String(trainNumber),
      trainName: raw.train_name || raw.trainName || `Train ${trainNumber}`,
      fromStation: {
        code: firstStop.station_code,
        name: firstStop.station_name || null,
        location: parseStationLocation(firstStop)
      },
      toStation: {
        code: lastStop.station_code,
        name: lastStop.station_name || null,
        location: parseStationLocation(lastStop)
      },
      departureTime: buildIsoFromDayAndMinute(firstStop.day, firstStop.std_min, journeyDate),
      arrivalTime: buildIsoFromDayAndMinute(lastStop.day, lastStop.std_min, journeyDate),
      platform: String(firstStop.platform_number || '')
    };
  }

  const body = raw?.data || raw || {};
  const route =
    body.route ||
    body.stations ||
    body.train_route ||
    body.schedule ||
    [];
  const list = Array.isArray(route) ? route : [];

  const firstStop = list[0] || {};
  const lastStop = list[list.length - 1] || {};

  const trainName = body.train_name || body.trainName || body.name || `Train ${trainNumber}`;
  const fromStation = {
    code:
      body.from_station_code ||
      body.source ||
      firstStop.station_code ||
      firstStop.code ||
      null,
    name:
      body.from_station_name ||
      body.source_name ||
      firstStop.station_name ||
      firstStop.name ||
      null,
    location: parseStationLocation(firstStop)
  };
  const toStation = {
    code:
      body.to_station_code ||
      body.destination ||
      lastStop.station_code ||
      lastStop.code ||
      null,
    name:
      body.to_station_name ||
      body.destination_name ||
      lastStop.station_name ||
      lastStop.name ||
      null,
    location: parseStationLocation(lastStop)
  };

  const departureRaw =
    body.departure_time ||
    body.departureTime ||
    body.scheduled_departure ||
    firstStop.departure_time ||
    firstStop.departure ||
    null;

  const arrivalRaw =
    body.arrival_time ||
    body.arrivalTime ||
    body.scheduled_arrival ||
    lastStop.arrival_time ||
    lastStop.arrival ||
    null;

  if (!fromStation.code || !toStation.code || !departureRaw) {
    const err = new Error('Schedule response missing mandatory fields');
    err.status = 502;
    throw err;
  }

  return {
    trainNumber: String(trainNumber),
    trainName,
    fromStation,
    toStation,
    departureTime: new Date(departureRaw).toISOString(),
    arrivalTime: arrivalRaw ? new Date(arrivalRaw).toISOString() : null,
    platform: String(body.platform || body.platform_number || firstStop.platform || '')
  };
}

async function getTrainSchedule(trainNumber, journeyDate) {
  if (!process.env.RAPIDAPI_KEY) {
    const err = new Error('RAPIDAPI_KEY is required for real schedule data');
    err.status = 500;
    throw err;
  }

  const endpoint = process.env.RAPIDAPI_SCHEDULE_ENDPOINT || '/trainSchedule';
  const primaryParam = process.env.RAPIDAPI_SCHEDULE_PARAM || 'trainNo';

  try {
    const response = await railwayClient.get(endpoint, {
      params: { [primaryParam]: trainNumber }
    });
    const invalidByProvider = response?.data?.success === false;
    if (!invalidByProvider) {
      return parseScheduleBody(trainNumber, response.data, journeyDate);
    }

    if (primaryParam !== 'trainNumber') {
      const retry = await railwayClient.get(endpoint, {
        params: { trainNumber: trainNumber }
      });
      return parseScheduleBody(trainNumber, retry.data, journeyDate);
    }

    return parseScheduleBody(trainNumber, response.data, journeyDate);
  } catch (error) {
    if (error.status) throw error;
    const err = new Error('Train schedule provider unavailable');
    err.status = error.response?.status === 401 || error.response?.status === 403 ? 502 : 503;
    throw err;
  }
}

module.exports = { getTrainSchedule };
