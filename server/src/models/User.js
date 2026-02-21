const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    password: { type: String, required: true },
    homeLocation: {
      lat: Number,
      lng: Number,
      label: String
    },
    notificationPreference: {
      type: String,
      enum: ['push', 'sms', 'email', 'both', 'all'],
      default: 'push'
    },
    pnr: String,
    trainNumber: String
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
