const express = require('express');
const router = express.Router();

const alertController = require('../controllers/alertController');

/*
============================
ROUTES
============================
*/

router.post('/temperature', alertController.setTemperature);
router.get('/devices', alertController.getDevices);
router.put('/device/:id', alertController.updateDevice);
router.post('/battery', alertController.setBattery);

module.exports = router;
