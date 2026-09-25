const express = require('express');
const router = express.Router();
const {
  getDailyReport,
  getStudentReport,
  getDashboardStats,
  getAttendanceTrends
} = require('../controllers/reportController');
const { authenticate } = require('../middleware/auth');
const User = require('../models/User'); // Required for stats

router.get('/stats', authenticate, getDashboardStats);
router.get('/trends', authenticate, getAttendanceTrends);

router.get('/daily', authenticate, getDailyReport);
router.get('/student/:id', authenticate, getStudentReport);

module.exports = router;