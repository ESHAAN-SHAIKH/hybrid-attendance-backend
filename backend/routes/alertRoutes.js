const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const {
  createAlert,
  getAlerts,
  resolveAlert
} = require('../controllers/alertController');
const { authenticate, authenticateDevice } = require('../middleware/auth');

router.post('/',
  authenticateDevice,
  [
    body('alert_type').isIn([
      'LOW_SOLAR', 
      'TAMPER', 
      'UNKNOWN_RFID', 
      'CAMERA_BLOCKED', 
      'LOW_BATTERY', 
      'DEVICE_OFFLINE',
      'SMOKE_DETECTED'
    ]),
    body('device_id').notEmpty(),
    body('details').notEmpty(),
    body('severity').optional().isIn(['low', 'medium', 'high', 'critical']),
    body('smoke_value').optional().isInt({ min: 0 })
  ],
  createAlert
);

router.get('/', authenticate, getAlerts);
router.put('/:id/resolve', authenticate, resolveAlert);

module.exports = router;