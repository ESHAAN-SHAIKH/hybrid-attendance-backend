const { validationResult } = require('express-validator');
const Device = require('../models/Device');

exports.updateDeviceStatus = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { device_id, battery, solar_output, uptime } = req.body;

    const device = await Device.findOneAndUpdate(
      { device_id },
      {
        battery,
        solar_output,
        uptime,
        last_seen: new Date(),
        status: 'active'
      },
      { new: true, upsert: true }
    );

    res.json({ success: true, data: device });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update device status' });
  }
};

exports.getAllDevices = async (req, res) => {
  try {
    const devices = await Device.find();
    res.json({ success: true, count: devices.length, data: devices });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch devices' });
  }
};

exports.getDeviceById = async (req, res) => {
  try {
    const device = await Device.findOne({ device_id: req.params.id });
    if (!device) {
      return res.status(404).json({ error: 'Device not found' });
    }
    res.json({ success: true, data: device });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch device' });
  }
};