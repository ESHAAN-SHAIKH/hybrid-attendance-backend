const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
  student_id: {
    type: String,
    required: true,
    ref: 'Student'
  },
  timestamp: {
    type: Date,
    required: true,
    default: Date.now
  },
  method: {
    type: String,
    enum: ['RFID', 'FACE', 'Manual'],
    required: true
  },
  device_id: {
    type: String,
    required: true
  },
  synced: {
    type: Boolean,
    default: true
  },
  confidence: {
    type: Number,
    min: 0,
    max: 100
  }
}, {
  timestamps: true
});

// Compound index for efficient queries
attendanceSchema.index({ student_id: 1, timestamp: -1 });
attendanceSchema.index({ timestamp: -1 });

module.exports = mongoose.model('Attendance', attendanceSchema);