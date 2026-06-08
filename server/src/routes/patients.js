const express = require('express');
const router = express.Router();
const patientsController = require('../controllers/patientsController');
const { authenticate } = require('../middleware/auth');
const { query } = require('../db');

router.use(authenticate);

router.get('/',        patientsController.getAll);
router.get('/stats',   patientsController.getStats);
router.post('/',       patientsController.create);
router.get('/:id',          patientsController.getOne);
router.patch('/:id/discharge', patientsController.discharge);

module.exports = router;
