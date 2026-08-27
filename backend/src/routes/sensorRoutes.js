const express = require('express');
const router = express.Router();

const {
  getDashboardGraph,
  getSingleDeviceGraph,
  getLatestSensorData,
} = require('../controllers/sensorController');

router.get('/dashboard', getDashboardGraph);
router.get('/device/:id', getSingleDeviceGraph);
router.get('/latest', getLatestSensorData);

module.exports = router;
