const Assignment = require('../models/Assignment');

exports.getAssignmentsByClass = async (req, res) => {
    try {
        const { className } = req.params;
        // Decode URI component just in case "Class 10-A" comes as "Class%2010-A"
        const decodedClass = decodeURIComponent(className);

        const assignments = await Assignment.find({ class: decodedClass }).sort({ dueDate: 1 });

        res.json({ success: true, count: assignments.length, data: assignments });
    } catch (err) {
        console.error('Fetch assignments error:', err);
        res.status(500).json({ error: 'Failed to fetch assignments' });
    }
};

exports.createAssignment = async (req, res) => {
    try {
        const assignment = await Assignment.create(req.body);
        res.status(201).json({ success: true, data: assignment });
    } catch (err) {
        console.error('Create assignment error:', err);
        res.status(500).json({ error: 'Failed to create assignment' });
    }
};

exports.getAllAssignments = async (req, res) => {
    try {
        const assignments = await Assignment.find().sort({ createdAt: -1 });
        res.json({ success: true, count: assignments.length, data: assignments });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch assignments' });
    }
};
