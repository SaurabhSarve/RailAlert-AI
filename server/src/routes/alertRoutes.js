const express = require('express');
const {
  getAlerts,
  createAlert,
  cancelAlert,
  refreshAlert,
  testAlertNow,
  sendAlertNow,
  updateJourneyLocation
} = require('../controllers/alertController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', protect, getAlerts);
router.post('/', protect, createAlert);
router.patch('/:id/refresh', protect, refreshAlert);
router.patch('/:id/cancel', protect, cancelAlert);
router.post('/:id/test-send', protect, testAlertNow);
router.post('/:id/send-now', protect, sendAlertNow);
router.patch('/:id/location', protect, updateJourneyLocation);

module.exports = router;
