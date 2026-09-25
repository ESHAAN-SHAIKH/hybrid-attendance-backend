const { validationResult } = require('express-validator');
const Student = require('../models/Student');

exports.getAllStudents = async (req, res) => {
  try {
    const students = await Student.find({ active: true }).select('-__v');
    res.json({ success: true, count: students.length, data: students });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch students' });
  }
};

exports.getClasses = async (req, res) => {
  try {
    // Aggregate unique classes
    const classes = await Student.distinct('class', { active: true });

    // For more details (like count of students per class), we can do an aggregation
    const classDetails = await Student.aggregate([
      { $match: { active: true } },
      {
        $group: {
          _id: '$class',
          studentCount: { $sum: 1 },
          students: { $push: { id: '$student_id', name: '$name' } }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.json({ success: true, count: classDetails.length, data: classDetails });
  } catch (err) {
    console.error('Fetch classes error:', err);
    res.status(500).json({ error: 'Failed to fetch classes' });
  }
};

exports.getStudentById = async (req, res) => {
  try {
    const student = await Student.findOne({ student_id: req.params.id, active: true });
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }
    res.json({ success: true, data: student });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch student' });
  }
};

exports.createStudent = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      student_id,
      name,
      class: studentClass,
      password,
      RFID_uid,
      face_encoding_id,
      parent_contact,
      email
    } = req.body;

    const studentData = {
      student_id,
      name,
      class: studentClass,
      RFID_uid,
      face_encoding_id,
      parent_contact,
      email
    };

    // Explicitly set password if provided
    if (password) {
      studentData.password_hash = password;
    }

    const student = await Student.create(studentData);
    res.status(201).json({ success: true, data: student });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ error: 'Student ID or RFID already exists' });
    }
    res.status(500).json({ error: 'Failed to create student' });
  }
};

exports.updateStudent = async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`[Update Debug] Received ID: "${id}"`); // Debug log

    // DEBUG: List all IDs in this DB
    const allIds = await Student.find({}, 'student_id');
    console.log('[Update Debug] All IDs in DB:', allIds.map(s => s.student_id));

    const {
      student_id: newStudentId, // Handle student_id update
      name,
      class: className,
      RFID_uid,
      face_encoding_id,
      parent_contact,
      email
    } = req.body;

    const student = await Student.findOne({ student_id: id });
    if (!student) {
      console.log(`[Update Debug] Student not found with ID: "${id}"`); // Debug log
      return res.status(404).json({ error: 'Student not found' });
    }

    // Handle Student ID change with cascade
    if (newStudentId && newStudentId !== id) {
      // Check if new ID already exists
      const existing = await Student.findOne({ student_id: newStudentId });
      if (existing) {
        return res.status(400).json({ error: 'New Student ID already exists' });
      }

      // 1. Update Attendance records first (ForeignKey cascade)
      const Attendance = require('../models/Attendance');
      await Attendance.updateMany(
        { student_id: id },
        { $set: { student_id: newStudentId } }
      );

      // 2. Update the student's ID
      student.student_id = newStudentId;
    }

    if (name) student.name = name;
    if (className) student.class = className;
    if (RFID_uid) student.RFID_uid = RFID_uid;
    // face_encoding_id can be updated, but usually handled by specific device endpoints
    if (face_encoding_id) student.face_encoding_id = face_encoding_id;
    if (parent_contact) student.parent_contact = parent_contact;
    if (email) student.email = email;
    if (req.body.password && req.body.password.trim() !== '') {
      student.password_hash = req.body.password;
    }

    await student.save();

    res.json({
      success: true,
      data: student,
      message: newStudentId && newStudentId !== id
        ? 'Student ID updated and attendance records migrated'
        : 'Student updated successfully'
    });
  } catch (err) {
    // Handle unique email/RFID error
    if (err.code === 11000) {
      console.log('[Update Debug] Duplicate Error:', JSON.stringify(err, null, 2)); // Debug Log
      const field = Object.keys(err.keyPattern)[0];
      return res.status(400).json({ error: `${field} already exists` });
    }
    console.error('Update student error:', err);
    res.status(500).json({ error: 'Failed to update student' });
  }
};

exports.deleteStudent = async (req, res) => {
  try {
    const student = await Student.findOneAndUpdate(
      { student_id: req.params.id },
      { active: false },
      { new: true }
    );
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }
    res.json({ success: true, message: 'Student deactivated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete student' });
  }
};

exports.updateStudentPassword = async (req, res) => {
  try {
    const { password } = req.body;
    if (!password || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const student = await Student.findOne({ student_id: req.params.id });
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    student.password_hash = password; // Will be hashed by pre-save hook
    await student.save();

    res.json({ success: true, message: 'Password updated successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update password' });
  }
};