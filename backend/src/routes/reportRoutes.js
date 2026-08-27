const express = require('express');
const router = express.Router();

const {
  getReportsList,
  createReport,
  downloadReport,
} = require('../controllers/reportController');

router.get('/', getReportsList);
router.post('/create', createReport);
router.get('/download/:id/:type', downloadReport);

module.exports = router;
