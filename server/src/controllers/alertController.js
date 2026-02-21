const Alert = require('../models/Alert');
const { getPnrDetails } = require('../services/pnrService');
const { getTrainSchedule } = require('../services/scheduleService');
const { getLiveStatus } = require('../services/liveStatusService');
const { getStationByCode } = require('../services/stationService');
const { estimateTravel } = require('../services/distanceService');
const { buildDeparturePlan } = require('../services/smartEngineService');
const { sendNotification } = require('../config/notification');
const { getArrivalSnapshot, buildArrivalMessage } = require('../services/arrivalAlertService');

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

async function sendByPreference({ preference, user, title, message, metadata }) {
  if (preference === 'all') {
    return Promise.all([
      sendNotification({ channel: 'sms', to: user.phone, title, message, metadata }),
      sendNotification({ channel: 'email', to: user.email, title, message, metadata }),
      sendNotification({
        channel: 'push',
        to: user._id?.toString() || user.email,
        title,
        message,
        metadata
      })
    ]);
  }

  if (preference === 'both') {
    return Promise.all([
      sendNotification({ channel: 'sms', to: user.phone, title, message, metadata }),
      sendNotification({
        channel: 'push',
        to: user._id?.toString() || user.email,
        title,
        message,
        metadata
      })
    ]);
  }

  if (preference === 'email') {
    return [await sendNotification({ channel: 'email', to: user.email, title, message, metadata })];
  }

  if (preference === 'sms') {
    return [await sendNotification({ channel: 'sms', to: user.phone, title, message, metadata })];
  }

  return [
    await sendNotification({
      channel: 'push',
      to: user._id?.toString() || user.email,
      title,
      message,
      metadata
    })
  ];
}

