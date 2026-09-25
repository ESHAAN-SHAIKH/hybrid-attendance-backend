const { validationResult } = require('express-validator');
const Alert = require('../models/Alert');
const Device = require('../models/Device');

// Record smoke detection event
exports.recordSmokeDetection = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { device_id, smoke_value, severity, details } = req.body;

    // Create smoke alert
    const alert = await Alert.create({
      alert_type: 'SMOKE_DETECTED',
      device_id,
      smoke_value,
      severity: severity || 'medium',
      details: details || `Smoke detected: ${smoke_value} ppm`,
      timestamp: new Date()
    });

    // Update device status
    await Device.findOneAndUpdate(
      { device_id },
      { 
        last_seen: new Date(),
        status: severity === 'critical' ? 'maintenance' : 'active'
      },
      { upsert: true }
    );

    res.status(201).json({
      success: true,
      message: 'Smoke detection recorded',
      data: alert
    });
  } catch (err) {
    console.error('Smoke detection error:', err);
    res.status(500).json({ error: 'Failed to record smoke detection' });
  }
};

// Get all smoke alerts
exports.getSmokeAlerts = async (req, res) => {
  try {
    const { device_id, severity, resolved, start_date, end_date, limit = 100 } = req.query;
    
    const query = { alert_type: 'SMOKE_DETECTED' };
    
    if (device_id) query.device_id = device_id;
    if (severity) query.severity = severity;
    if (resolved !== undefined) query.resolved = resolved === 'true';
    
    if (start_date || end_date) {
      query.timestamp = {};
      if (start_date) query.timestamp.$gte = new Date(start_date);
      if (end_date) query.timestamp.$lte = new Date(end_date);
    }

    const alerts = await Alert.find(query)
      .sort({ timestamp: -1 })
      .limit(parseInt(limit));

    // Get statistics
    const stats = {
      total: alerts.length,
      by_severity: {
        critical: alerts.filter(a => a.severity === 'critical').length,
        high: alerts.filter(a => a.severity === 'high').length,
        medium: alerts.filter(a => a.severity === 'medium').length,
        low: alerts.filter(a => a.severity === 'low').length
      },
      resolved: alerts.filter(a => a.resolved).length,
      active: alerts.filter(a => !a.resolved).length
    };

    res.json({
      success: true,
      stats,
      count: alerts.length,
      data: alerts
    });
  } catch (err) {
    console.error('Fetch smoke alerts error:', err);
    res.status(500).json({ error: 'Failed to fetch smoke alerts' });
  }
};

