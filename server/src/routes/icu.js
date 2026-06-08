const express = require('express');
const router  = express.Router();
const c = require('../controllers/icuController');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);
router.get('/',                  c.getBeds);
router.get('/stats',             c.getStats);
router.post('/:id/assign',       c.assignBed);
router.post('/:id/release',      c.releaseBed);
router.patch('/:id/status',      c.updateBedStatus);

module.exports = router;
