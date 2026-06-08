const express = require('express');
const router  = express.Router();
const c = require('../controllers/labController');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);
router.get('/catalog',           c.getCatalog);
router.get('/orders',            c.getOrders);
router.get('/orders/stats',      c.getStats);
router.get('/orders/:id',        c.getOrderById);
router.post('/orders',           c.createOrder);
router.post('/orders/:id/results', c.enterResults);
router.patch('/orders/:id/status', c.updateStatus);

module.exports = router;
