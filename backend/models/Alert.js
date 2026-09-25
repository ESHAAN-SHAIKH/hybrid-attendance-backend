const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema({
  alert_type: {
    type: String,
    enum: [
      'LOW_SOLAR', 
      'TAMPER', 
      'UNKNOWN_RFID', 
      'CAMERA_BLOCKED', 
      'LOW_BATTERY', 
      'DEVICE_OFFLINE',
      'SMOKE_DETECTED'  // Added for smoke detection
    ],
    required: true
  },
  timestamp: {
    type: Date,
    required: true,
    default: Date.now
  },
  device_id: {
    type: String,
    required: true
  },
  details: {
    type: String,
    required: true
  },
  severity: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
  },
  smoke_value: {  // Store actual sensor reading
    type: Number,
    min: 0
  },
  resolved: {
    type: Boolean,
    default: false
  },
  resolved_at: {
    type: Date
  }
}, {
  timestamps: true
});

alertSchema.index({ timestamp: -1 });
alertSchema.index({ device_id: 1, timestamp: -1 });
alertSchema.index({ resolved: 1, alert_type: 1 });

module.exports = mongoose.model('Alert', alertSchema);