const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const {
  recordRFIDAttendance,
  recordFaceAttendance,
  syncOfflineAttendance,
  getStudentAttendance
} = require('../controllers/attendanceController');
const { authenticateDevice } = require('../middleware/auth');

// RFID attendance
router.post('/rfid',
  authenticateDevice,
  [
    body('uid').notEmpty().trim(),
    body('timestamp').optional().isISO8601(),
    body('device_id').notEmpty()
  ],
  recordRFIDAttendance
);

// Face recognition attendance - FIXED to accept student_id directly
router.post('/face',
  [
    body('student_id').notEmpty().withMessage('student_id is required'),
    body('confidence').isFloat({ min: 0, max: 100 }),
    body('timestamp').optional().isISO8601(),
    body('method').optional(),
    body('device_id').optional()
  ],
  recordFaceAttendance
);

// Offline sync
router.post('/sync',
  authenticateDevice,
  [
    body('logs').isArray(),
    body('device_id').notEmpty()
  ],
  syncOfflineAttendance
);

// Manual attendance (Teacher overrides)
router.post('/manual',
  [
    body('student_id').notEmpty(),
    body('status').isIn(['present', 'late', 'absent']),
    body('timestamp').optional()
  ],
  require('../controllers/attendanceController').markManualAttendance
);

// Get student attendance
router.get('/student/:id', getStudentAttendance);

// Mark absent (manual override)
router.post('/mark-absent', require('../controllers/attendanceController').markAbsent);

module.exports = router;