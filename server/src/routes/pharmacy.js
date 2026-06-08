const express = require('express');
const router  = express.Router();
const c = require('../controllers/pharmacyController');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);
router.get('/drugs',                  c.getDrugs);
router.get('/drugs/stats',            c.getDrugStats);
router.patch('/drugs/:id/stock',      c.updateStock);
router.get('/prescriptions',          c.getPrescriptions);
router.post('/prescriptions',         c.createPrescription);
router.post('/prescriptions/:id/dispense', c.dispensePrescription);

module.exports = router;
