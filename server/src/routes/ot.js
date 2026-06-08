const express = require('express');
const router  = express.Router();
const c = require('../controllers/otController');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);
router.get('/rooms',              c.getRooms);
router.get('/schedules',          c.getSchedules);
router.get('/stats',              c.getStats);
router.post('/schedules',         c.createSchedule);
router.patch('/schedules/:id/status', c.updateStatus);

module.exports = router;
