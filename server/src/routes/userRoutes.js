const express = require('express');
const { updateLocation, updateNotificationSettings } = require('../controllers/locationController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.patch('/location', protect, updateLocation);
router.patch('/notifications', protect, updateNotificationSettings);

module.exports = router;
