const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { login, register, getTeachers } = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');

router.get('/teachers', authenticate, getTeachers);

router.post('/login',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty()
  ],
  login
);

router.post('/register',
  authenticate,
  [
    body('name').notEmpty().trim(),
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 6 }),
    body('role').isIn(['teacher', 'admin'])
  ],
  register
);

module.exports = router;