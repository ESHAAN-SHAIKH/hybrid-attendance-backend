const { validationResult } = require('express-validator');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const generateToken = (user) => {
  return jwt.sign(
    { id: user._id || user.student_id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE }
  );
};

exports.login = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email: rawEmail, password, role } = req.body;
    const email = rawEmail ? rawEmail.trim() : '';

    let user;
    let isStudent = false;

    // If role is explicitly 'student' or if we can't find a teacher/admin
    if (role === 'student') {
      const Student = require('../models/Student');
      // Try finding by student_id first, then email
      user = await Student.findOne({
        $or: [{ student_id: email }, { email: email }],
        active: true
      });
      isStudent = true;
    } else {
      user = await User.findOne({ email, active: true });
    }

    // If not found as teacher/admin, and no role specified, try student
    if (!user && !role) {
      const Student = require('../models/Student');
      user = await Student.findOne({
        $or: [{ student_id: email }, { email: email }],
        active: true
      });
      if (user) isStudent = true;
    }

    console.log(`[Login Debug] Attempt for: ${email}, Role: ${role}, User Found: ${!!user}, Is Student: ${isStudent}`);

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const isMatch = await user.comparePassword(password);
    console.log(`[Login Debug] Password Match: ${isMatch}`);

    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = generateToken(user);

    res.json({
      success: true,
      token,
      user: {
        id: isStudent ? user.student_id : user._id,
        name: user.name,
        email: user.email || user.student_id,
        role: isStudent ? 'student' : user.role,
        class: isStudent ? user.class : undefined
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
};

exports.register = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, email, password, role } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: 'User already exists' });
    }

    const user = await User.create({
      name,
      email,
      password_hash: password,
      role
    });

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'Registration failed' });
  }
};

exports.getTeachers = async (req, res) => {
  try {
    const teachers = await User.find({ role: 'teacher', active: true })
      .select('-password_hash -__v')
      .sort({ name: 1 });

    res.json({
      success: true,
      count: teachers.length,
      data: teachers
    });
  } catch (err) {
    console.error('Fetch teachers error:', err);
    res.status(500).json({ error: 'Failed to fetch teachers' });
  }
};