const express = require('express');
const router = express.Router();
const {
    getAssignmentsByClass,
    createAssignment,
    getAllAssignments
} = require('../controllers/assignmentController');
const { authenticate } = require('../middleware/auth');

// Public or Protected routes
router.get('/', authenticate, getAllAssignments);
router.get('/class/:className', authenticate, getAssignmentsByClass);
router.post('/', authenticate, createAssignment);

module.exports = router;
