const { Op, fn, col, literal } = require('sequelize');
const path = require('path');
const fs = require('fs');
const Attendance = require('../models/Attendance');
const User = require('../models/User');
const Settings = require('../models/Settings');
const Shift = require('../models/Shift');
const Holiday = require('../models/Holiday');
const { isOnLeave } = require('./leaveController');

const formatTime = (date) =>
  date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

// Save base64 photo → file, return filename (or null)
const saveCheckInPhoto = (base64Data, prefix = 'checkin') => {
  if (!base64Data) return null;
  try {
    const uploadsDir = path.join(__dirname, '..', 'uploads');
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
    const match = base64Data.match(/^data:image\/(png|jpeg|jpg);base64,(.+)$/);
    if (!match) return null;
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const filename = `${prefix}-${Date.now()}.${ext}`;
    fs.writeFileSync(path.join(uploadsDir, filename), Buffer.from(match[2], 'base64'));
    return filename;
  } catch (e) {
    console.error('Failed to save photo:', e.message);
    return null;
  }
};

const computeIsLate = async (user, now) => {
  let startTime, lateThreshold, isOvernight;
  if (user.shiftId) {
    const shift = await Shift.findByPk(user.shiftId);
    if (shift) {
      startTime = shift.startTime;
      lateThreshold = shift.lateThresholdMinutes || 0;
      isOvernight = shift.isOvernight;
    }
  }
  if (!startTime) {
    const settings = await Settings.findByPk(1);
    if (!settings) return false;
    startTime = settings.officeStartTime;
    lateThreshold = settings.lateThresholdMinutes || 0;
    isOvernight = false;
  }
  const [startH, startM] = startTime.split(':').map(Number);
  const startMinutes = startH * 60 + startM;
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  if (isOvernight) {
    const graceEnd = (startMinutes + lateThreshold) % (24 * 60);
    if (startMinutes + lateThreshold < 24 * 60) {
      return currentMinutes > startMinutes + lateThreshold && currentMinutes < startMinutes;
    }
    return !(currentMinutes >= startMinutes || currentMinutes <= graceEnd);
  }
  return currentMinutes > startMinutes + lateThreshold;
};

// Calculate consecutive on-time streak
const calculateStreak = async (userId) => {
  const records = await Attendance.findAll({
    where: { userId },
    order: [['date', 'DESC']],
    limit: 60,
  });
  let streak = 0;
  for (const r of records) {
    if (!r.isLate) streak++;
    else break;
  }
  return streak;
};

// Check if today is user's birthday (MM-DD match)
const isBirthday = (user) => {
  if (!user.dob) return false;
  const today = new Date();
  const dob = new Date(user.dob);
  return today.getMonth() === dob.getMonth() && today.getDate() === dob.getDate();
};

const markAttendance = async (req, res) => {
  try {
    const { userId, photo } = req.body;
    if (!userId) return res.status(400).json({ error: 'userId is required' });

    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const today = new Date().toISOString().split('T')[0];
    const now = new Date();
    const existing = await Attendance.findOne({ where: { userId, date: today } });

    const buildResponse = async (att, action, extras = {}) => {
      const streak = await calculateStreak(user.id);
      const birthday = isBirthday(user);
      return {
        action,
        ...att.toJSON(),
        userName: user.name,
        department: user.department,
        employeeId: user.employeeId,
        photoPath: user.photoPath,
        streak,
        isBirthday: birthday,
        ...extras,
      };
    };

    // First scan → CHECK IN
    if (!existing) {
      const isLate = await computeIsLate(user, now);
      const checkInPhoto = saveCheckInPhoto(photo, 'checkin');
      const attendance = await Attendance.create({
        userId, date: today, time: formatTime(now),
        checkInAt: now, isLate, checkInPhoto,
      });
      return res.status(201).json(await buildResponse(attendance, 'check-in'));
    }

    // Already checked in, checkout
    if (existing.checkInAt && !existing.checkOutAt) {
      const minutesSinceCheckIn = (now - new Date(existing.checkInAt)) / 60000;
      if (minutesSinceCheckIn < 1) {
        return res.status(200).json(await buildResponse(existing, 'too-soon', { message: 'Already checked in' }));
      }
      const totalHours = Math.round((minutesSinceCheckIn / 60) * 100) / 100;
      const checkOutPhoto = saveCheckInPhoto(photo, 'checkout');
      await existing.update({
        checkOutAt: now, checkOutTime: formatTime(now), totalHours,
        checkOutPhoto: checkOutPhoto || existing.checkOutPhoto,
      });
      return res.json(await buildResponse(existing, 'check-out', { totalHours }));
    }

    return res.status(409).json(await buildResponse(existing, 'done', { error: 'Attendance complete for today' }));
  } catch (error) {
    console.error('Error marking attendance:', error);
    res.status(500).json({ error: error.message });
  }
};

