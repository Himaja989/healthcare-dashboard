const express = require('express');
const router  = express.Router();
const c = require('../controllers/billingController');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);
router.get('/',         c.getAll);
router.get('/stats',    c.getStats);
router.post('/',        c.create);
router.patch('/:id/pay', c.markPaid);

module.exports = router;
