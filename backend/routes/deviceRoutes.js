const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const {
  updateDeviceStatus,
  getAllDevices,
  getDeviceById
} = require('../controllers/deviceController');
const { authenticate, authenticateDevice } = require('../middleware/auth');

router.post('/update-status',
  authenticateDevice,
  [
    body('device_id').notEmpty(),
    body('battery').optional().isFloat({ min: 0, max: 100 }),
    body('solar_output').optional().isFloat({ min: 0 }),
    body('uptime').optional().isInt()
  ],
  updateDeviceStatus
);

router.get('/', authenticate, getAllDevices);
router.get('/:id', authenticate, getDeviceById);

module.exports = router;