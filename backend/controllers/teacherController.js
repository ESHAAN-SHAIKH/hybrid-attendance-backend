const User = require('../models/User');
const { validationResult } = require('express-validator');

// @desc    Get all teachers
// @route   GET /api/teachers
// @access  Private/Admin
exports.getAllTeachers = async (req, res) => {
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

// @desc    Get teacher by ID
// @route   GET /api/teachers/:id
// @access  Private/Admin
exports.getTeacherById = async (req, res) => {
    try {
        const teacher = await User.findOne({ _id: req.params.id, role: 'teacher', active: true })
            .select('-password_hash -__v');

        if (!teacher) {
            return res.status(404).json({ error: 'Teacher not found' });
        }

        res.json({ success: true, data: teacher });
    } catch (err) {
        console.error('Fetch teacher error:', err);
        res.status(500).json({ error: 'Failed to fetch teacher' });
    }
};

// @desc    Create new teacher
// @route   POST /api/teachers
// @access  Private/Admin
exports.createTeacher = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { name, email, password, subject } = req.body;

    try {
        // Check if user exists
        let user = await User.findOne({ email });
        if (user) {
            return res.status(400).json({ error: 'User already exists' });
        }

        user = await User.create({
            name,
            email,
            password_hash: password, // Pre-save hook will hash this
            role: 'teacher',
            subject // Assuming subject is a valid field in User or we add it (User model needs check)
        });

        res.status(201).json({
            success: true,
            data: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch (err) {
        console.error('Create teacher error:', err);
        res.status(500).json({ error: 'Failed to create teacher' });
    }
};

// @desc    Update teacher
// @route   PUT /api/teachers/:id
// @access  Private/Admin
exports.updateTeacher = async (req, res) => {
    try {
        const { name, email, password, subject } = req.body;
        let teacher = await User.findOne({ _id: req.params.id, role: 'teacher' });

        if (!teacher) {
            return res.status(404).json({ error: 'Teacher not found' });
        }

        if (name) teacher.name = name;
        if (email) teacher.email = email;
        if (subject) teacher.subject = subject; // Check model support for this

        if (password && password.trim() !== '') {
            teacher.password_hash = password; // Pre-save hook will hash this
        }

        await teacher.save();

        res.json({
            success: true,
            data: {
                id: teacher._id,
                name: teacher.name,
                email: teacher.email,
                role: teacher.role
            }
        });
    } catch (err) {
        console.error('Update teacher error:', err);
        // Handle duplicate email
        if (err.code === 11000) {
            return res.status(400).json({ error: 'Email already exists' });
        }
        res.status(500).json({ error: 'Failed to update teacher' });
    }
};

// @desc    Delete teacher
// @route   DELETE /api/teachers/:id
// @access  Private/Admin
exports.deleteTeacher = async (req, res) => {
    try {
        const teacher = await User.findOne({ _id: req.params.id, role: 'teacher' });

        if (!teacher) {
            return res.status(404).json({ error: 'Teacher not found' });
        }

        // Soft delete usually better, but for now hard delete or active=false
        teacher.active = false;
        await teacher.save();
        // OR await teacher.remove();

        res.json({ success: true, message: 'Teacher removed' });
    } catch (err) {
        console.error('Delete teacher error:', err);
        res.status(500).json({ error: 'Failed to delete teacher' });
    }
};
