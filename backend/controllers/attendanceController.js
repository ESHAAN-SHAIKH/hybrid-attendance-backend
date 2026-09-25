const { validationResult } = require('express-validator');
const Attendance = require('../models/Attendance');
const Student = require('../models/Student');
const { sendAttendanceSMS } = require('../services/smsService');

exports.recordRFIDAttendance = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { uid, timestamp, device_id } = req.body;

    // Find student by RFID UID
    const student = await Student.findOne({ RFID_uid: uid, active: true });
    if (!student) {
      return res.status(404).json({ error: 'Student not found or inactive' });
    }

    // Create attendance record
    const attendance = await Attendance.create({
      student_id: student.student_id,
      timestamp: timestamp || new Date(),
      method: 'RFID',
      device_id,
      synced: true
    });

    // Send SMS notification (non-blocking)
    sendAttendanceSMS(
      student.parent_contact,
      student.name,
      attendance.timestamp
    ).catch(err => console.error('SMS failed:', err));

    res.status(201).json({
      success: true,
      message: 'Attendance recorded',
      data: {
        student: student.name,
        student_id: student.student_id,
        timestamp: attendance.timestamp
      }
    });
  } catch (err) {
    console.error('RFID attendance error:', err);
    res.status(500).json({ error: 'Failed to record attendance' });
  }
};

exports.recordFaceAttendance = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { student_id, confidence, timestamp, method, device_id } = req.body;

    // Find student by student_id directly (not face_encoding_id)
    const student = await Student.findOne({ student_id, active: true });
    if (!student) {
      return res.status(404).json({
        error: 'Student not found or inactive',
        student_id: student_id
      });
    }

    // Check for prior RFID attendance today (Sequential Flow Enforcement)
    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));

    const rfidRecord = await Attendance.findOne({
      student_id: student.student_id,
      method: 'RFID',
      timestamp: { $gte: startOfDay, $lte: endOfDay }
    });

    const verificationStatus = rfidRecord ? 'Verified' : 'Pending RFID';

    // Create attendance record
    const attendance = await Attendance.create({
      student_id: student.student_id,
      timestamp: timestamp || new Date(),
      method: method || 'FACE',
      device_id: device_id || 'CCTV-01',
      confidence,
      synced: true
    });

    // Send SMS notification (non-blocking)
    sendAttendanceSMS(
      student.parent_contact,
      student.name,
      attendance.timestamp
    ).catch(err => console.error('SMS failed:', err));

    res.status(201).json({
      success: true,
      message: 'Attendance recorded',
      verification: verificationStatus,
      data: {
        student: student.name,
        student_id: student.student_id,
        confidence,
        timestamp: attendance.timestamp,
        flow_status: verificationStatus
      }
    });
  } catch (err) {
    console.error('Face attendance error:', err);
    res.status(500).json({ error: 'Failed to record attendance' });
  }
};

exports.syncOfflineAttendance = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { logs, device_id } = req.body;
    const syncedRecords = [];
    const failedRecords = [];

    for (const log of logs) {
      try {
        const student = await Student.findOne({ RFID_uid: log.uid, active: true });
        if (!student) {
          failedRecords.push({ uid: log.uid, reason: 'Student not found' });
          continue;
        }

        const attendance = await Attendance.create({
          student_id: student.student_id,
          timestamp: new Date(log.timestamp),
          method: 'RFID',
          device_id,
          synced: false
        });

        // Send SMS for offline synced records too
        sendAttendanceSMS(
          student.parent_contact,
          student.name,
          attendance.timestamp
        ).catch(err => console.error('SMS failed:', err));

        syncedRecords.push(log.uid);
      } catch (err) {
        failedRecords.push({ uid: log.uid, reason: err.message });
      }
    }

    res.json({
      success: true,
      synced: syncedRecords.length,
      failed: failedRecords.length,
      failedRecords
    });
  } catch (err) {
    console.error('Sync error:', err);
    res.status(500).json({ error: 'Sync failed' });
  }
};

exports.getStudentAttendance = async (req, res) => {
  try {
    const { id } = req.params;

    // Find student first to verify existence (optional but good practice)
    const student = await Student.findOne({ student_id: id });
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    // Fetch attendance records sorted by timestamp descending
    const attendance = await Attendance.find({ student_id: id })
      .sort({ timestamp: -1 });

    res.json({
      success: true,
      count: attendance.length,
      data: attendance
    });
  } catch (err) {
    console.error('Fetch student attendance error:', err);
    res.status(500).json({ error: 'Failed to fetch attendance records' });
  }
};

exports.markAbsent = async (req, res) => {
  try {
    const { student_id } = req.body;
    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));

    // Delete all attendance records for this student for today
    const result = await Attendance.deleteMany({
      student_id: student_id,
      timestamp: { $gte: startOfDay, $lte: endOfDay }
    });

    res.json({
      success: true,
      message: 'Student marked as absent',
      deletedCount: result.deletedCount
    });
  } catch (err) {
    console.error('Mark absent error:', err);
    res.status(500).json({ error: 'Failed to mark student absent' });
  }
};

exports.markManualAttendance = async (req, res) => {
  try {
    const { student_id, status } = req.body;

    // Clear existing for today
    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));

    await Attendance.deleteMany({
      student_id,
      timestamp: { $gte: startOfDay, $lte: endOfDay }
    });

    if (status === 'absent') {
      return res.json({ success: true, status: 'absent' });
    }

    // Set time based on status
    let timestamp = new Date();
    if (status === 'present') {
      timestamp.setHours(9, 0, 0, 0); // On time
    } else if (status === 'late') {
      timestamp.setHours(9, 30, 0, 0); // Late
    }

    await Attendance.create({
      student_id,
      timestamp,
      method: 'Manual',
      device_id: 'TEACHER-DASHBOARD',
      synced: true
    });

    res.json({ success: true, status, method: 'Manual' });

  } catch (err) {
    console.error('Manual attendance error:', err);
    res.status(500).json({ error: 'Manual update failed' });
  }
};