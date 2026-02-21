const mongoose = require('mongoose');

const trainSchema = new mongoose.Schema(
  {
    trainNumber: { type: String, required: true, index: true },
    trainName: { type: String, required: true },
    fromStation: {
      code: String,
      name: String,
      lat: Number,
      lng: Number
    },
    toStation: {
      code: String,
      name: String,
      lat: Number,
      lng: Number
    },
    departureTime: Date,
    arrivalTime: Date,
    platform: String,
    delayMinutes: { type: Number, default: 0 },
    source: { type: String, default: 'rapidapi' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Train', trainSchema);
