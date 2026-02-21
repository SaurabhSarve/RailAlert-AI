const { getPnrDetails, getRawPnrStatus } = require('../services/pnrService');
const { getTrainSchedule } = require('../services/scheduleService');
const { getLiveStatus } = require('../services/liveStatusService');
const { getStationByCode } = require('../services/stationService');
const { estimateTravel } = require('../services/distanceService');
const { buildDeparturePlan } = require('../services/smartEngineService');

function hasCoords(loc) {
  return Boolean(loc) && Number.isFinite(loc.lat) && Number.isFinite(loc.lng);
}

function resolveFallbackDepartureIso(dateOfJourney) {
  if (!dateOfJourney) return new Date().toISOString();

  const raw = String(dateOfJourney);
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString();

  const forceAm = String(process.env.PNR_FALLBACK_FORCE_AM || 'false').toLowerCase() === 'true';
  const hasPmInRaw = /\bPM\b/i.test(raw);

  if (forceAm && hasPmInRaw) {
    parsed.setHours(Math.max(0, parsed.getHours() - 12));
  }

  return parsed.toISOString();
}

exports.getTrainFromPnr = async (req, res) => {
  try {
    const pnr = req.params.pnr || req.body?.pnr;
    const rawLocation = req.body?.userLocation || req.query || {};
    const hasLocationInput =
      rawLocation.lat !== undefined ||
      rawLocation.lng !== undefined ||
      req.user?.homeLocation?.lat !== undefined ||
      req.user?.homeLocation?.lng !== undefined;

    if (!hasLocationInput) {
      return res.status(400).json({
        message: 'Real-time travel estimate requires user location (lat,lng) or saved homeLocation'
      });
    }

    const userLocation = {
      lat: Number(rawLocation.lat ?? req.user?.homeLocation?.lat),
      lng: Number(rawLocation.lng ?? req.user?.homeLocation?.lng)
    };

    if (!pnr) {
      return res.status(400).json({ message: 'PNR is required' });
    }
    if (!/^\d{10}$/.test(String(pnr))) {
      return res.status(400).json({ message: 'PNR must be a 10-digit number' });
    }

    const pnrDetails = await getPnrDetails(pnr);
    let schedule;
    try {
      schedule = await getTrainSchedule(pnrDetails.trainNumber, pnrDetails.dateOfJourney);
    } catch (error) {
      schedule = {
        trainNumber: pnrDetails.trainNumber,
        trainName: pnrDetails.trainName || `Train ${pnrDetails.trainNumber}`,
        fromStation: {
          code: pnrDetails.boardingStationCode,
          name: pnrDetails.boardingStationCode
        },
        toStation: {
          code: pnrDetails.destinationStationCode,
          name: pnrDetails.destinationStationCode
        },
        departureTime: resolveFallbackDepartureIso(pnrDetails.dateOfJourney),
        arrivalTime: null,
        platform: ''
      };
    }

    let liveStatus;
    try {
      liveStatus = await getLiveStatus(pnrDetails.trainNumber);
    } catch (error) {
      liveStatus = {
        runningStatus: 'Status Unavailable',
        delayMinutes: 0,
        updatedDepartureTime: null
      };
    }
    const stationFromSchedule = hasCoords(schedule?.fromStation?.location)
      ? {
          code: pnrDetails.boardingStationCode,
          name: schedule?.fromStation?.name || pnrDetails.boardingStationCode,
          location: schedule.fromStation.location
        }
      : null;
    const station =
      stationFromSchedule ||
      (await getStationByCode(pnrDetails.boardingStationCode, schedule?.fromStation?.name));

    const destinationFromSchedule = hasCoords(schedule?.toStation?.location)
      ? {
          code: pnrDetails.destinationStationCode,
          name: schedule?.toStation?.name || pnrDetails.destinationStationCode,
          location: schedule.toStation.location
        }
      : null;
    const destinationStation =
      destinationFromSchedule ||
      (await getStationByCode(pnrDetails.destinationStationCode, schedule?.toStation?.name, {
        proximity: station.location
      }));

    const travel = await estimateTravel({
      from: userLocation,
      to: station.location,
      departureTime: schedule.departureTime
    });
    let trainRoute = null;
    try {
      trainRoute = await estimateTravel({
        from: station.location,
        to: destinationStation.location,
        departureTime: schedule.departureTime
      });
    } catch (error) {
      trainRoute = null;
    }

    const plan = buildDeparturePlan({
      departureTime: liveStatus.updatedDepartureTime || schedule.departureTime,
      travelMinutes: travel.durationInMinutes,
      trafficMultiplier: travel.trafficMultiplier,
      bufferMinutes: Number(req.body?.bufferMinutes || process.env.DEFAULT_BUFFER_MINUTES || 20)
    });

    return res.json({
      pnr,
      trainNumber: pnrDetails.trainNumber,
      trainName: schedule.trainName,
      from: station.name,
      stationLocation: station.location,
      destinationStation: {
        code: destinationStation.code,
        name: destinationStation.name,
        location: destinationStation.location
      },
      userLocation,
      to: destinationStation.name || schedule.toStation.name,
      departureTime: schedule.departureTime,
      updatedDepartureTime: liveStatus.updatedDepartureTime,
      delayMinutes: liveStatus.delayMinutes,
      distanceKm: travel.distanceInKm,
      estimatedTravelMinutes: travel.durationInMinutes,
      trafficLevel: travel.trafficLevel,
      routeGeometry: travel.route,
      userToStationRouteGeometry: travel.route,
      trainRouteGeometry: trainRoute?.route || null,
      recommendedLeaveAt: plan.recommendedLeaveAt,
      minutesLeftToLeave: plan.minutesLeftToLeave,
      canCatchTrain: plan.canCatchTrain
    });
  } catch (error) {
    return res.status(error.status || 500).json({
      message: error.message,
      source: 'getTrainFromPnr'
    });
  }
};

exports.getTrainDetails = async (req, res) => {
  try {
    const { trainNumber } = req.params;
    if (!trainNumber) {
      return res.status(400).json({ message: 'trainNumber is required' });
    }

    const [schedule, liveStatus] = await Promise.all([
      getTrainSchedule(trainNumber),
      getLiveStatus(trainNumber)
    ]);

    return res.json({
      trainNumber,
      schedule,
      liveStatus
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

exports.getRawPnr = async (req, res) => {
  try {
    const { pnr } = req.params;
    if (!pnr) {
      return res.status(400).json({ error: 'PNR is required' });
    }
    if (!/^\d{10}$/.test(String(pnr))) {
      return res.status(400).json({ error: 'PNR must be a 10-digit number' });
    }

    const data = await getRawPnrStatus(pnr);
    if (!data?.success) {
      return res.status(400).json({ err: 'Invalid Number' });
    }

    return res.json(data);
  } catch (error) {
    return res.status(error.status || 500).json({ error: error.message });
  }
};
