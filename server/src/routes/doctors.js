const express = require('express');
const router = express.Router();
const doctorsController = require('../controllers/doctorsController');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

router.get('/', doctorsController.getAll);
router.get('/stats', doctorsController.getStats);
router.get('/:id', doctorsController.getOne);

module.exports = router;