const getAttendance = async (req, res) => {
  try {
    const { date, name, department, lateOnly } = req.query;
    const where = {};
    const userWhere = {};
    if (date) where.date = date;
    if (lateOnly === 'true') where.isLate = true;
    if (name) userWhere.name = { [Op.iLike]: `%${name}%` };
    if (department) userWhere.department = department;

    const records = await Attendance.findAll({
      where,
      include: [{
        model: User,
        where: Object.keys(userWhere).length ? userWhere : undefined,
        attributes: ['id', 'employeeId', 'name', 'department', 'weekOffDays'],
        include: [{ model: Shift, attributes: ['name'] }],
      }],
      order: [['markedAt', 'DESC']],
    });
    res.json(records);
  } catch (error) {
    console.error('Error fetching attendance:', error);
    res.status(500).json({ error: error.message });
  }
};

// Live roster — who's currently in the office
const getLiveRoster = async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const records = await Attendance.findAll({
      where: { date: today, checkInAt: { [Op.ne]: null } },
      include: [{
        model: User,
        attributes: ['id', 'employeeId', 'name', 'department', 'photoPath'],
        include: [{ model: Shift, attributes: ['name'] }],
      }],
      order: [['checkInAt', 'DESC']],
    });
    const now = new Date();
    const data = records.map((r) => {
      const json = r.toJSON();
      const checkedIn = new Date(json.checkInAt);
      const elapsedMs = (json.checkOutAt ? new Date(json.checkOutAt) : now) - checkedIn;
      const hoursElapsed = Math.round((elapsedMs / 3600000) * 10) / 10;
      return {
        ...json,
        hoursElapsed,
        stillInOffice: !json.checkOutAt,
      };
    });
    res.json({
      inOffice: data.filter((d) => d.stillInOffice),
      leftOffice: data.filter((d) => !d.stillInOffice),
      total: data.length,
    });
  } catch (error) {
    console.error('Error fetching live roster:', error);
    res.status(500).json({ error: error.message });
  }
};

