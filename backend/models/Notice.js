const mongoose = require('mongoose');

const noticeSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true
    },
    content: {
        type: String,
        required: true
    },
    date: {
        type: Date,
        default: Date.now
    },
    audience: {
        type: String,
        enum: ['All', 'Teachers', 'Students', 'Grade 9', 'Grade 10'], // Expand as needed
        default: 'All'
    },
    priority: {
        type: String,
        enum: ['High', 'Medium', 'Low'],
        default: 'Medium'
    }
});

module.exports = mongoose.model('Notice', noticeSchema);
