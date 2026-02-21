const Alert = require('../models/Alert');
const { getLiveStatus } = require('../services/liveStatusService');
const { buildDeparturePlan } = require('../services/smartEngineService');
const { sendNotification } = require('../config/notification');
const { estimateTravel } = require('../services/distanceService');
const { getArrivalSnapshot, buildArrivalMessage } = require('../services/arrivalAlertService');

const MORNING_MILESTONES = [90, 60, 30, 15];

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

let schedulerRef;

async function processPendingAlerts() {
  const now = new Date();
  const windowStart = new Date(now.getTime() - 60 * 60 * 1000);
  const windowEnd = new Date(now.getTime() + 36 * 60 * 60 * 1000);
  const pendingAlerts = await Alert.find({
    status: { $in: ['pending', 'notified'] },
    departureTime: { $gte: windowStart, $lte: windowEnd }
  })
    .populate('userId', 'phone email notificationPreference')
    .limit(100);

  for (const alert of pendingAlerts) {
    const liveStatus = await getLiveStatus(alert.trainNumber);

    const plan = buildDeparturePlan({
      departureTime: liveStatus.updatedDepartureTime || alert.departureTime,
      travelMinutes: alert.estimatedTravelMinutes,
      trafficMultiplier: 1,
      bufferMinutes: alert.bufferMinutes
    });
    const departureMs = new Date(alert.departureTime).getTime();
    const minutesToDeparture = Math.floor((departureMs - now.getTime()) / 60000);
    const minutesToLeave = plan.minutesLeftToLeave;

    alert.departureTime = liveStatus.updatedDepartureTime || alert.departureTime;
    alert.recommendedLeaveAt = plan.recommendedLeaveAt;

    const user = alert.userId || {};
    const preference = user.notificationPreference || 'push';
    const baseMetadata = { alertId: alert._id.toString() };
    const arrivalSnapshot = await getArrivalSnapshot(alert, now).catch(() => null);

    // 1) One-day-before reminder (single send in a 30-minute window)
    if (!alert.preDayReminderSentAt && minutesToDeparture <= 1440 && minutesToDeparture > 1410) {
      await sendByPreference({
        preference,
        user,
        title: 'Train reminder for tomorrow',
        message: buildArrivalMessage({ alert, snapshot: arrivalSnapshot }),
        metadata: { ...baseMetadata, reminderType: 'day_before' }
      });
      alert.preDayReminderSentAt = new Date();
      alert.lastNotificationAt = new Date();
    }

    // 2) Morning reminders before leave time (up to 4 milestones)
    if (minutesToLeave > 0) {
      const sentMilestones = Array.isArray(alert.morningReminderMilestonesSent)
        ? alert.morningReminderMilestonesSent
        : [];
      const nextMilestone = MORNING_MILESTONES
        .slice()
        .reverse()
        .find((m) => minutesToLeave <= m && !sentMilestones.includes(String(m)));

      if (nextMilestone) {
        await sendByPreference({
          preference,
          user,
          title: 'Upcoming train departure',
          message: buildArrivalMessage({ alert, snapshot: arrivalSnapshot }),
          metadata: { ...baseMetadata, reminderType: 'morning', milestone: String(nextMilestone) }
        });
        alert.morningReminderMilestonesSent = [...sentMilestones, String(nextMilestone)];
        alert.lastNotificationAt = new Date();
      }
    }

    // 3) Final leave-now reminder window
    if (plan.minutesLeftToLeave <= 10 && (!alert.lastNotificationAt || now - alert.lastNotificationAt > 15 * 60 * 1000)) {
      const commonPayload = {
        title: 'Time to leave for train',
        message: buildArrivalMessage({ alert, snapshot: arrivalSnapshot }),
        metadata: { ...baseMetadata, reminderType: 'leave_now' }
      };

      await sendByPreference({
        preference,
        user,
        ...commonPayload
      });

      alert.lastNotificationAt = new Date();
      alert.status = plan.minutesLeftToLeave <= 0 ? 'notified' : alert.status;
    }

    // 4) If journey has started, check location every 5 minutes and push urgency alerts
    const liveLoc = alert.liveUserLocation || {};
    const hasLiveLocation = Number.isFinite(liveLoc.lat) && Number.isFinite(liveLoc.lng);
    if (alert.isJourneyStarted && hasLiveLocation && Number.isFinite(alert.stationLocation?.lat) && Number.isFinite(alert.stationLocation?.lng)) {
      const canSendUrgent =
        !alert.lastUrgentLocationAlertAt || now - alert.lastUrgentLocationAlertAt > 5 * 60 * 1000;

      if (canSendUrgent) {
        try {
          const travel = await estimateTravel({
            from: { lat: liveLoc.lat, lng: liveLoc.lng },
            to: { lat: alert.stationLocation.lat, lng: alert.stationLocation.lng },
            departureTime: alert.departureTime
          });

          const mustRush = minutesToDeparture <= travel.durationInMinutes + Math.max(5, alert.bufferMinutes);
          if (mustRush) {
            await sendByPreference({
              preference,
              user,
              title: 'Urgent: Reach station quickly',
              message: `Train ${alert.trainNumber} is approaching departure. Current travel time is about ${travel.durationInMinutes} minutes. Reach station as soon as possible.`,
              metadata: { ...baseMetadata, reminderType: 'urgent_location' }
            });
            alert.lastUrgentLocationAlertAt = new Date();
            alert.lastNotificationAt = new Date();
          }
        } catch (error) {
          // Ignore transient travel estimation failures during scheduler runs.
        }
      }
    }

    if (new Date(alert.departureTime).getTime() < now.getTime() - 30 * 60 * 1000) {
      alert.status = 'completed';
    }

    await alert.save();
  }
}

function startScheduler() {
  if (schedulerRef) return;

  schedulerRef = setInterval(async () => {
    try {
      await processPendingAlerts();
    } catch (error) {
      console.error('Scheduler error:', error.message);
    }
  }, Number(process.env.SCHEDULER_INTERVAL_MS || 60000));

  console.log('Alert scheduler started');
}

module.exports = { startScheduler, processPendingAlerts };
