const express = require('express');

const {
  getDeviceAnalytics,
  getDashboardAnalytics,
  getTodayAverage,
  getWeeklyAverages,
  getLast24HoursData,
  getLast5DaysAllDevices,
  getAverageByType,
  getWeeklyTrend,
} = require('../controllers/analyticsController');

const router = express.Router();

router.get('/dashboard', getDashboardAnalytics);

router.get('/device/:id', getDeviceAnalytics);

router.get('/today', getTodayAverage);

router.get('/weekly', getWeeklyAverages);

router.get('/weekly-trend', getWeeklyTrend); // add this

router.get('/last24hours', getLast24HoursData);

router.get('/last5days', getLast5DaysAllDevices);

router.get('/average', getAverageByType);

module.exports = router;
