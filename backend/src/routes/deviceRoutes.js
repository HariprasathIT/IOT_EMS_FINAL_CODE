const express = require('express');
const router = express.Router();
const deviceController = require('../controllers/deviceController');

// ✅ CREATE
router.post('/add', deviceController.addDevice);

// ✅ LIST
router.get('/', deviceController.getAllDevices);
router.get('/status', deviceController.getDevicesStatus);
router.get('/active-ids', deviceController.getActiveDeviceIds);

// 🔥 SINGLE DEVICE (IMPORTANT)
router.get('/:id', deviceController.getSingleDeviceDetails);
// ✅ UPDATE / DELETE
router.put('/:id', deviceController.updateDevice);
router.delete('/:id', deviceController.deleteDevice);

// ✅ COMMAND
router.post('/send-command', deviceController.sendCommandToDevice);

module.exports = router;
