import React, { useState, useEffect } from 'react';
import { Home, FileText, Award, AlertCircle, Settings, User, LogOut, Users, CheckCircle, Clock, TrendingUp, X, BookOpen, Calculator, FlaskConical, PenTool, Globe, Music, Palette, Edit, RefreshCw, UserCheck, Calendar, Bot } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';
import UltraModernHeader from '../UltraModernHeader';
import ParticleBackground from '../ParticleBackground';
import RoleChatbot from '../chatbot/RoleChatbot';

const SimplifiedStudentDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Set active tab based on current route
  const getActiveTabFromRoute = () => {
    const path = location.pathname;
    if (path.includes('/classes')) return 'classes';
    if (path.includes('/attendance')) return 'attendance';
    if (path.includes('/assignments')) return 'assignments';
    if (path.includes('/grades')) return 'grades';
    if (path.includes('/notices')) return 'notices';
    if (path.includes('/chatbot')) return 'chatbot';
    if (path.includes('/settings')) return 'settings';
    return 'home';
  };

  const [activeTab, setActiveTab] = useState(getActiveTabFromRoute());

  // Update active tab when route changes
  useEffect(() => {
    setActiveTab(getActiveTabFromRoute());
  }, [location]);

  // Handle tab navigation
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    navigate(`/student/${tab}`);
  };

  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [selectedClass, setSelectedClass] = useState(null);
  const [studentAvatar, setStudentAvatar] = useState('https://api.dicebear.com/7.x/avataaars/svg?seed=Init&backgroundColor=ffffff&radius=50');

  // Date range filter state for attendance
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Settings state
  const [settings, setSettings] = useState({
    privacy: {
      profileVisibility: 'friends',
      activityStatus: true
    },
    appearance: {
      theme: 'light',
      language: 'en'
    },
    security: {
      twoFactorAuth: false,
      loginAlerts: true
    }
  });

  // Sample data for classes - Placeholder until Class Schedule API is available
  const classData = [];

  // Helper function to get class count
  const getClassCount = () => {
    return classData.length;
  };

  // Helper function to get subject list
  const getSubjectList = () => {
    const subjects = classData.map(cls => cls.subject);
    return subjects.length > 0 ? subjects.join(', ') : 'No classes enrolled';
  };

  // Helper functions for attendance data
  const getOverallAttendance = () => {
    return studentData.attendancePercentage;
  };

  const getPerfectStreak = () => {
    // Calculate perfect streak based on present days
    return studentData.streak || 0;
  };

  const getLateEntries = () => {
    return studentData.lateDays;
  };

  // Function to filter attendance records by date range
  const filterAttendanceRecords = (records) => {
    if (!startDate || !endDate) return records;

    return records.filter(record => {
      const recordDate = new Date(record.date);
      return recordDate >= new Date(startDate) && recordDate <= new Date(endDate);
    });
  };

  // Function to handle date range filter application
  const applyDateFilter = () => {
    // The filter is applied automatically through the filterAttendanceRecords function
    console.log('Date filter applied:', startDate, endDate);
  };

  // Function to reset date filter
  const resetDateFilter = () => {
    setStartDate('');
    setEndDate('');
  };

  // Fetch student data from API
  useEffect(() => {
    const fetchStudentData = async () => {
      if (user && user.id) {
        try {
          // 1. Fetch Profile and Attendance Data concurrently
          const [profileRes, attendanceRes, noticesRes] = await Promise.all([
            api.get(`/students/${user.id}`),
            api.get(`/attendance/student/${user.id}`),
            api.get('/notices')
          ]);

          let studentInfo = {};
          if (profileRes.data.success) {
            studentInfo = profileRes.data.data;
          }

          // 2. Fetch Assignments based on class
          let assignmentsData = [];
          if (studentInfo.class) {
            try {
              // Encode class name to handle spaces
              const encodedClass = encodeURIComponent(studentInfo.class);
              const assignmentsRes = await api.get(`/assignments/class/${encodedClass}`);
              if (assignmentsRes.data.success) {
                assignmentsData = assignmentsRes.data.data.map(a => ({
                  ...a,
                  // Map backend fields to frontend display fields if needed
                  id: a._id,
                  dueDisplay: new Date(a.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                }));
              }
            } catch (assignErr) {
              console.error("Failed to fetch assignments", assignErr);
            }
          }

          if (attendanceRes.data.success) {
            const records = attendanceRes.data.data;

            // Transform API records
            const formattedRecords = records.map(record => {
              const date = new Date(record.timestamp);
              const isLate = date.getHours() > 9 || (date.getHours() === 9 && date.getMinutes() > 0);
              return {
                date: date.toISOString().split('T')[0],
                day: date.toLocaleDateString('en-US', { weekday: 'long' }),
                status: isLate ? 'late' : 'present',
                time: date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                remarks: record.method === 'FACE' ? 'Face Auth' : 'RFID Auth'
              };
            });

            // Dummy Data for 4 Days (User Request)
            const dummyRecords = [
              { date: '2024-12-01', day: 'Sunday', status: 'present', time: '09:00 AM', remarks: 'Face Auth' },
              { date: '2024-12-02', day: 'Monday', status: 'late', time: '09:30 AM', remarks: 'RFID Auth' },
              { date: '2024-12-03', day: 'Tuesday', status: 'absent', time: '-', remarks: 'Sick Leave' },
              { date: '2024-12-04', day: 'Wednesday', status: 'present', time: '08:50 AM', remarks: 'Face Auth' }
            ];

            const allRecords = [...formattedRecords, ...dummyRecords];

            // Calculate Stats
            const totalRecs = allRecords.length || 1;
            const presentRecs = allRecords.filter(r => r.status === 'present' || r.status === 'late').length;
            const lateRecs = allRecords.filter(r => r.status === 'late').length;
            const absentRecs = allRecords.filter(r => r.status === 'absent').length;
            const attPct = Math.round((presentRecs / totalRecs) * 100);

            // Streak Calc
            let currentStreak = 0;
            const sortedRecs = [...allRecords].sort((a, b) => new Date(b.date) - new Date(a.date));
            for (const r of sortedRecs) {
              if (r.status === 'present' || r.status === 'late') currentStreak++;
              else break;
            }

            setStudentData(prev => ({
              ...prev,
              name: studentInfo.name || prev.name,
              class: studentInfo.class || prev.class,
              rollNumber: studentInfo.student_id || prev.rollNumber,
              attendancePercentage: attPct,
              presentDays: presentRecs,
              absentDays: absentRecs,
              lateDays: lateRecs,
              streak: currentStreak
            }));

            if (studentInfo.name) {
              setStudentAvatar(`https://api.dicebear.com/7.x/avataaars/svg?seed=${studentInfo.name}&backgroundColor=ffffff&radius=50`);
            }

            setAttendanceRecords(allRecords);
            setNotices(studentNotices);
            setAssignments(assignmentsData);
          }

        } catch (error) {
          console.error('Failed to fetch student data:', error);
        }
      }
    };

    fetchStudentData();
  }, [user]);

  // State for attendance records, notices, and assignments
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [notices, setNotices] = useState([]);
  const [assignments, setAssignments] = useState([]);

  // Initial empty state
  const initialStudentData = {
    name: "Loading...",
    class: "",
    rollNumber: "",
    attendancePercentage: 0,
    presentDays: 0,
    absentDays: 0,
    lateDays: 0,
    currentGrade: "N/A",
    gpa: "N/A"
  };

  const [studentData, setStudentData] = useState(initialStudentData);
  const [profileData, setProfileData] = useState({
    name: "",
    email: "",
    class: "",
    rollNumber: ""
  });

  // Assignments are now fetched from state


  const summaryStats = [
    { label: 'Attendance', value: `${studentData.attendancePercentage}%`, icon: CheckCircle, color: 'from-blue-600 to-indigo-500', change: '0%' },
    { label: 'Current Grade', value: studentData.currentGrade, icon: Award, color: 'from-indigo-500 to-purple-600', change: '0' },
    { label: 'Behavior', value: 'Good', icon: UserCheck, color: 'from-indigo-500 to-blue-600', change: '0' },
    { label: 'Assignments', value: assignments.filter(a => a.status === 'pending').length, icon: FileText, color: 'from-indigo-600 to-indigo-500', change: '0' },
  ];

  // Sample avatars
  const sampleAvatars = [
    `https://api.dicebear.com/7.x/avataaars/svg?seed=Sarah&backgroundColor=ffffff&radius=50`,
    `https://api.dicebear.com/7.x/avataaars/svg?seed=Emma&backgroundColor=ffffff&radius=50`,
    `https://api.dicebear.com/7.x/avataaars/svg?seed=John&backgroundColor=ffffff&radius=50`,
    `https://api.dicebear.com/7.x/avataaars/svg?seed=Mia&backgroundColor=ffffff&radius=50`,
    `https://api.dicebear.com/7.x/avataaars/svg?seed=David&backgroundColor=ffffff&radius=50`,
    `https://api.dicebear.com/7.x/avataaars/svg?seed=Alex&backgroundColor=ffffff&radius=50`,
    `https://api.dicebear.com/7.x/avataaars/svg?seed=Michael&backgroundColor=ffffff&radius=50`,
    `https://api.dicebear.com/7.x/avataaars/svg?seed=Sophia&backgroundColor=ffffff&radius=50`,
    `https://api.dicebear.com/7.x/avataaars/svg?seed=James&backgroundColor=ffffff&radius=50`,
    `https://api.dicebear.com/7.x/avataaars/svg?seed=Olivia&backgroundColor=ffffff&radius=50`,
    `https://api.dicebear.com/7.x/avataaars/svg?seed=William&backgroundColor=ffffff&radius=50`,
    `https://api.dicebear.com/7.x/avataaars/svg?seed=Ava&backgroundColor=ffffff&radius=50`
  ];

  // Handle settings changes
  const handlePrivacyChange = (setting, value) => {
    setSettings(prev => ({
      ...prev,
      privacy: {
        ...prev.privacy,
        [setting]: value
      }
    }));
  };

  const handleAppearanceChange = (setting, value) => {
    setSettings(prev => ({
      ...prev,
      appearance: {
        ...prev.appearance,
        [setting]: value
      }
    }));
  };

  const handleSecurityChange = (setting) => {
    setSettings(prev => ({
      ...prev,
      security: {
        ...prev.security,
        [setting]: !prev.security[setting]
      }
    }));
  };

  // Reset settings to default
  const resetSettings = () => {
    setSettings({
      notifications: {
        email: true,
        push: true,
        sms: false
      },
      privacy: {
        profileVisibility: 'friends',
        activityStatus: true
      },
      appearance: {
        theme: 'light',
        language: 'en'
      },
      security: {
        twoFactorAuth: false,
        loginAlerts: true
      }
    });
    alert('Settings have been reset to default values!');
  };

  return (
    <div className="flex min-h-screen h-screen overflow-hidden bg-gradient-to-br from-blue-50 to-indigo-50">
      <ParticleBackground />
      {/* Sidebar - Reduced size by 1 unit */}
      <div className="w-52 bg-white shadow-lg flex flex-col h-full">
        <div className="p-2.5 border-b border-gray-100">
          <div className="flex items-center gap-1.5">
            <div className="relative">
              <img
                src={studentAvatar}
                alt="Student Avatar"
                className="w-7 h-7 rounded-md object-cover shadow-md cursor-pointer"
                onClick={() => setShowAvatarModal(true)}
              />
              <div className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-green-500 rounded-full border border-white"></div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent truncate block">
                  {studentData.name}
                </span>
              </div>
              <p className="text-[10px] text-gray-500 truncate">{studentData.class}</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-2 pt-0 space-y-0.5 overflow-y-auto">
          {[
            { id: 'home', icon: Home, label: 'Dashboard Home' },
            { id: 'classes', icon: BookOpen, label: 'My Classes' },
            { id: 'attendance', icon: UserCheck, label: 'Attendance' },
            { id: 'assignments', icon: FileText, label: 'Assignments' },
            { id: 'grades', icon: Award, label: 'Grades' },
            { id: 'notices', icon: AlertCircle, label: 'Important Notices' },
            { id: 'chatbot', icon: Bot, label: 'Chatbot' },
            { id: 'settings', icon: Settings, label: 'Settings' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md transition-all ${activeTab === tab.id
                ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-md shadow-blue-500/20'
                : 'text-gray-600 hover:bg-blue-50 hover:text-blue-600'
                }`}
            >
              <tab.icon className="w-3 h-3" />
              <span className="font-medium text-[11px]">{tab.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-2 border-t border-gray-100 space-y-1">
          <button
            onClick={() => setShowAvatarModal(true)}
            className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-gray-600 hover:bg-blue-50 hover:text-blue-600 transition-all"
          >
            <User className="w-3 h-3" />
            <span className="font-medium text-[11px]">Change Avatar</span>
          </button>
          <button
            onClick={logout}
            className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-gray-600 hover:bg-red-50 hover:text-red-600 transition-all"
          >
            <LogOut className="w-3 h-3" />
            <span className="font-medium text-[11px]">Logout</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto overscroll-contain flex flex-col h-full">
        {/* Ultra Modern Header - Matching teacher dashboard exactly */}
        <div className="flex-shrink-0">
          <UltraModernHeader
            dashboardTitle="Student Dashboard"
            userType="Student"
            userName={studentData.name}
            userRole={`${studentData.class} • Roll #${studentData.rollNumber}`}
            onLogout={logout}
          />
        </div>

        {/* Dashboard Content */}
        <div className="p-5 flex-grow overflow-y-auto">
          {/* Home Tab */}
          {activeTab === 'home' && (
            <div>
              {/* Welcome Banner - Matching teacher dashboard style with image avatar */}
              <div className="bg-gradient-to-r from-blue-600 via-indigo-500 to-indigo-600 rounded-md p-4 mb-5 shadow-sm backdrop-blur-sm border border-white/20 relative overflow-hidden -mt-5">
                {/* Geometric background elements */}
                <div className="absolute -top-5 -right-5 w-20 h-20 bg-white/10 rounded-full"></div>
                <div className="absolute -bottom-5 -left-5 w-16 h-16 bg-white/10 rounded-full"></div>
                <div className="absolute top-3 right-3 w-6 h-6 bg-white/10 rotate-45"></div>
                <div className="absolute bottom-3 left-3 w-5 h-5 bg-white/20 rounded-full"></div>

                <div className="relative z-10 flex items-center gap-2.5">
                  <div className="relative">
                    <img
                      src={studentAvatar}
                      alt="Student Avatar"
                      className="w-12 h-12 rounded-full object-cover shadow-md border-2 border-white/30 cursor-pointer"
                      onClick={() => setShowAvatarModal(true)}
                    />
                  </div>
                  <div>
                    <h2 className="text-[13px] font-bold text-white mb-1">
                      Welcome back, {studentData.name.split(' ')[1]}! 👋
                    </h2>
                    <p className="text-blue-100 text-[11px] mb-1">
                      {studentData.class} • Roll #{studentData.rollNumber}
                    </p>
                    <p className="text-blue-100 text-[11px]">
                      Behavior: Good • Attendance: {studentData.attendancePercentage}%
                    </p>
                  </div>
                </div>
              </div>

              {/* Summary Stats - Enhanced with interactive elements and better design */}
              <div className="flex gap-3 mb-5 flex-wrap">
                {summaryStats.map((stat, index) => (
                  <div key={index} className={`flex-grow bg-gradient-to-br ${stat.color} rounded-lg p-3 shadow-sm border border-white/30 backdrop-blur-sm text-white relative overflow-hidden transition-transform duration-300 hover:scale-[1.02] hover:shadow-md`}>
                    {/* Geometric design elements */}
                    <div className="absolute -top-4 -right-4 w-16 h-16 bg-white/10 rounded-full"></div>
                    <div className="absolute -bottom-4 -left-4 w-14 h-14 bg-white/10 rounded-full"></div>
                    <div className="absolute top-2 right-2 w-6 h-6 bg-white/10 rotate-45"></div>
                    <div className="flex items-center justify-between relative z-10">
                      <div>
                        <p className="text-blue-100 text-[11px] flex items-center gap-1">
                          <stat.icon className="w-3 h-3" />
                          {stat.label}
                        </p>
                        <p className="text-xl font-bold mt-1">{stat.value}</p>
                        <p className="text-blue-100 text-[9px] mt-1 flex items-center gap-1">
                          <TrendingUp className="w-2.5 h-2.5" />
                          {stat.change} from last week
                        </p>
                      </div>
                      <div className="bg-white/20 rounded-full p-2 backdrop-blur-sm">
                        <stat.icon className="w-5 h-5 text-white" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Assignments Table - With new colors and geometric designs */}
              <div className="bg-white rounded-md shadow-sm border border-gray-100 overflow-hidden relative mt-5">
                {/* Geometric background elements */}
                <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-blue-600 to-indigo-500"></div>
                <div className="absolute -top-4 -right-4 w-20 h-20 bg-indigo-500/10 rounded-full"></div>
                <div className="absolute -bottom-4 -left-4 w-16 h-16 bg-purple-500/10 rounded-full"></div>
                <div className="absolute top-6 right-6 w-6 h-6 bg-indigo-500/20 rotate-45"></div>

                <div className="overflow-x-auto relative z-10">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gradient-to-r from-blue-50 to-indigo-50">
                      <tr>
                        <th scope="col" className="px-3 py-2 text-left text-[10px] font-semibold text-indigo-700 uppercase tracking-wider">Assignment</th>
                        <th scope="col" className="px-3 py-2 text-left text-[10px] font-semibold text-indigo-700 uppercase tracking-wider">Subject</th>
                        <th scope="col" className="px-3 py-2 text-left text-[10px] font-semibold text-indigo-700 uppercase tracking-wider">Due Date</th>
                        <th scope="col" className="px-3 py-2 text-left text-[10px] font-semibold text-indigo-700 uppercase tracking-wider">Priority</th>
                        <th scope="col" className="px-3 py-2 text-left text-[10px] font-semibold text-indigo-700 uppercase tracking-wider">Status</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-100">
                      {assignments.map((assignment) => {
                        // Map subjects to icons
                        const subjectIcons = {
                          'Mathematics': Calculator,
                          'Science': FlaskConical,
                          'English': PenTool,
                          'Geography': Globe,
                          'Music': Music,
                          'Art': Palette
                        };

                        const SubjectIcon = subjectIcons[assignment.subject] || BookOpen;

                        // Map assignment types to icons
                        const assignmentTypeIcons = {
                          'Exercises': FileText,
                          'Report': FileText,
                          'Essay': PenTool,
                          'Paper': FileText,
                          'Project': Palette,
                          'Patterns': Globe
                        };

                        // Extract assignment type from title for icon mapping
                        const assignmentType = assignment.title.split(' - ')[0] || assignment.title.split(' ')[0];
                        const AssignmentIcon = assignmentTypeIcons[assignmentType] || FileText;

                        return (
                          <tr key={assignment.id} className="hover:bg-indigo-50/50 transition-all duration-200">
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <div className="flex items-center">
                                <AssignmentIcon className="w-3 h-3 text-indigo-500 mr-2" />
                                <div className="text-[10px] font-medium text-gray-900">{assignment.title}</div>
                              </div>
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <div className="flex items-center">
                                <SubjectIcon className="w-3 h-3 text-indigo-500 mr-2" />
                                <div className="text-[10px] text-gray-800">{assignment.subject}</div>
                              </div>
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <div className="flex items-center">
                                <Calendar className="w-3 h-3 text-indigo-500 mr-2" />
                                <div className="text-[10px] text-gray-800">{assignment.dueDisplay}</div>
                              </div>
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <span className={`px-1.5 py-0.5 text-[8px] font-semibold rounded-full inline-flex items-center ${assignment.priority === 'high' ? 'bg-red-100 text-red-800 border border-red-200' : assignment.priority === 'medium' ? 'bg-amber-100 text-amber-800 border border-amber-200' : 'bg-green-100 text-green-800 border border-green-200'}`}>
                                <div className={`w-1 h-1 rounded-full mr-1 ${assignment.priority === 'high' ? 'bg-red-500' : assignment.priority === 'medium' ? 'bg-amber-500' : 'bg-green-500'}`}></div>
                                {assignment.priority.charAt(0).toUpperCase() + assignment.priority.slice(1)}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <span className={`px-1.5 py-0.5 text-[8px] font-semibold rounded-full inline-flex items-center ${assignment.status === 'submitted' ? 'bg-indigo-100 text-indigo-800 border border-indigo-200' : assignment.status === 'graded' ? 'bg-blue-100 text-blue-800 border border-blue-200' : 'bg-amber-100 text-amber-800 border border-amber-200'}`}>
                                {assignment.status === 'submitted' ? (
                                  <CheckCircle className="w-2.5 h-2.5 mr-1" />
                                ) : assignment.status === 'graded' ? (
                                  <Award className="w-2.5 h-2.5 mr-1" />
                                ) : (
                                  <Clock className="w-2.5 h-2.5 mr-1" />
                                )}
                                {assignment.status.charAt(0).toUpperCase() + assignment.status.slice(1)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          )}

          {activeTab === 'assignments' && (
            <div>
              {/* Banner for Assignments Section */}
              <div className="bg-gradient-to-r from-blue-500 via-indigo-600 to-purple-700 rounded-lg p-4 mb-5 shadow-md backdrop-blur-sm border border-white/20 relative overflow-hidden -mt-5">
                <div className="absolute -top-6 -right-6 w-24 h-24 bg-white/10 rounded-full"></div>
                <div className="absolute -bottom-6 -left-6 w-20 h-20 bg-white/10 rounded-full"></div>
                <div className="absolute top-4 right-4 w-8 h-8 bg-white/10 rotate-45"></div>

                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-white mb-1">My Assignments</h2>
                    <p className="text-blue-100 text-xs mb-2">Manage your tasks and track progress</p>
                    <div className="flex flex-wrap gap-2 mt-2">
                      <div className="flex items-center bg-white/10 rounded-full px-2.5 py-1">
                        <div className="w-2 h-2 bg-blue-400 rounded-full mr-1.5"></div>
                        <span className="text-[10px] text-white font-medium">{assignments.length} Total</span>
                      </div>
                      <div className="flex items-center bg-white/10 rounded-full px-2.5 py-1">
                        <div className="w-2 h-2 bg-green-400 rounded-full mr-1.5"></div>
                        <span className="text-[10px] text-white font-medium">{assignments.filter(a => a.status === 'submitted' || a.status === 'graded').length} Completed</span>
                      </div>
                      <div className="flex items-center bg-white/10 rounded-full px-2.5 py-1">
                        <div className="w-2 h-2 bg-amber-400 rounded-full mr-1.5"></div>
                        <span className="text-[10px] text-white font-medium">{assignments.filter(a => a.status === 'pending').length} Pending</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="bg-white/20 rounded-lg p-2">
                      <FileText className="w-5 h-5 text-white" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Assignment Status Cards in Single Row - Updated colors and geometric designs */}
              <div className="flex gap-5 mb-7">
                <div className="flex-1 bg-gradient-to-br from-blue-600 to-indigo-500 rounded-md p-4 shadow-sm border border-blue-200/30 backdrop-blur-sm text-white relative overflow-hidden">
                  {/* Geometric design elements */}
                  <div className="absolute -top-5 -right-5 w-16 h-16 bg-white/10 rounded-full"></div>
                  <div className="absolute -bottom-5 -left-5 w-14 h-14 bg-white/10 rounded-full"></div>
                  <div className="absolute top-3.5 right-3.5 w-5.5 h-5.5 bg-white/20 rotate-45"></div>

                  <div className="flex items-center justify-between relative z-10">
                    <div>
                      <p className="text-blue-100 text-[11px]">Total Assignments</p>
                      <p className="text-xl font-bold mt-2.5">{assignments.length}</p>
                    </div>
                    <FileText className="w-7 h-7 text-blue-200" />
                  </div>
                </div>

                <div className="flex-1 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-md p-4 shadow-sm border border-indigo-200/30 backdrop-blur-sm text-white relative overflow-hidden">
                  {/* Geometric design elements */}
                  <div className="absolute -top-5 -right-5 w-16 h-16 bg-white/10 rounded-full"></div>
                  <div className="absolute -bottom-5 -left-5 w-14 h-14 bg-white/10 rounded-full"></div>
                  <div className="absolute top-3.5 right-3.5 w-5.5 h-5.5 bg-white/20 rotate-45"></div>

                  <div className="flex items-center justify-between relative z-10">
                    <div>
                      <p className="text-indigo-100 text-[11px]">Completed</p>
                      <p className="text-xl font-bold mt-2.5">{assignments.filter(a => a.status === 'submitted' || a.status === 'graded').length}</p>
                    </div>
                    <CheckCircle className="w-7 h-7 text-indigo-200" />
                  </div>
                </div>

                <div className="flex-1 bg-gradient-to-br from-violet-600 to-purple-500 rounded-md p-4 shadow-sm border border-violet-200/30 backdrop-blur-sm text-white relative overflow-hidden">
                  {/* Geometric design elements */}
                  <div className="absolute -top-5 -right-5 w-16 h-16 bg-white/10 rounded-full"></div>
                  <div className="absolute -bottom-5 -left-5 w-14 h-14 bg-white/10 rounded-full"></div>
                  <div className="absolute top-3.5 right-3.5 w-5.5 h-5.5 bg-white/20 rotate-45"></div>

                  <div className="flex items-center justify-between relative z-10">
                    <div>
                      <p className="text-violet-100 text-[11px]">Pending</p>
                      <p className="text-xl font-bold mt-2.5">{assignments.filter(a => a.status === 'pending').length}</p>
                    </div>
                    <Clock className="w-7 h-7 text-violet-200" />
                  </div>
                </div>

                <div className="flex-1 bg-gradient-to-br from-indigo-600 to-indigo-500 rounded-md p-4 shadow-sm border border-indigo-200/30 backdrop-blur-sm text-white relative overflow-hidden">
                  {/* Geometric design elements */}
                  <div className="absolute -top-5 -right-5 w-16 h-16 bg-white/10 rounded-full"></div>
                  <div className="absolute -bottom-5 -left-5 w-14 h-14 bg-white/10 rounded-full"></div>
                  <div className="absolute top-3.5 right-3.5 w-5.5 h-5.5 bg-white/20 rotate-45"></div>

                  <div className="flex items-center justify-between relative z-10">
                    <div>
                      <p className="text-indigo-100 text-[11px]">High Priority</p>
                      <p className="text-xl font-bold mt-2.5">{assignments.filter(a => a.priority === 'high').length}</p>
                    </div>
                    <AlertCircle className="w-7 h-7 text-indigo-200" />
                  </div>
                </div>
              </div>

              {/* Assignments Table - With new colors and geometric designs */}
              <div className="bg-white rounded-md shadow-sm border border-gray-100 overflow-hidden relative">
                {/* Geometric background elements */}
                <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-blue-600 to-indigo-500"></div>
                <div className="absolute -top-4 -right-4 w-20 h-20 bg-indigo-500/10 rounded-full"></div>
                <div className="absolute -bottom-4 -left-4 w-16 h-16 bg-purple-500/10 rounded-full"></div>
                <div className="absolute top-6 right-6 w-6 h-6 bg-indigo-500/20 rotate-45"></div>

                <div className="overflow-x-auto relative z-10">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gradient-to-r from-blue-50 to-indigo-50">
                      <tr>
                        <th scope="col" className="px-3 py-2 text-left text-[10px] font-semibold text-indigo-700 uppercase tracking-wider">Assignment</th>
                        <th scope="col" className="px-3 py-2 text-left text-[10px] font-semibold text-indigo-700 uppercase tracking-wider">Subject</th>
                        <th scope="col" className="px-3 py-2 text-left text-[10px] font-semibold text-indigo-700 uppercase tracking-wider">Due Date</th>
                        <th scope="col" className="px-3 py-2 text-left text-[10px] font-semibold text-indigo-700 uppercase tracking-wider">Priority</th>
                        <th scope="col" className="px-3 py-2 text-left text-[10px] font-semibold text-indigo-700 uppercase tracking-wider">Status</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-100">
                      {assignments.map((assignment) => {
                        // Map subjects to icons
                        const subjectIcons = {
                          'Mathematics': Calculator,
                          'Science': FlaskConical,
                          'English': PenTool,
                          'Geography': Globe,
                          'Music': Music,
                          'Art': Palette
                        };

                        const SubjectIcon = subjectIcons[assignment.subject] || BookOpen;

                        // Map assignment types to icons
                        const assignmentTypeIcons = {
                          'Exercises': FileText,
                          'Report': FileText,
                          'Essay': PenTool,
                          'Paper': FileText,
                          'Project': Palette,
                          'Patterns': Globe
                        };

                        // Extract assignment type from title for icon mapping
                        const assignmentType = assignment.title.split(' - ')[0] || assignment.title.split(' ')[0];
                        const AssignmentIcon = assignmentTypeIcons[assignmentType] || FileText;

                        return (
                          <tr key={assignment.id} className="hover:bg-indigo-50/50 transition-all duration-200">
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <div className="flex items-center">
                                <AssignmentIcon className="w-3 h-3 text-indigo-500 mr-2" />
                                <div className="text-[10px] font-medium text-gray-900">{assignment.title}</div>
                              </div>
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <div className="flex items-center">
                                <SubjectIcon className="w-3 h-3 text-indigo-500 mr-2" />
                                <div className="text-[10px] text-gray-800">{assignment.subject}</div>
                              </div>
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap text-[10px] text-gray-800">{assignment.dueDisplay}</td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <span className={`px-1.5 py-0.5 text-[8px] font-semibold rounded-full inline-flex items-center ${assignment.priority === 'high' ? 'bg-red-100 text-red-800 border border-red-200' : assignment.priority === 'medium' ? 'bg-amber-100 text-amber-800 border border-amber-200' : 'bg-green-100 text-green-800 border border-green-200'}`}>
                                <div className={`w-1 h-1 rounded-full mr-1 ${assignment.priority === 'high' ? 'bg-red-500' : assignment.priority === 'medium' ? 'bg-amber-500' : 'bg-green-500'}`}></div>
                                {assignment.priority.charAt(0).toUpperCase() + assignment.priority.slice(1)}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <span className={`px-1.5 py-0.5 text-[8px] font-semibold rounded-full inline-flex items-center ${assignment.status === 'submitted' ? 'bg-indigo-100 text-indigo-800 border border-indigo-200' : assignment.status === 'graded' ? 'bg-blue-100 text-blue-800 border border-blue-200' : 'bg-amber-100 text-amber-800 border border-amber-200'}`}>
                                {assignment.status === 'submitted' ? (
                                  <CheckCircle className="w-2.5 h-2.5 mr-1" />
                                ) : assignment.status === 'graded' ? (
                                  <Award className="w-2.5 h-2.5 mr-1" />
                                ) : (
                                  <Clock className="w-2.5 h-2.5 mr-1" />
                                )}
                                {assignment.status.charAt(0).toUpperCase() + assignment.status.slice(1)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'attendance' && (
            <div>
              {/* Banner for Attendance Section */}
              <div className="bg-gradient-to-r from-blue-600 via-indigo-500 to-indigo-600 rounded-md p-4 mb-5 shadow-sm backdrop-blur-sm border border-white/20 relative overflow-hidden -mt-5">
                <div className="absolute -top-5 -right-5 w-20 h-20 bg-white/10 rounded-full"></div>
                <div className="absolute -bottom-5 -left-5 w-16 h-16 bg-white/10 rounded-full"></div>
                <div className="absolute top-4 right-4 w-7 h-7 bg-white/10 rotate-45"></div>

                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-white mb-1.5">Attendance Records</h2>
                    <p className="text-xs text-blue-100 mb-2">Track your attendance and punctuality</p>
                    <div className="flex flex-wrap gap-2 mt-2">
                      <div className="flex items-center bg-white/10 rounded-full px-2.5 py-1">
                        <div className="w-2 h-2 bg-green-400 rounded-full mr-1.5"></div>
                        <span className="text-[10px] text-white font-medium">{getOverallAttendance()}% Overall</span>
                      </div>
                      <div className="flex items-center bg-white/10 rounded-full px-2.5 py-1">
                        <div className="w-2 h-2 bg-blue-400 rounded-full mr-1.5"></div>
                        <span className="text-[10px] text-white font-medium">{getPerfectStreak()} Perfect Streak</span>
                      </div>
                      <div className="flex items-center bg-white/10 rounded-full px-2.5 py-1">
                        <div className="w-2 h-2 bg-amber-400 rounded-full mr-1.5"></div>
                        <span className="text-[10px] text-white font-medium">{getLateEntries()} Late Entries</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="bg-white/20 rounded-md p-2">
                      <UserCheck className="w-5 h-5 text-white" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Attendance Summary Cards - Enhanced design */}
              <div className="grid grid-cols-4 gap-3 mb-7">
                <div className="bg-gradient-to-br from-blue-600 to-indigo-500 rounded-md p-3 shadow-sm border border-blue-200/30 backdrop-blur-sm text-white relative overflow-hidden transition-transform duration-300 hover:scale-[1.02] hover:shadow-md">
                  <div className="absolute -top-5 -right-5 w-16 h-16 bg-white/10 rounded-full"></div>
                  <div className="absolute -bottom-5 -left-5 w-14 h-14 bg-white/10 rounded-full"></div>
                  {/* Additional geometric elements */}
                  <div className="absolute top-2.5 right-2.5 w-3.5 h-3.5 border border-white/20 rotate-45"></div>
                  <div className="absolute bottom-2.5 left-2.5 w-2.5 h-2.5 bg-white/10 rounded-full"></div>
                  <div className="absolute top-7 left-3.5 w-4.5 h-4.5 border border-white/15"></div>
                  <div className="absolute bottom-5.5 right-3.5 w-2.5 h-2.5 bg-white/10 rotate-45"></div>
                  <div className="flex items-center justify-between relative z-10">
                    <div>
                      <p className="text-[11px] text-blue-100 flex items-center gap-1">
                        <UserCheck className="w-3.5 h-3.5" />
                        Overall Attendance
                      </p>
                      <p className="text-2xl font-bold mt-2">{getOverallAttendance()}%</p>
                      <p className="text-blue-100 text-[9px] mt-1">{studentData.attendancePercentage > 75 ? 'Good performance' : ' Needs attention'}</p>
                    </div>
                    <div className="bg-white/20 rounded-full p-2 backdrop-blur-sm">
                      <UserCheck className="w-5 h-5 text-white" />
                    </div>
                  </div>
                </div>

                <div className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-md p-4 shadow-sm border border-indigo-200/30 backdrop-blur-sm text-white relative overflow-hidden transition-transform duration-300 hover:scale-[1.02] hover:shadow-md">
                  <div className="absolute -top-5 -right-5 w-16 h-16 bg-white/10 rounded-full"></div>
                  <div className="absolute -bottom-5 -left-5 w-14 h-14 bg-white/10 rounded-full"></div>
                  {/* Additional geometric elements */}
                  <div className="absolute top-2.5 right-2.5 w-3.5 h-3.5 border border-white/20 rotate-45"></div>
                  <div className="absolute bottom-2.5 left-2.5 w-2.5 h-2.5 bg-white/10 rounded-full"></div>
                  <div className="absolute top-7 left-3.5 w-4.5 h-4.5 border border-white/15"></div>
                  <div className="absolute bottom-5.5 right-3.5 w-2.5 h-2.5 bg-white/10 rotate-45"></div>
                  <div className="flex items-center justify-between relative z-10">
                    <div>
                      <p className="text-[11px] text-indigo-100 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        This Month
                      </p>
                      <p className="text-2xl font-bold mt-2">{studentData.attendancePercentage}%</p>
                      <p className="text-indigo-100 text-[9px] mt-1">{studentData.attendancePercentage > 90 ? 'Consistent' : 'Keep going'}</p>
                    </div>
                    <div className="bg-white/20 rounded-full p-2 backdrop-blur-sm">
                      <Calendar className="w-5 h-5 text-white" />
                    </div>
                  </div>
                </div>

                <div className="bg-gradient-to-br from-violet-600 to-purple-500 rounded-md p-4 shadow-sm border border-violet-200/30 backdrop-blur-sm text-white relative overflow-hidden transition-transform duration-300 hover:scale-[1.02] hover:shadow-md">
                  <div className="absolute -top-5 -right-5 w-16 h-16 bg-white/10 rounded-full"></div>
                  <div className="absolute -bottom-5 -left-5 w-14 h-14 bg-white/10 rounded-full"></div>
                  {/* Additional geometric elements */}
                  <div className="absolute top-2.5 right-2.5 w-3.5 h-3.5 border border-white/20 rotate-45"></div>
                  <div className="absolute bottom-2.5 left-2.5 w-2.5 h-2.5 bg-white/10 rounded-full"></div>
                  <div className="absolute top-7 left-3.5 w-4.5 h-4.5 border border-white/15"></div>
                  <div className="absolute bottom-5.5 right-3.5 w-2.5 h-2.5 bg-white/10 rotate-45"></div>
                  <div className="flex items-center justify-between relative z-10">
                    <div>
                      <p className="text-[11px] text-violet-100 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        Late Entries
                      </p>
                      <p className="text-2xl font-bold mt-2">{getLateEntries()}</p>
                      <p className="text-violet-100 text-[9px] mt-1">This month</p>
                    </div>
                    <div className="bg-white/20 rounded-full p-2 backdrop-blur-sm">
                      <Clock className="w-5 h-5 text-white" />
                    </div>
                  </div>
                </div>

                <div className="bg-gradient-to-br from-blue-500 to-indigo-600 rounded-md p-4 shadow-sm border border-blue-200/30 backdrop-blur-sm text-white relative overflow-hidden transition-transform duration-300 hover:scale-[1.02] hover:shadow-md">
                  <div className="absolute -top-5 -right-5 w-16 h-16 bg-white/10 rounded-full"></div>
                  <div className="absolute -bottom-5 -left-5 w-14 h-14 bg-white/10 rounded-full"></div>
                  {/* Additional geometric elements */}
                  <div className="absolute top-2.5 right-2.5 w-3.5 h-3.5 border border-white/20 rotate-45"></div>
                  <div className="absolute bottom-2.5 left-2.5 w-2.5 h-2.5 bg-white/10 rounded-full"></div>
                  <div className="absolute top-7 left-3.5 w-4.5 h-4.5 border border-white/15"></div>
                  <div className="absolute bottom-5.5 right-3.5 w-2.5 h-2.5 bg-white/10 rotate-45"></div>
                  <div className="flex items-center justify-between relative z-10">
                    <div>
                      <p className="text-[11px] text-blue-100 flex items-center gap-1">
                        <Award className="w-3.5 h-3.5" />
                        Perfect Streak
                      </p>
                      <p className="text-2xl font-bold mt-2">{getPerfectStreak()} days</p>
                      <p className="text-blue-100 text-[9px] mt-1">Consecutive perfect</p>
                    </div>
                    <div className="bg-white/20 rounded-full p-2 backdrop-blur-sm">
                      <Award className="w-5 h-5 text-white" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Weekly Attendance Chart - Enhanced Visualization */}
              <div className="bg-white rounded-md shadow-sm border border-gray-100 p-4 mb-6 relative overflow-hidden">
                {/* Geometric background elements */}
                <div className="absolute top-0 right-0 w-20 h-20">
                  <div className="absolute top-2 right-2 w-3 h-3 border border-blue-500/10 rotate-45"></div>
                  <div className="absolute top-4 right-4 w-2 h-2 bg-indigo-500/5 rounded-full"></div>
                </div>
                <div className="absolute bottom-0 left-0 w-20 h-20">
                  <div className="absolute bottom-2 left-2 w-2 h-2 bg-blue-500/10 rounded-full"></div>
                  <div className="absolute bottom-4 left-4 w-3 h-3 border border-indigo-500/10"></div>
                </div>
                <div className="flex items-center justify-between mb-4 relative z-10">
                  <h3 className="font-bold text-gray-900 text-[11px]">Weekly Attendance</h3>
                  <div className="flex gap-1">
                    <span className="px-1.5 py-0.5 bg-blue-100 text-blue-800 text-[9px] font-medium rounded-full">Last 7 Days</span>
                  </div>
                </div>
                <div className="h-32 mt-4 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[...attendanceRecords]
                        .sort((a, b) => new Date(a.date) - new Date(b.date))
                        .slice(-7)
                        .map(r => ({
                          ...r,
                          value: 100
                        }))
                      }
                      margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                      <XAxis
                        dataKey="day"
                        tickFormatter={(val) => val.substring(0, 3)}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 9, fill: '#9ca3af' }}
                        dy={5}
                      />
                      <YAxis hide domain={[0, 100]} />
                      <Tooltip
                        cursor={{ fill: '#f9fafb' }}
                        content={({ active, payload, label }) => {
                          if (active && payload && payload.length) {
                            const data = payload[0].payload;
                            return (
                              <div className="bg-white p-2 border border-blue-100 shadow-lg rounded-lg">
                                <p className="text-[10px] font-bold text-gray-700">{data.date}</p>
                                <div className="flex items-center gap-1.5 mt-1">
                                  <div className={`w-1.5 h-1.5 rounded-full ${data.status === 'present' ? 'bg-green-500' :
                                    data.status === 'absent' ? 'bg-red-500' :
                                      data.status === 'late' ? 'bg-yellow-500' : 'bg-gray-400'
                                    }`}></div>
                                  <span className="text-[9px] text-gray-600 capitalize font-medium">
                                    {data.status} • {data.time}
                                  </span>
                                </div>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <Bar dataKey="value" radius={[4, 4, 4, 4]} barSize={16}>
                        {
                          [...attendanceRecords]
                            .sort((a, b) => new Date(a.date) - new Date(b.date))
                            .slice(-7)
                            .map((entry, index) => (
                              <Cell
                                key={`cell-${index}`}
                                fill={
                                  entry.status === 'present' ? '#22c55e' :
                                    entry.status === 'absent' ? '#ef4444' :
                                      entry.status === 'late' ? '#f97316' :
                                        '#9ca3af'
                                }
                              />
                            ))
                        }
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex justify-center gap-3 mt-3">
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    <span className="text-[8px] text-gray-600">Present</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                    <span className="text-[8px] text-gray-600">Absent</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
                    <span className="text-[8px] text-gray-600">Late</span>
                  </div>
                </div>
              </div>

              {/* 6-Month Attendance Trend - Enhanced Visualization */}
              <div className="bg-white rounded-md shadow-sm border border-gray-100 p-4 mb-6 relative overflow-hidden">
                {/* Geometric background elements */}
                <div className="absolute top-0 right-0 w-24 h-24">
                  <div className="absolute top-2 right-2 w-4 h-4 border border-indigo-500/10 rotate-45"></div>
                  <div className="absolute top-4 right-4 w-2 h-2 bg-blue-500/5 rounded-full"></div>
                  <div className="absolute top-6 right-1 w-3 h-3 border border-blue-500/10"></div>
                </div>
                <div className="absolute bottom-0 left-0 w-24 h-24">
                  <div className="absolute bottom-2 left-2 w-3 h-3 border border-indigo-500/10 rotate-45"></div>
                  <div className="absolute bottom-4 left-4 w-2 h-2 bg-blue-500/5 rounded-full"></div>
                  <div className="absolute bottom-6 left-1 w-4 h-4 border border-blue-500/10"></div>
                </div>
                <div className="flex items-center justify-between mb-4 relative z-10">
                  <h3 className="font-bold text-gray-900 text-[11px]">6-Month Attendance Trend</h3>
                  <div className="flex gap-1">
                    <span className="px-1.5 py-0.5 bg-indigo-100 text-indigo-800 text-[9px] font-medium rounded-full">Jan - Jun 2024</span>
                  </div>
                </div>
                <div className="flex items-center justify-center h-32 mt-4 bg-gray-50 rounded border border-dashed border-gray-200">
                  <span className="text-[10px] text-gray-400">Monthly trend analysis coming soon</span>
                </div>
                <div className="flex justify-center gap-3 mt-3">
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                    <span className="text-[8px] text-gray-600">Present</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 bg-indigo-500 rounded-full"></div>
                    <span className="text-[8px] text-gray-600">Late</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                    <span className="text-[8px] text-gray-600">Absent</span>
                  </div>
                </div>
              </div>

              {/* Date Range Filter */}
              <div className="bg-white rounded-md shadow-sm border border-gray-100 p-4 mb-5 relative overflow-hidden">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <h3 className="font-bold text-gray-900 text-[11px]">Filter Attendance Records</h3>
                  <div className="flex flex-col md:flex-row gap-3">
                    <div className="flex flex-col">
                      <label className="text-[9px] text-gray-600 mb-1">Start Date</label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="px-2 py-1 border border-gray-300 rounded text-[10px] focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                    <div className="flex flex-col">
                      <label className="text-[9px] text-gray-600 mb-1">End Date</label>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="px-2 py-1 border border-gray-300 rounded text-[10px] focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                    <div className="flex items-end gap-2">
                      <button
                        onClick={applyDateFilter}
                        className="px-3 py-1 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded text-[10px] hover:from-blue-600 hover:to-indigo-700 transition-all"
                      >
                        Apply Filter
                      </button>
                      <button
                        onClick={resetDateFilter}
                        className="px-3 py-1 bg-gray-100 text-gray-700 rounded text-[10px] hover:bg-gray-200 transition-all"
                      >
                        Reset
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Attendance Details Table */}
              <div className="bg-white rounded-lg shadow-sm border border-gray-100 overflow-hidden relative">
                {/* Geometric background elements */}
                <div className="absolute top-0 right-0 w-32 h-32">
                  <div className="absolute top-3 right-3 w-4 h-4 border border-indigo-500/10 rotate-45"></div>
                  <div className="absolute top-5 right-5 w-2 h-2 bg-blue-500/5 rounded-full"></div>
                </div>
                <div className="absolute bottom-0 left-0 w-32 h-32">
                  <div className="absolute bottom-3 left-3 w-3 h-3 border border-blue-500/10"></div>
                  <div className="absolute bottom-5 left-5 w-2 h-2 bg-indigo-500/5 rounded-full"></div>
                </div>
                <div className="overflow-x-auto relative z-10">
                  <table className="min-w-full divide-y divide-gray-100">
                    <thead className="bg-gradient-to-r from-blue-50 to-indigo-50">
                      <tr>
                        <th scope="col" className="px-3 py-2 text-left text-[10px] font-semibold text-indigo-700 uppercase tracking-wider">Date</th>
                        <th scope="col" className="px-3 py-2 text-left text-[10px] font-semibold text-indigo-700 uppercase tracking-wider">Day</th>
                        <th scope="col" className="px-3 py-2 text-left text-[10px] font-semibold text-indigo-700 uppercase tracking-wider">Status</th>
                        <th scope="col" className="px-3 py-2 text-left text-[10px] font-semibold text-indigo-700 uppercase tracking-wider">Time</th>

                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-50">
                      {filterAttendanceRecords(attendanceRecords).map((record, index) => (
                        <tr key={index} className="hover:bg-indigo-50/50 transition-all duration-200">
                          <td className="px-3 py-2.5 whitespace-nowrap text-[10px] font-medium text-gray-900">{record.date}</td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-[10px] text-gray-800">{record.day}</td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <span className={`px-1.5 py-0.5 text-[8px] font-semibold rounded-full inline-flex items-center ${record.status === 'present' ? 'bg-green-100 text-green-800 border border-green-200' : record.status === 'late' ? 'bg-yellow-100 text-yellow-800 border border-yellow-200' : record.status === 'absent' ? 'bg-red-100 text-red-800 border border-red-200' : 'bg-gray-100 text-gray-800 border border-gray-200'}`}>
                              {record.status === 'present' ? (
                                <CheckCircle className="w-2.5 h-2.5 mr-1 text-green-500" />
                              ) : record.status === 'late' ? (
                                <Clock className="w-2.5 h-2.5 mr-1 text-yellow-500" />
                              ) : record.status === 'absent' ? (
                                <X className="w-2.5 h-2.5 mr-1 text-red-500" />
                              ) : (
                                <Calendar className="w-2.5 h-2.5 mr-1 text-gray-500" />
                              )}
                              {record.status.charAt(0).toUpperCase() + record.status.slice(1)}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-[10px] text-gray-800">{record.time}</td>

                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {filterAttendanceRecords(attendanceRecords).length === 0 && (
                    <div className="text-center py-8 text-gray-500 text-[10px]">
                      No attendance records found for the selected date range.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'grades' && (
            <div>
              {/* Banner for Grades Section - Matched dashboard size */}
              <div className="bg-gradient-to-r from-blue-600 via-indigo-500 to-indigo-600 rounded-md p-4 mb-5 shadow-sm backdrop-blur-sm border border-white/20 relative overflow-hidden -mt-5">
                <div className="absolute -top-5 -right-5 w-20 h-20 bg-white/10 rounded-full"></div>
                <div className="absolute -bottom-5 -left-5 w-16 h-16 bg-white/10 rounded-full"></div>
                <div className="absolute top-4 right-4 w-7 h-7 bg-white/10 rotate-45"></div>

                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-white mb-1.5">Academic Performance</h2>
                    <p className="text-xs text-blue-100 mb-2">Track your grades and academic progress</p>
                    <div className="flex flex-wrap gap-2 mt-2">
                      <div className="flex items-center bg-white/10 rounded-full px-2.5 py-1">
                        <div className="w-2 h-2 bg-blue-400 rounded-full mr-1.5"></div>
                        <span className="text-[10px] text-white font-medium">87.5% Average Score</span>
                      </div>
                      <div className="flex items-center bg-white/10 rounded-full px-2.5 py-1">
                        <div className="w-2 h-2 bg-green-400 rounded-full mr-1.5"></div>
                        <span className="text-[10px] text-white font-medium">5th Class Rank</span>
                      </div>
                      <div className="flex items-center bg-white/10 rounded-full px-2.5 py-1">
                        <div className="w-2 h-2 bg-purple-400 rounded-full mr-1.5"></div>
                        <span className="text-[10px] text-white font-medium">4 Core Subjects</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="bg-white/20 rounded-md p-2">
                      <Award className="w-5 h-5 text-white" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Grade Status Cards in Single Row - Matched dashboard size */}
              <div className="flex gap-5 mb-7">
                <div className="flex-1 bg-gradient-to-br from-indigo-500 to-blue-600 rounded-md p-4 shadow-sm border border-indigo-200/30 backdrop-blur-sm text-white relative overflow-hidden">
                  <div className="absolute -top-5 -right-5 w-16 h-16 bg-white/10 rounded-full"></div>
                  <div className="absolute -bottom-5 -left-5 w-14 h-14 bg-white/10 rounded-full"></div>
                  <div className="flex items-center justify-between relative z-10">
                    <div>
                      <p className="text-[11px] text-indigo-100">Behavior</p>
                      <p className="text-lg font-bold mt-2.5">Good</p>
                    </div>
                    <UserCheck className="w-7 h-7 text-indigo-200 relative z-10" />
                  </div>
                </div>

                <div className="flex-1 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-md p-4 shadow-sm border border-indigo-200/30 backdrop-blur-sm text-white relative overflow-hidden">
                  <div className="absolute -top-5 -right-5 w-16 h-16 bg-white/10 rounded-full"></div>
                  <div className="absolute -bottom-5 -left-5 w-14 h-14 bg-white/10 rounded-full"></div>
                  <div className="flex items-center justify-between relative z-10">
                    <div>
                      <p className="text-[11px] text-indigo-100">Average Score</p>
                      <p className="text-lg font-bold mt-2.5">87.5%</p>
                    </div>
                    <Award className="w-7 h-7 text-indigo-200 relative z-10" />
                  </div>
                </div>

                <div className="flex-1 bg-gradient-to-br from-violet-600 to-purple-500 rounded-md p-4 shadow-sm border border-violet-200/30 backdrop-blur-sm text-white relative overflow-hidden">
                  <div className="absolute -top-5 -right-5 w-16 h-16 bg-white/10 rounded-full"></div>
                  <div className="absolute -bottom-5 -left-5 w-14 h-14 bg-white/10 rounded-full"></div>
                  <div className="flex items-center justify-between relative z-10">
                    <div>
                      <p className="text-[11px] text-violet-100">Class Rank</p>
                      <p className="text-lg font-bold mt-2.5">5th</p>
                    </div>
                    <Users className="w-7 h-7 text-violet-200 relative z-10" />
                  </div>
                </div>

                <div className="flex-1 bg-gradient-to-br from-indigo-600 to-indigo-500 rounded-md p-4 shadow-sm border border-indigo-200/30 backdrop-blur-sm text-white relative overflow-hidden">
                  <div className="absolute -top-5 -right-5 w-16 h-16 bg-white/10 rounded-full"></div>
                  <div className="absolute -bottom-5 -left-5 w-14 h-14 bg-white/10 rounded-full"></div>
                  <div className="flex items-center justify-between relative z-10">
                    <div>
                      <p className="text-[11px] text-indigo-100">Total Subjects</p>
                      <p className="text-lg font-bold mt-2.5">4</p>
                    </div>
                    <BookOpen className="w-7 h-7 text-indigo-200 relative z-10" />
                  </div>
                </div>
              </div>

              {/* Grades Table - Matched dashboard size */}
              <div className="bg-white rounded-md shadow-sm border border-gray-100 overflow-hidden relative">
                <div className="overflow-x-auto relative z-10">
                  <table className="min-w-full divide-y divide-gray-100">
                    <thead className="bg-gradient-to-r from-blue-50 to-indigo-50">
                      <tr>
                        <th scope="col" className="px-3 py-2 text-left text-[10px] font-semibold text-indigo-700 uppercase tracking-wider">Subject</th>
                        <th scope="col" className="px-3 py-2 text-left text-[10px] font-semibold text-indigo-700 uppercase tracking-wider">Score</th>
                        <th scope="col" className="px-3 py-2 text-left text-[10px] font-semibold text-indigo-700 uppercase tracking-wider">Grade</th>
                        <th scope="col" className="px-3 py-2 text-left text-[10px] font-semibold text-indigo-700 uppercase tracking-wider">Performance</th>
                        <th scope="col" className="px-3 py-2 text-left text-[10px] font-semibold text-indigo-700 uppercase tracking-wider">Teacher</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-50">
                      {/* Placeholder for dynamic grade data */}
                      <tr>
                        <td colSpan="5" className="px-3 py-8 text-center text-gray-500 text-sm">
                          Grades are actively being updated. Please check back later.
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'notices' && (
            <div>
              {/* Banner for Notices Section */}
              <div className="bg-gradient-to-r from-blue-600 via-indigo-500 to-indigo-600 rounded-md p-4 mb-5 shadow-sm backdrop-blur-sm border border-white/20 relative overflow-hidden -mt-5">
                <div className="absolute -top-5 -right-5 w-20 h-20 bg-white/10 rounded-full"></div>
                <div className="absolute -bottom-5 -left-5 w-16 h-16 bg-white/10 rounded-full"></div>
                <div className="absolute top-4 right-4 w-7 h-7 bg-white/10 rotate-45"></div>

                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-white mb-1.5">Important Notices</h2>
                    <p className="text-xs text-blue-100 mb-2">Stay updated with the latest announcements and events</p>
                    <div className="flex flex-wrap gap-2 mt-2">
                      <div className="flex items-center bg-white/10 rounded-full px-2.5 py-1">
                        <div className="w-2 h-2 bg-blue-400 rounded-full mr-1.5"></div>
                        <span className="text-[10px] text-white font-medium">{notices.length} Active Notice{notices.length !== 1 ? 's' : ''}</span>
                      </div>
                      <div className="flex items-center bg-white/10 rounded-full px-2.5 py-1">
                        <div className="w-2 h-2 bg-green-400 rounded-full mr-1.5"></div>
                        <span className="text-[10px] text-white font-medium">
                          {notices.filter(n => new Date(n.date) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)).length} New This Week
                        </span>
                      </div>
                      <div className="flex items-center bg-white/10 rounded-full px-2.5 py-1">
                        <div className="w-2 h-2 bg-purple-400 rounded-full mr-1.5"></div>
                        <span className="text-[10px] text-white font-medium">General Updates</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="bg-white/20 rounded-md p-2">
                      <AlertCircle className="w-5 h-5 text-white" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-bold text-gray-900">Notice Board</h2>
                  <p className="text-gray-600 text-[10px]">All important announcements and updates</p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="space-y-3">
                  {notices.length > 0 ? (
                    notices.map((notice) => (
                      <div key={notice._id} className="bg-white rounded border border-gray-200 p-3">
                        <div className="flex items-start justify-between mb-2">
                          <h3 className="font-bold text-gray-900 text-[11px]">{notice.title}</h3>
                          <span className={`px-1.5 py-0.5 text-[8px] font-medium rounded-full whitespace-nowrap ${notice.priority === 'High' ? 'bg-red-100 text-red-800' :
                            notice.priority === 'Medium' ? 'bg-amber-100 text-amber-800' :
                              'bg-blue-100 text-blue-800'
                            }`}>
                            {notice.priority || 'General'}
                          </span>
                        </div>
                        <p className="text-gray-600 text-[10px] mb-2">{notice.content}</p>
                        <div className="flex items-center justify-between text-[9px] text-gray-500">
                          <span>{notice.audience}</span>
                          <span>{new Date(notice.date).toLocaleDateString()}</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-8 text-gray-500 text-[10px]">
                      No notices at this time.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}



          {activeTab === 'classes' && (
            <div>
              {/* Banner for Classes Section */}
              <div className="bg-gradient-to-r from-blue-600 via-indigo-500 to-indigo-600 rounded-md p-4 mb-5 shadow-sm backdrop-blur-sm border border-white/20 relative overflow-hidden -mt-5">
                <div className="absolute -top-5 -right-5 w-20 h-20 bg-white/10 rounded-full"></div>
                <div className="absolute -bottom-5 -left-5 w-16 h-16 bg-white/10 rounded-full"></div>
                <div className="absolute top-4 right-4 w-7 h-7 bg-white/10 rotate-45"></div>

                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-white mb-1.5">My Classes</h2>
                    <p className="text-xs text-blue-100 mb-2">View all your enrolled classes and subjects</p>
                    <div className="flex flex-wrap gap-2 mt-2">
                      <div className="flex items-center bg-white/10 rounded-full px-2.5 py-1">
                        <div className="w-2 h-2 bg-blue-400 rounded-full mr-1.5"></div>
                        <span className="text-[10px] text-white font-medium">{getClassCount()} Total Classes</span>
                      </div>
                      <div className="flex items-center bg-white/10 rounded-full px-2.5 py-1">
                        <div className="w-2 h-2 bg-green-400 rounded-full mr-1.5"></div>
                        <span className="text-[10px] text-white font-medium">All Active</span>
                      </div>
                      <div className="flex items-center bg-white/10 rounded-full px-2.5 py-1">
                        <div className="w-2 h-2 bg-purple-400 rounded-full mr-1.5"></div>
                        <span className="text-[10px] text-white font-medium">{getSubjectList()}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="bg-white/20 rounded-md p-2">
                      <BookOpen className="w-5 h-5 text-white" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Classes Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-3 gap-6 mb-6">
                {classData.length > 0 ? (
                  classData.map((cls, index) => (
                    <div key={index} className="bg-white rounded-md shadow-sm border border-gray-100 p-4 hover:shadow-md transition-shadow duration-300 relative overflow-hidden">
                      <div className="absolute -top-4 -right-4 w-16 h-16 bg-blue-500/10 rounded-full"></div>
                      <div className="absolute -bottom-4 -left-4 w-12 h-12 bg-indigo-500/10 rounded-full"></div>

                      <div className="relative z-10">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center">
                              <span className="text-white text-xs font-bold">{cls.name.substring(0, 1)}</span>
                            </div>
                            <div>
                              <h3 className="font-bold text-gray-900 text-[11px]">{cls.name}</h3>
                              <p className="text-gray-600 text-[10px]">{cls.teacher}</p>
                            </div>
                          </div>
                          <span className="px-2 py-1 bg-green-100 text-green-800 text-[9px] font-medium rounded-full">Active</span>
                        </div>

                        <div className="flex items-center justify-between mb-3">
                          <div className="text-[10px] text-gray-600">
                            <span className="font-medium">Room:</span> {cls.room}
                          </div>
                          <div className="text-[10px] text-gray-600">
                            <span className="font-medium">Period:</span> {cls.period}
                          </div>
                        </div>

                        <div className="pt-2 border-t border-gray-100">
                          <button
                            className="w-full py-1.5 bg-gradient-to-r from-blue-500 to-indigo-600 text-white text-[10px] font-medium rounded-md hover:from-blue-600 hover:to-indigo-700 transition-all opacity-50 cursor-not-allowed"
                            disabled
                          >
                            Details Unavailable
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="col-span-3 text-center py-10 text-gray-500 text-sm">
                    No classes enrolled yet.
                  </div>
                )}
              </div>
            </div>
          )}


          {activeTab === 'chatbot' && (
            <div>
              <RoleChatbot role="student" />
            </div>
          )}

          {activeTab === 'settings' && (
            <div>
              <div className="flex justify-between items-center mb-3">
                <div>
                  <h2 className="text-[10px] font-bold text-gray-900">Account Settings</h2>
                  <p className="text-gray-600 text-[9px]">Manage your profile and account preferences</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                {/* Profile Card - More compact */}
                <div className="lg:col-span-2 bg-white rounded-md shadow-sm border border-gray-100 p-3">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="relative">
                      <img
                        src={studentAvatar}
                        alt="Student Avatar"
                        className="w-10 h-10 rounded-lg object-cover shadow-md border-2 border-indigo-100"
                      />
                      <button
                        onClick={() => setShowAvatarModal(true)}
                        className="absolute bottom-0 right-0 bg-indigo-500 text-white p-1 rounded-full hover:bg-indigo-600 transition-all shadow-md"
                      >
                        <Edit className="w-2 h-2" />
                      </button>
                    </div>
                    <div>
                      <h3 className="text-[11px] font-bold text-gray-900">{profileData.name}</h3>
                      <p className="text-gray-600 text-[10px]">{profileData.class} • Roll #{profileData.rollNumber}</p>
                      <button
                        onClick={() => setShowAvatarModal(true)}
                        className="text-indigo-600 hover:text-indigo-700 text-[10px] font-medium mt-0.5"
                      >
                        Change Avatar
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div>
                      <label className="block text-[10px] font-medium text-gray-700 mb-0.5">Full Name</label>
                      <input
                        type="text"
                        value={profileData.name}
                        onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                        className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-300 text-[10px]"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-medium text-gray-700 mb-0.5">Email Address</label>
                      <input
                        type="email"
                        value={profileData.email}
                        onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
                        className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-300 text-[10px]"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-medium text-gray-700 mb-0.5">Class</label>
                      <input
                        type="text"
                        value={profileData.class}
                        onChange={(e) => setProfileData({ ...profileData, class: e.target.value })}
                        className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-300 text-[10px]"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-medium text-gray-700 mb-0.5">Roll Number</label>
                      <input
                        type="text"
                        value={profileData.rollNumber}
                        onChange={(e) => setProfileData({ ...profileData, rollNumber: e.target.value })}
                        className="w-full px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-300 text-[10px]"
                      />
                    </div>

                    <div className="flex gap-1 pt-2">
                      <button
                        onClick={() => {
                          setProfileData({
                            name: studentData.name,
                            email: 'sarah.johnson@example.com',
                            class: studentData.class,
                            rollNumber: studentData.rollNumber
                          });
                        }}
                        className="px-1.5 py-0.5 border border-gray-300 text-gray-700 rounded hover:bg-gray-50 transition-all text-[10px]"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => {
                          setStudentData({
                            ...studentData,
                            name: profileData.name,
                            class: profileData.class,
                            rollNumber: profileData.rollNumber
                          });
                          alert('Profile updated successfully!');
                        }}
                        className="px-1.5 py-0.5 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded hover:from-indigo-600 hover:to-purple-700 transition-all shadow-sm hover:shadow text-[10px]"
                      >
                        Save Changes
                      </button>
                    </div>
                  </div>
                </div>

                {/* Settings and Actions in a single row */}
                <div className="flex gap-3">
                  <div className="flex-1 bg-white rounded-md shadow-sm border border-gray-100 p-3">
                    <h3 className="text-[11px] font-bold text-gray-900 mb-2">Settings</h3>
                    <div className="space-y-2">
                      {/* Privacy Settings */}
                      <div>
                        <h4 className="text-[10px] font-medium text-gray-700 mb-1">Privacy</h4>
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] text-gray-600">Profile Visibility</span>
                            <select
                              className="text-[10px] border border-gray-300 rounded px-1.5 py-0.5"
                              value={settings.privacy.profileVisibility}
                              onChange={(e) => handlePrivacyChange('profileVisibility', e.target.value)}
                            >
                              <option value="public">Public</option>
                              <option value="friends">Friends</option>
                              <option value="private">Private</option>
                            </select>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] text-gray-600">Show Activity Status</span>
                            <label className="relative inline-flex items-center cursor-pointer">
                              <input
                                type="checkbox"
                                className="sr-only peer"
                                checked={settings.privacy.activityStatus}
                                onChange={() => handlePrivacyChange('activityStatus', !settings.privacy.activityStatus)}
                              />
                              <div className="w-6 h-3 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-2 after:w-2 after:transition-all peer-checked:bg-indigo-600"></div>
                            </label>
                          </div>
                        </div>
                      </div>

                      {/* Appearance Settings */}
                      <div>
                        <h4 className="text-[10px] font-medium text-gray-700 mb-1">Appearance</h4>
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] text-gray-600">Theme</span>
                            <select
                              className="text-[10px] border border-gray-300 rounded px-1.5 py-0.5"
                              value={settings.appearance.theme}
                              onChange={(e) => handleAppearanceChange('theme', e.target.value)}
                            >
                              <option value="light">Light</option>
                              <option value="dark">Dark</option>
                            </select>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] text-gray-600">Language</span>
                            <select
                              className="text-[10px] border border-gray-300 rounded px-1.5 py-0.5"
                              value={settings.appearance.language}
                              onChange={(e) => handleAppearanceChange('language', e.target.value)}
                            >
                              <option value="en">English</option>
                              <option value="pa">Punjabi</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 bg-white rounded-md shadow-sm border border-gray-100 p-3">
                    <h3 className="text-[11px] font-bold text-gray-900 mb-2">Security</h3>
                    <div className="space-y-2">
                      {/* Security Settings */}
                      <div>
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] text-gray-600">Two-Factor Authentication</span>
                            <label className="relative inline-flex items-center cursor-pointer">
                              <input
                                type="checkbox"
                                className="sr-only peer"
                                checked={settings.security.twoFactorAuth}
                                onChange={() => handleSecurityChange('twoFactorAuth')}
                              />
                              <div className="w-6 h-3 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-2 after:w-2 after:transition-all peer-checked:bg-indigo-600"></div>
                            </label>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] text-gray-600">Login Alerts</span>
                            <label className="relative inline-flex items-center cursor-pointer">
                              <input
                                type="checkbox"
                                className="sr-only peer"
                                checked={settings.security.loginAlerts}
                                onChange={() => handleSecurityChange('loginAlerts')}
                              />
                              <div className="w-6 h-3 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-2 after:w-2 after:transition-all peer-checked:bg-indigo-600"></div>
                            </label>
                          </div>
                        </div>
                      </div>

                      {/* Actions */}
                      <div>
                        <h4 className="text-[11px] font-bold text-gray-900 mb-2">Actions</h4>
                        <div className="space-y-1">
                          <button
                            onClick={() => window.location.reload()}
                            className="w-full flex items-center gap-1 px-1.5 py-0.5 text-gray-600 hover:bg-gray-50 rounded text-[10px]"
                          >
                            <RefreshCw className="w-2 h-2" />
                            Refresh Settings
                          </button>
                          <button
                            onClick={resetSettings}
                            className="w-full flex items-center gap-1 px-1.5 py-0.5 text-gray-600 hover:bg-gray-50 rounded text-[10px]"
                          >
                            <Settings className="w-2 h-2" />
                            Reset Settings
                          </button>
                          <button
                            onClick={() => alert('Changes saved successfully!')}
                            className="w-full flex items-center gap-1 px-1.5 py-0.5 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded hover:from-indigo-600 hover:to-purple-700 transition-all shadow-sm hover:shadow text-[10px]"
                          >
                            <CheckCircle className="w-2 h-2" />
                            Save Changes
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Class Details View */}
          {selectedClass && (
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
              <div className="bg-white rounded-2xl p-5 max-w-4xl w-full max-h-[90vh] overflow-auto">
                <div className="flex items-center justify-between mb-5">
                  <h3 className="text-[15px] font-bold text-gray-900">{selectedClass.name} - Class Details</h3>
                  <button
                    onClick={() => setSelectedClass(null)}
                    className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    <X className="w-4.5 h-4.5 text-gray-500" />
                  </button>
                </div>

                {/* Class Information */}
                <div className="bg-gradient-to-r from-blue-600 via-indigo-500 to-indigo-600 rounded-md p-4 mb-6 shadow-sm backdrop-blur-sm border border-white/20 relative overflow-hidden">
                  <div className="absolute -top-5 -right-5 w-20 h-20 bg-white/10 rounded-full"></div>
                  <div className="absolute -bottom-5 -left-5 w-16 h-16 bg-white/10 rounded-full"></div>
                  <div className="absolute top-3 right-3 w-6 h-6 bg-white/10 rotate-45"></div>

                  <div className="relative z-10 flex items-center gap-4">
                    <div className="flex-1">
                      <h2 className="text-[14px] font-bold text-white mb-2">{selectedClass.name}</h2>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        <div className="text-[13px] text-blue-100">
                          <span className="font-medium">Teacher:</span> {selectedClass.teacher}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Study Resources Section */}
                <div className="mb-8">
                  <h3 className="text-[12px] font-bold text-gray-900 mb-4 flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-indigo-600" />
                    Study Resources
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {/* Sample resources - in a real app, these would come from props or API */}
                    <div className="bg-white rounded-md shadow-sm border border-gray-100 p-4 hover:shadow-md transition-shadow duration-300 relative overflow-hidden">
                      <div className="absolute -top-3 -right-3 w-12 h-12 bg-blue-500/10 rounded-full"></div>
                      <div className="relative z-10">
                        <div className="flex items-start gap-2 mb-3">
                          <FileText className="w-5 h-5 text-indigo-600 mt-0.5" />
                          <div>
                            <h4 className="font-bold text-gray-900 text-[10px]">Chapter 5 Notes</h4>
                            <p className="text-gray-600 text-[9px]">PDF Document</p>
                          </div>
                        </div>
                        <button className="w-full py-1.5 bg-gradient-to-r from-blue-500 to-indigo-600 text-white text-[9px] font-medium rounded-md hover:from-blue-600 hover:to-indigo-700 transition-all">
                          View/Download
                        </button>
                      </div>
                    </div>

                    <div className="bg-white rounded-md shadow-sm border border-gray-100 p-4 hover:shadow-md transition-shadow duration-300 relative overflow-hidden">
                      <div className="absolute -top-3 -right-3 w-12 h-12 bg-green-500/10 rounded-full"></div>
                      <div className="relative z-10">
                        <div className="flex items-start gap-2 mb-3">
                          <Globe className="w-5 h-5 text-green-600 mt-0.5" />
                          <div>
                            <h4 className="font-bold text-gray-900 text-[10px]">Interactive Learning</h4>
                            <p className="text-gray-600 text-[9px]">Online Resource</p>
                          </div>
                        </div>
                        <button className="w-full py-1.5 bg-gradient-to-r from-green-500 to-emerald-600 text-white text-[9px] font-medium rounded-md hover:from-green-600 hover:to-emerald-700 transition-all">
                          View/Download
                        </button>
                      </div>
                    </div>

                    <div className="bg-white rounded-md shadow-sm border border-gray-100 p-4 hover:shadow-md transition-shadow duration-300 relative overflow-hidden">
                      <div className="absolute -top-3 -right-3 w-12 h-12 bg-purple-500/10 rounded-full"></div>
                      <div className="relative z-10">
                        <div className="flex items-start gap-2 mb-3">
                          <Palette className="w-5 h-5 text-purple-600 mt-0.5" />
                          <div>
                            <h4 className="font-bold text-gray-900 text-[10px]">Presentation Slides</h4>
                            <p className="text-gray-600 text-[9px]">PPT Document</p>
                          </div>
                        </div>
                        <button className="w-full py-1.5 bg-gradient-to-r from-purple-500 to-violet-600 text-white text-[9px] font-medium rounded-md hover:from-purple-600 hover:to-violet-700 transition-all">
                          View/Download
                        </button>
                      </div>
                    </div>
                  </div>
                </div>


              </div>
            </div>
          )}
        </div>
      </div>

      {/* Avatar Modal */}
      {showAvatarModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-5 max-w-md w-full max-h-[90vh] overflow-auto">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-[15px] font-bold text-gray-900">Change Avatar</h3>
              <button
                onClick={() => setShowAvatarModal(false)}
                className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="w-4.5 h-4.5 text-gray-500" />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-3.5">
              {sampleAvatars.map((avatar, index) => (
                <div
                  key={index}
                  className="cursor-pointer hover:scale-105 transition-transform"
                  onClick={() => {
                    setStudentAvatar(avatar);
                    setShowAvatarModal(false);
                  }}
                >
                  <img
                    src={avatar}
                    alt={`Avatar ${index + 1}`}
                    className="w-14 h-14 rounded-full object-cover mx-auto"
                  />
                </div>
              ))}
            </div>
            <div className="mt-5 text-center">
              <p className="text-[12px] text-gray-500">Click on any avatar to select it</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SimplifiedStudentDashboard;