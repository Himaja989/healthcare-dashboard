const express = require('express');
const router = express.Router();
const reportsController = require('../controllers/reportsController');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

router.get('/kpis', reportsController.getDashboardKPIs);
router.get('/flow', reportsController.getFlowMetrics);
router.get('/departments', reportsController.getDepartments);

module.exports = router;
