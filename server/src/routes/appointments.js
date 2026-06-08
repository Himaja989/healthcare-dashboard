const express = require('express');
const router = express.Router();
const appointmentsController = require('../controllers/appointmentsController');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

router.get('/',      appointmentsController.getAll);
router.get('/stats', appointmentsController.getStats);
router.post('/',     appointmentsController.create);

module.exports = router;
