// services/smsService.js
const axios = require('axios');

exports.sendAttendanceSMS = async (parentContact, studentName, timestamp) => {
  try {
    if (!parentContact) {
      console.log(`No parent contact for ${studentName}`);
      return null;
    }

    // Remove +91 prefix if present, Fast2SMS expects 10-digit numbers
    const cleanNumber = parentContact.replace(/^\+91/, '');

    const time = new Date(timestamp).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short'
    });

    const message = `${studentName} marked PRESENT at ${time}`;

    const response = await axios.get('https://www.fast2sms.com/dev/bulkV2', {
      params: {
        authorization: process.env.FAST2SMS_API_KEY,
        sender_id: process.env.FAST2SMS_SENDER_ID || 'TXTIND',
        message: message,
        route: 'q',
        numbers: cleanNumber
      }
    });

    console.log(`SMS sent to ${cleanNumber}: ${response.data.return}`);
    return response.data;
  } catch (error) {
    console.error('SMS Error:', error.response?.data || error.message);
    return null;
  }
};