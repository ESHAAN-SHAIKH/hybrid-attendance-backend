const mongoose = require('mongoose');

const deviceSchema = new mongoose.Schema({
  device_id: {
    type: String,
    required: true,
    unique: true
  },
  location: {
    type: String,
    required: true
  },
  battery: {
    type: Number,
    min: 0,
    max: 100
  },
  solar_output: {
    type: Number,
    min: 0
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'maintenance', 'offline'],
    default: 'active'
  },
  last_seen: {
    type: Date,
    default: Date.now
  },
  uptime: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Device', deviceSchema);