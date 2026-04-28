const sequelize = require('../config/database');
const User = require('./User');
const Attendance = require('./Attendance');
const Admin = require('./Admin');
const Settings = require('./Settings');
const Shift = require('./Shift');
const Holiday = require('./Holiday');
const Leave = require('./Leave');
const AuditLog = require('./AuditLog');

// Associations
User.belongsTo(Shift, { foreignKey: 'shiftId' });
Shift.hasMany(User, { foreignKey: 'shiftId' });

const DEFAULT_SHIFTS = [
  { name: 'General', startTime: '09:00', endTime: '17:00', lateThresholdMinutes: 15, isOvernight: false },
  { name: 'A', startTime: '06:00', endTime: '14:00', lateThresholdMinutes: 10, isOvernight: false },
  { name: 'B', startTime: '14:00', endTime: '22:00', lateThresholdMinutes: 10, isOvernight: false },
  { name: 'C', startTime: '22:00', endTime: '06:00', lateThresholdMinutes: 10, isOvernight: true },
];

const syncDatabase = async () => {
  try {
    await sequelize.authenticate();
    console.log('Database connection established successfully.');
    await sequelize.sync({ alter: true });

    await Settings.findOrCreate({
      where: { id: 1 },
      defaults: {
        officeStartTime: '09:00', officeEndTime: '17:00',
        lateThresholdMinutes: 15, timezone: 'Asia/Kolkata',
      },
    });

    for (const shift of DEFAULT_SHIFTS) {
      await Shift.findOrCreate({ where: { name: shift.name }, defaults: shift });
    }

    console.log('All models were synchronized successfully.');
  } catch (error) {
    console.error('Unable to connect to the database:', error);
    throw error;
  }
};

module.exports = { sequelize, User, Attendance, Admin, Settings, Shift, Holiday, Leave, AuditLog, syncDatabase };