exports.getAlerts = async (req, res) => {
  try {
    const alerts = await Alert.find({ userId: req.user._id }).sort({ createdAt: -1 });
    return res.json(alerts);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

exports.createAlert = async (req, res) => {
  try {
    const { pnr, userLocation, bufferMinutes } = req.body;

    if (!pnr) {
      return res.status(400).json({ message: 'PNR is required' });
    }

    const location = userLocation || req.user.homeLocation;
    if (!location || typeof location.lat !== 'number' || typeof location.lng !== 'number') {
      return res.status(400).json({ message: 'Valid userLocation is required' });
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

    const travel = await estimateTravel({
      from: location,
      to: station.location,
      departureTime: schedule.departureTime
    });

    const plan = buildDeparturePlan({
      departureTime: liveStatus.updatedDepartureTime || schedule.departureTime,
      travelMinutes: travel.durationInMinutes,
      trafficMultiplier: travel.trafficMultiplier,
      bufferMinutes: Number(bufferMinutes || process.env.DEFAULT_BUFFER_MINUTES || 20)
    });

    const alert = await Alert.create({
      userId: req.user._id,
      pnr,
      trainNumber: pnrDetails.trainNumber,
      stationName: station.name,
      stationLocation: station.location,
      userLocation: location,
      departureTime: liveStatus.updatedDepartureTime || schedule.departureTime,
      estimatedTravelMinutes: travel.durationInMinutes,
      bufferMinutes: plan.bufferMinutes,
      recommendedLeaveAt: plan.recommendedLeaveAt,
      message: `Train ${pnrDetails.trainNumber}: current travel time is ${travel.durationInMinutes} min (${travel.distanceInKm} km). Leave by ${new Date(
        plan.recommendedLeaveAt
      ).toLocaleTimeString()}.`
    });

    if (plan.minutesLeftToLeave <= 10) {
      const preference = req.user.notificationPreference || 'push';
      await sendByPreference({
        preference,
        user: req.user,
        title: 'Train departure alert',
        message: alert.message,
        metadata: { alertId: alert._id.toString(), urgency: 'high' }
      });
    }

    return res.status(201).json(alert);
  } catch (error) {
    return res.status(error.status || 500).json({ message: error.message });
  }
};

exports.cancelAlert = async (req, res) => {
  try {
    const alert = await Alert.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { status: 'cancelled' },
      { new: true }
    );

    if (!alert) {
      return res.status(404).json({ message: 'Alert not found' });
    }

    return res.json({ message: 'Alert cancelled', alert });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

exports.refreshAlert = async (req, res) => {
  try {
    const alert = await Alert.findOne({ _id: req.params.id, userId: req.user._id });
    if (!alert) {
      return res.status(404).json({ message: 'Alert not found' });
    }

    const liveStatus = await getLiveStatus(alert.trainNumber);
    const newPlan = buildDeparturePlan({
      departureTime: liveStatus.updatedDepartureTime || alert.departureTime,
      travelMinutes: alert.estimatedTravelMinutes,
      trafficMultiplier: 1,
      bufferMinutes: alert.bufferMinutes
    });

    alert.departureTime = liveStatus.updatedDepartureTime || alert.departureTime;
    alert.recommendedLeaveAt = newPlan.recommendedLeaveAt;
    alert.message = `Updated: leave by ${new Date(newPlan.recommendedLeaveAt).toLocaleTimeString()} for train ${alert.trainNumber}`;
    await alert.save();

    return res.json(alert);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

exports.testAlertNow = async (req, res) => {
  try {
    const alert = await Alert.findOne({ _id: req.params.id, userId: req.user._id });
    if (!alert) {
      return res.status(404).json({ message: 'Alert not found' });
    }

    const preference = req.user.notificationPreference || 'push';
    const testMessage = `TEST ALERT: Leave by ${new Date(alert.recommendedLeaveAt).toLocaleTimeString()} for train ${alert.trainNumber}`;
    const metadata = { alertId: alert._id.toString(), mode: 'test' };

    const results = await sendByPreference({
      preference,
      user: req.user,
      title: 'Train departure alert (TEST)',
      message: testMessage,
      metadata
    });

    alert.lastNotificationAt = new Date();
    await alert.save();

    return res.json({
      message: 'Test alert sent',
      alertId: alert._id,
      results
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

exports.sendAlertNow = async (req, res) => {
  try {
    const alert = await Alert.findOne({ _id: req.params.id, userId: req.user._id });
    if (!alert) {
      return res.status(404).json({ message: 'Alert not found' });
    }

    const { lat, lng } = req.body || {};
    let currentLocationOverride = null;
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      currentLocationOverride = { lat: Number(lat), lng: Number(lng) };
      alert.liveUserLocation = {
        lat: currentLocationOverride.lat,
        lng: currentLocationOverride.lng,
        updatedAt: new Date()
      };
    }
    if (!currentLocationOverride) {
      return res.status(400).json({
        message: 'Current location is required to send real alert accurately. Enable location and retry.'
      });
    }

    const snapshot = await getArrivalSnapshot(alert, new Date(), currentLocationOverride);
    const dynamicMessage = buildArrivalMessage({ alert, snapshot });

    const preference = req.user.notificationPreference || 'push';
    const results = await sendByPreference({
      preference,
      user: req.user,
      title: 'Train departure alert',
      message: dynamicMessage,
      metadata: {
        alertId: alert._id.toString(),
        mode: 'manual',
        travelMinutes: snapshot?.travelMinutes,
        distanceKm: snapshot?.distanceKm
      }
    });

    alert.lastNotificationAt = new Date();
    await alert.save();

    return res.json({
      message: 'Alert sent',
      alertId: alert._id,
      results
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

exports.updateJourneyLocation = async (req, res) => {
  try {
    const alert = await Alert.findOne({ _id: req.params.id, userId: req.user._id });
    if (!alert) {
      return res.status(404).json({ message: 'Alert not found' });
    }

    const { lat, lng, started } = req.body || {};
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({ message: 'lat and lng are required as numbers' });
    }

    alert.liveUserLocation = {
      lat: Number(lat),
      lng: Number(lng),
      updatedAt: new Date()
    };

    if (started !== undefined) {
      alert.isJourneyStarted = Boolean(started);
    } else {
      alert.isJourneyStarted = true;
    }

    await alert.save();
    return res.json({
      message: 'Journey location updated',
      alertId: alert._id,
      isJourneyStarted: alert.isJourneyStarted,
      liveUserLocation: alert.liveUserLocation
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};
