const express = require('express');
const { getTrainFromPnr, getTrainDetails, getRawPnr } = require('../controllers/trainController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/pnr/:pnr', getTrainFromPnr);
router.post('/pnr', protect, getTrainFromPnr);
router.get('/raw/:pnr', getRawPnr);
router.get('/:trainNumber', protect, getTrainDetails);

module.exports = router;
