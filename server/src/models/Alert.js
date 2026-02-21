const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    pnr: { type: String, required: true },
    trainNumber: { type: String, required: true },
    stationName: { type: String, required: true },
    stationLocation: {
      lat: Number,
      lng: Number
    },
    userLocation: {
      lat: Number,
      lng: Number
    },
    departureTime: { type: Date, required: true },
    estimatedTravelMinutes: { type: Number, required: true },
    bufferMinutes: { type: Number, default: 20 },
    recommendedLeaveAt: { type: Date, required: true },
    status: {
      type: String,
      enum: ['pending', 'notified', 'completed', 'cancelled'],
      default: 'pending'
    },
    lastNotificationAt: Date,
    message: String,
    preDayReminderSentAt: Date,
    morningReminderMilestonesSent: {
      type: [String],
      default: []
    },
    isJourneyStarted: {
      type: Boolean,
      default: false
    },
    liveUserLocation: {
      lat: Number,
      lng: Number,
      updatedAt: Date
    },
    lastUrgentLocationAlertAt: Date
  },
  { timestamps: true }
);

module.exports = mongoose.model('Alert', alertSchema);
