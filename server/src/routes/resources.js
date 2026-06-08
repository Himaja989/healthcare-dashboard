const express = require('express');
const router = express.Router();
const resourcesController = require('../controllers/resourcesController');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

router.get('/', resourcesController.getAll);
router.get('/summary', resourcesController.getSummary);

module.exports = router;
