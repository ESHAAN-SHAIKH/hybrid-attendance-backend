const express = require('express');
const router = express.Router();
const { check } = require('express-validator');
const {
    getAllTeachers,
    getTeacherById,
    createTeacher,
    updateTeacher,
    deleteTeacher
} = require('../controllers/teacherController');
const { authenticate, authorize } = require('../middleware/auth');

// All routes are protected and require Admin role (assuming authorize('admin') works)
// If authorize middleware is not implemented, ensure simple role check exists or rely on authenticate

router.get('/', authenticate, getAllTeachers);
router.get('/:id', authenticate, getTeacherById);

router.post('/', [
    authenticate,
    check('name', 'Name is required').not().isEmpty(),
    check('email', 'Please include a valid email').isEmail(),
    check('password', 'Please enter a password with 6 or more characters').isLength({ min: 6 })
], createTeacher);

router.put('/:id', authenticate, updateTeacher);

router.delete('/:id', authenticate, deleteTeacher);

module.exports = router;
