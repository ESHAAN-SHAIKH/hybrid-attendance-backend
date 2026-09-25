const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const {
  getAllStudents,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
  updateStudentPassword,
  getClasses
} = require('../controllers/studentController');
const { authenticate } = require('../middleware/auth');

router.get('/classes', authenticate, getClasses);

router.get('/', authenticate, getAllStudents);
router.get('/:id', authenticate, getStudentById);
router.post('/',
  authenticate,
  [
    body('student_id').notEmpty(),
    body('name').notEmpty().trim(),
    body('class').notEmpty(),
    body('RFID_uid').optional().trim(),
    body('face_encoding_id').optional().trim(),
    body('parent_contact').optional().trim(),
    body('email').optional().isEmail().normalizeEmail()
  ],
  createStudent
);
router.put('/:id', authenticate, updateStudent);
router.put('/:id/password', authenticate, updateStudentPassword);
router.delete('/:id', authenticate, deleteStudent);

module.exports = router;