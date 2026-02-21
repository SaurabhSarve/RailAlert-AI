const User = require('../models/User');

exports.updateLocation = async (req, res) => {
  try {
    const { lat, lng, label } = req.body;

    if (typeof lat !== 'number' || typeof lng !== 'number') {
      return res.status(400).json({ message: 'lat and lng must be numbers' });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { homeLocation: { lat, lng, label: label || '' } },
      { new: true }
    ).select('-password');

    return res.json({ message: 'Location updated', user });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

exports.updateNotificationSettings = async (req, res) => {
  try {
    const { phone, notificationPreference } = req.body;

    const updates = {};

    if (phone !== undefined) {
      if (typeof phone !== 'string' || !phone.trim()) {
        return res.status(400).json({ message: 'phone must be a non-empty string' });
      }
      updates.phone = phone.trim();
    }

    if (notificationPreference !== undefined) {
      const allowed = ['push', 'sms', 'email', 'both', 'all'];
      if (!allowed.includes(notificationPreference)) {
        return res
          .status(400)
          .json({ message: 'notificationPreference must be push, sms, email, both, or all' });
      }
      updates.notificationPreference = notificationPreference;
    }

    if (!Object.keys(updates).length) {
      return res.status(400).json({ message: 'Nothing to update' });
    }

    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true }).select('-password');
    return res.json({ message: 'Notification settings updated', user });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};
