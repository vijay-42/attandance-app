const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Settings = sequelize.define('Settings', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    defaultValue: 1,
  },
  officeStartTime: {
    type: DataTypes.STRING,
    defaultValue: '09:00',
  },
  officeEndTime: {
    type: DataTypes.STRING,
    defaultValue: '17:00',
  },
  lateThresholdMinutes: {
    type: DataTypes.INTEGER,
    defaultValue: 15,
  },
  timezone: {
    type: DataTypes.STRING,
    defaultValue: 'Asia/Kolkata',
  },
}, {
  timestamps: true,
});

module.exports = Settings;