const getUserStats = async (req, res) => {
  try {
    const { userId } = req.params;
    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    weekStart.setHours(0, 0, 0, 0);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const weekRecords = await Attendance.findAll({
      where: { userId, date: { [Op.gte]: weekStart.toISOString().split('T')[0] } },
    });
    const monthRecords = await Attendance.findAll({
      where: { userId, date: { [Op.gte]: monthStart.toISOString().split('T')[0] } },
    });

    const weekHours = weekRecords.reduce((sum, r) => sum + (r.totalHours || 0), 0);
    const monthHours = monthRecords.reduce((sum, r) => sum + (r.totalHours || 0), 0);
    const streak = await calculateStreak(userId);

    res.json({
      name: user.name,
      department: user.department,
      streak,
      week: {
        days: weekRecords.length,
        hours: Math.round(weekHours * 100) / 100,
        late: weekRecords.filter((r) => r.isLate).length,
      },
      month: {
        days: monthRecords.length,
        hours: Math.round(monthHours * 100) / 100,
        late: monthRecords.filter((r) => r.isLate).length,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getTodayContext = async (req, res) => {
  try {
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    const dayName = DAY_NAMES[today.getDay()];
    const holiday = await Holiday.findOne({ where: { date: todayStr } });
    res.json({ date: todayStr, dayName, holiday });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Heatmap: for a given month, return each user's attendance status per day
const getHeatmap = async (req, res) => {
  try {
    const { year, month } = req.query; // month is 1-12
    const y = Number(year) || new Date().getFullYear();
    const m = Number(month) || new Date().getMonth() + 1;
    const startDate = `${y}-${String(m).padStart(2, '0')}-01`;
    const lastDay = new Date(y, m, 0).getDate();
    const endDate = `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

    const users = await User.findAll({ attributes: ['id', 'name', 'department', 'weekOffDays'] });
    const records = await Attendance.findAll({
      where: { date: { [Op.between]: [startDate, endDate] } },
      attributes: ['userId', 'date', 'isLate', 'totalHours'],
      raw: true,
    });
    const holidays = await Holiday.findAll({
      where: { date: { [Op.between]: [startDate, endDate] } },
      attributes: ['date', 'name'],
      raw: true,
    });

    const holidayDates = new Set(holidays.map((h) => h.date));
    const recordMap = {}; // userId → date → record
    records.forEach((r) => {
      if (!recordMap[r.userId]) recordMap[r.userId] = {};
      recordMap[r.userId][r.date] = r;
    });

    const data = users.map((user) => {
      const days = [];
      for (let d = 1; d <= lastDay; d++) {
        const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const dayName = DAY_NAMES[new Date(dateStr).getDay()];
        const weekOff = (user.weekOffDays || ['sunday']).includes(dayName);
        const isHoliday = holidayDates.has(dateStr);
        const rec = recordMap[user.id]?.[dateStr];
        let status;
        if (rec) status = rec.isLate ? 'late' : 'present';
        else if (isHoliday) status = 'holiday';
        else if (weekOff) status = 'weekoff';
        else if (new Date(dateStr) > new Date()) status = 'future';
        else status = 'absent';
        days.push({ day: d, date: dateStr, status, hours: rec?.totalHours || 0 });
      }
      return { userId: user.id, name: user.name, department: user.department, days };
    });

    res.json({ year: y, month: m, daysInMonth: lastDay, users: data, holidays });
  } catch (error) {
    console.error('Heatmap error:', error);
    res.status(500).json({ error: error.message });
  }
};

const getAnalytics = async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - Number(days));
    const startStr = startDate.toISOString().split('T')[0];
    const todayStr = new Date().toISOString().split('T')[0];

    const totalUsers = await User.count();
    const todayAttendance = await Attendance.count({ where: { date: todayStr } });
    const todayLate = await Attendance.count({ where: { date: todayStr, isLate: true } });

    const dailyCounts = await Attendance.findAll({
      attributes: [
        'date',
        [fn('COUNT', col('id')), 'total'],
        [fn('SUM', literal("CASE WHEN \"isLate\" = true THEN 1 ELSE 0 END")), 'late'],
      ],
      where: { date: { [Op.gte]: startStr } },
      group: ['date'],
      order: [['date', 'ASC']],
      raw: true,
    });

    const deptToday = await Attendance.findAll({
      attributes: [[fn('COUNT', col('Attendance.id')), 'count']],
      include: [{ model: User, attributes: ['department'] }],
      where: { date: todayStr },
      group: ['User.department', 'User.id'],
      raw: true,
    });
    const deptMap = {};
    deptToday.forEach((r) => {
      const dept = r['User.department'] || 'General';
      deptMap[dept] = (deptMap[dept] || 0) + Number(r.count);
    });

    const lateComers = await Attendance.findAll({
      attributes: ['userId', [fn('COUNT', col('Attendance.id')), 'lateCount']],
      include: [{ model: User, attributes: ['name', 'department'] }],
      where: { isLate: true, date: { [Op.gte]: startStr } },
      group: ['userId', 'User.id'],
      order: [[fn('COUNT', col('Attendance.id')), 'DESC']],
      limit: 10,
      raw: true,
    });

    const weeklyData = [];
    for (let i = 3; i >= 0; i--) {
      const weekStart = new Date();
      weekStart.setDate(weekStart.getDate() - (i + 1) * 7);
      const weekEnd = new Date();
      weekEnd.setDate(weekEnd.getDate() - i * 7);
      const count = await Attendance.count({
        where: { date: { [Op.between]: [weekStart.toISOString().split('T')[0], weekEnd.toISOString().split('T')[0]] } },
      });
      weeklyData.push({
        week: `Week ${4 - i}`,
        start: weekStart.toISOString().split('T')[0],
        end: weekEnd.toISOString().split('T')[0],
        count,
      });
    }

    const workingDays = dailyCounts.length || 1;
    const avgDailyAttendance = dailyCounts.reduce((sum, d) => sum + Number(d.total), 0) / workingDays;
    const attendanceRate = totalUsers > 0 ? Math.round((avgDailyAttendance / totalUsers) * 100) : 0;

    res.json({
      overview: {
        totalUsers,
        todayPresent: todayAttendance,
        todayLate,
        todayOnTime: todayAttendance - todayLate,
        attendanceRate: Math.min(attendanceRate, 100),
      },
      dailyCounts,
      departmentWise: deptMap,
      lateComers: lateComers.map((r) => ({
        name: r['User.name'], department: r['User.department'], lateCount: Number(r.lateCount),
      })),
      weeklyTrend: weeklyData,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Keep isOnLeave for future use but silence the lint warning
void isOnLeave;

module.exports = {
  markAttendance, getAttendance, getAnalytics, getUserStats,
  getTodayContext, getLiveRoster, getHeatmap,
};
