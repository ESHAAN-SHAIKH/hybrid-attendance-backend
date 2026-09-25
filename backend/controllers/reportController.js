const Attendance = require('../models/Attendance');
const Student = require('../models/Student');
const User = require('../models/User');

exports.getDailyReport = async (req, res) => {
  try {
    const { date } = req.query;
    const targetDate = date ? new Date(date) : new Date();

    const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
    const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));

    // Fetch all active students
    const students = await Student.find({ active: true }).sort({ name: 1 });

    // Fetch attendance for the day
    const attendanceRecords = await Attendance.find({
      timestamp: { $gte: startOfDay, $lte: endOfDay }
    });

    // Create a map for quick lookup of attendance methods
    const attendanceMap = new Map();
    attendanceRecords.forEach(record => {
      if (!attendanceMap.has(record.student_id)) {
        attendanceMap.set(record.student_id, {
          hasRFID: false,
          hasFACE: false,
          checkInTime: new Date(record.timestamp)
        });
      }
      const data = attendanceMap.get(record.student_id);
      if (record.method === 'RFID') data.hasRFID = true;
      if (record.method === 'FACE') data.hasFACE = true;
      // Keep earliest check-in time
      const recordTime = new Date(record.timestamp);
      if (recordTime < data.checkInTime) {
        data.checkInTime = recordTime;
      }
    });

    const reportData = students.map(student => {
      const data = attendanceMap.get(student.student_id);

      const hasRFID = data ? data.hasRFID : false;
      const hasFACE = data ? data.hasFACE : false;

      // Strict rule: Present ONLY if both RFID and FACE are detected
      const isPresent = hasRFID && hasFACE;
      // Proxy suspect: If only one method is present
      const isProxy = (hasRFID && !hasFACE) || (!hasRFID && hasFACE);

      const checkInTime = data ? data.checkInTime : null;
      const isLate = checkInTime && checkInTime.getHours() >= 9;

      return {
        id: student.student_id,
        name: student.name,
        roll: student.student_id,
        class: student.class,
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${student.name}`,
        status: {
          present: isPresent,
          absent: !isPresent && !isProxy,
          late: isPresent && isLate,
          proxy: isProxy
        },
        methods: {
          rfid: hasRFID,
          face: hasFACE
        },
        checkInTime: checkInTime ? checkInTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--'
      };
    });

    const presentCount = reportData.filter(s => s.status.present).length;
    const lateCount = reportData.filter(s => s.status.late).length;
    const proxyCount = reportData.filter(s => s.status.proxy).length;

    res.json({
      success: true,
      date: startOfDay.toISOString().split('T')[0],
      total_students: students.length,
      present: presentCount,
      absent: students.length - presentCount - proxyCount, // Adjust absent count
      late: lateCount,
      proxy: proxyCount,
      data: reportData
    });
  } catch (err) {
    console.error('Report generation error:', err);
    res.status(500).json({ error: 'Failed to generate daily report' });
  }
};

exports.getStudentReport = async (req, res) => {
  try {
    const { id } = req.params;
    const { start_date, end_date } = req.query;

    const student = await Student.findOne({ student_id: id });
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    const query = { student_id: id };
    if (start_date || end_date) {
      query.timestamp = {};
      if (start_date) query.timestamp.$gte = new Date(start_date);
      if (end_date) query.timestamp.$lte = new Date(end_date);
    }

    const attendance = await Attendance.find(query).sort({ timestamp: -1 });

    res.json({
      success: true,
      student: {
        student_id: student.student_id,
        name: student.name,
        class: student.class
      },
      total_records: attendance.length,
      attendance_records: attendance
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate student report' });
  }
};

exports.getDashboardStats = async (req, res) => {
  try {
    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));

    // Parallel execution for better performance
    const [
      totalStudents,
      totalTeachers,
      totalClasses,
      totalAttendanceToday
    ] = await Promise.all([
      Student.countDocuments({ active: true }),
      User.countDocuments({ role: 'teacher', active: true }),
      Student.distinct('class', { active: true }).then(classes => classes.length),
      Attendance.countDocuments({
        timestamp: { $gte: startOfDay, $lte: endOfDay },
        synced: true
      })
    ]);

    // Calculate attendance percentage
    const uniqueStudentsPresent = await Attendance.distinct('student_id', {
      timestamp: { $gte: startOfDay, $lte: endOfDay },
      synced: true
    });

    const attendancePercentage = totalStudents > 0
      ? Math.round((uniqueStudentsPresent.length / totalStudents) * 100)
      : 0;

    res.json({
      success: true,
      data: {
        totalStudents,
        totalTeachers,
        totalClasses,
        attendancePercentage,
        activeSensors: 8, // Placeholder
        alerts: 3 // Placeholder
      }
    });
  } catch (err) {
    console.error('Dashboard stats error:', err);
    res.status(500).json({ error: 'Failed to fetch dashboard stats' });
  }
};

exports.getAttendanceTrends = async (req, res) => {
  try {
    const today = new Date();

    // 1. Weekly Data (Last 7 Days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(today.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const weeklyStats = await Attendance.aggregate([
      {
        $match: {
          timestamp: { $gte: sevenDaysAgo }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$timestamp" } },
          attendance: { $addToSet: "$student_id" } // Count unique students
        }
      },
      {
        $project: {
          date: "$_id",
          count: { $size: "$attendance" },
          _id: 0
        }
      },
      { $sort: { date: 1 } }
    ]);

    // Fill missing days for the last 7 days
    const weeklyData = [];
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    for (let i = 0; i < 7; i++) {
      const d = new Date(sevenDaysAgo);
      d.setDate(d.getDate() + i);
      const dateStr = d.toISOString().split('T')[0];
      const dayName = days[d.getDay()];

      const found = weeklyStats.find(s => s.date === dateStr);
      weeklyData.push({
        day: dayName,
        attendance: found ? found.count : 0
      });
    }

    // 2. Monthly Data (Last 6 Months) - Simplified for demo, better to use proper month aggregation
    // For now, let's just do a simple aggregation by month
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(today.getMonth() - 5);
    sixMonthsAgo.setDate(1);

    const monthlyStats = await Attendance.aggregate([
      {
        $match: {
          timestamp: { $gte: sixMonthsAgo }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m", date: "$timestamp" } },
          attendance: { $addToSet: "$student_id" }
        }
      },
      {
        $project: {
          month: "$_id",
          count: { $size: "$attendance" },
          _id: 0
        }
      },
      { $sort: { month: 1 } }
    ]);

    const monthlyData = [];
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    for (let i = 0; i < 6; i++) {
      const d = new Date(sixMonthsAgo);
      d.setMonth(d.getMonth() + i);
      const monthStr = d.toISOString().slice(0, 7); // YYYY-MM
      const monthName = monthNames[d.getMonth()];

      const found = monthlyStats.find(s => s.month === monthStr);
      monthlyData.push({
        month: monthName,
        attendance: found ? found.count : 0
      });
    }

    res.json({
      success: true,
      weekly: weeklyData,
      monthly: monthlyData
    });

  } catch (err) {
    console.error('Trends error:', err);
    res.status(500).json({ error: 'Failed to fetch attendance trends' });
  }
};