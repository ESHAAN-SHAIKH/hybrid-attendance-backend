const jwt = require('jsonwebtoken');

// JWT authentication for dashboard users
exports.authenticate = (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

// API key authentication for ESP32 devices
exports.authenticateDevice = (req, res, next) => {
  try {
    const apiKey = req.headers['x-api-key'];
    
    if (!apiKey || apiKey !== process.env.ESP32_API_KEY) {
      return res.status(401).json({ error: 'Unauthorized device' });
    }

    next();
  } catch (err) {
    return res.status(401).json({ error: 'Authentication failed' });
  }
};