// Get smoke statistics for dashboard
exports.getSmokeStats = async (req, res) => {
  try {
    const { period = '24h' } = req.query;
    
    let startTime;
    const now = new Date();
    
    switch(period) {
      case '1h':
        startTime = new Date(now - 60 * 60 * 1000);
        break;
      case '24h':
        startTime = new Date(now - 24 * 60 * 60 * 1000);
        break;
      case '7d':
        startTime = new Date(now - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30d':
        startTime = new Date(now - 30 * 24 * 60 * 60 * 1000);
        break;
      default:
        startTime = new Date(now - 24 * 60 * 60 * 1000);
    }

    const alerts = await Alert.find({
      alert_type: 'SMOKE_DETECTED',
      timestamp: { $gte: startTime }
    }).sort({ timestamp: -1 });

    // Calculate statistics
    const stats = {
      period,
      total_alerts: alerts.length,
      active_alerts: alerts.filter(a => !a.resolved).length,
      resolved_alerts: alerts.filter(a => a.resolved).length,
      by_severity: {
        critical: alerts.filter(a => a.severity === 'critical').length,
        high: alerts.filter(a => a.severity === 'high').length,
        medium: alerts.filter(a => a.severity === 'medium').length,
        low: alerts.filter(a => a.severity === 'low').length
      },
      highest_reading: alerts.length > 0 ? 
        Math.max(...alerts.map(a => a.smoke_value || 0)) : 0,
      average_reading: alerts.length > 0 ?
        Math.round(alerts.reduce((sum, a) => sum + (a.smoke_value || 0), 0) / alerts.length) : 0,
      devices_affected: [...new Set(alerts.map(a => a.device_id))],
      recent_alerts: alerts.slice(0, 10)
    };

    res.json({
      success: true,
      data: stats
    });
  } catch (err) {
    console.error('Smoke stats error:', err);
    res.status(500).json({ error: 'Failed to fetch smoke statistics' });
  }
};

// Get live smoke readings (for real-time dashboard)
exports.getLiveReadings = async (req, res) => {
  try {
    // Get most recent reading from each device
    const devices = await Device.find({ device_id: /SMOKE/ });
    
    const readings = await Promise.all(
      devices.map(async (device) => {
        const latestAlert = await Alert.findOne({
          device_id: device.device_id,
          alert_type: 'SMOKE_DETECTED'
        }).sort({ timestamp: -1 });

        return {
          device_id: device.device_id,
          location: device.location,
          status: device.status,
          last_seen: device.last_seen,
          current_level: latestAlert ? 
            (latestAlert.resolved ? 'NORMAL' : latestAlert.severity.toUpperCase()) : 
            'NORMAL',
          last_value: latestAlert ? latestAlert.smoke_value : 0,
          last_update: latestAlert ? latestAlert.timestamp : device.last_seen
        };
      })
    );

    res.json({
      success: true,
      timestamp: new Date(),
      count: readings.length,
      data: readings
    });
  } catch (err) {
    console.error('Live readings error:', err);
    res.status(500).json({ error: 'Failed to fetch live readings' });
  }
};

// Resolve smoke alert
exports.resolveSmokeAlert = async (req, res) => {
  try {
    const { id } = req.params;
    const { notes } = req.body;

    const alert = await Alert.findByIdAndUpdate(
      id,
      { 
        resolved: true, 
        resolved_at: new Date(),
        details: notes ? `${alert.details} | Resolution notes: ${notes}` : alert.details
      },
      { new: true }
    );

    if (!alert) {
      return res.status(404).json({ error: 'Alert not found' });
    }

    res.json({
      success: true,
      message: 'Smoke alert resolved',
      data: alert
    });
  } catch (err) {
    console.error('Resolve alert error:', err);
    res.status(500).json({ error: 'Failed to resolve alert' });
  }
};

// Get smoke trend data (for charts)
exports.getSmokeTrend = async (req, res) => {
  try {
    const { device_id, hours = 24 } = req.query;
    
    const startTime = new Date(Date.now() - hours * 60 * 60 * 1000);
    
    const query = {
      alert_type: 'SMOKE_DETECTED',
      timestamp: { $gte: startTime }
    };
    
    if (device_id) query.device_id = device_id;

    const alerts = await Alert.find(query)
      .select('timestamp smoke_value severity device_id')
      .sort({ timestamp: 1 });

    // Group by hour
    const trendData = alerts.reduce((acc, alert) => {
      const hour = new Date(alert.timestamp).toISOString().slice(0, 13) + ':00:00';
      
      if (!acc[hour]) {
        acc[hour] = {
          timestamp: hour,
          readings: [],
          max: 0,
          min: Infinity,
          alerts: 0
        };
      }
      
      acc[hour].readings.push(alert.smoke_value || 0);
      acc[hour].max = Math.max(acc[hour].max, alert.smoke_value || 0);
      acc[hour].min = Math.min(acc[hour].min, alert.smoke_value || 0);
      acc[hour].alerts++;
      
      return acc;
    }, {});

    // Calculate averages
    const trend = Object.values(trendData).map(hour => ({
      timestamp: hour.timestamp,
      average: Math.round(hour.readings.reduce((a, b) => a + b, 0) / hour.readings.length),
      max: hour.max,
      min: hour.min === Infinity ? 0 : hour.min,
      alert_count: hour.alerts
    }));

    res.json({
      success: true,
      period: `${hours} hours`,
      data: trend
    });
  } catch (err) {
    console.error('Smoke trend error:', err);
    res.status(500).json({ error: 'Failed to fetch smoke trend' });
  }
};