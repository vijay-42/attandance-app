const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const User = require('./User');

const Attendance = sequelize.define('Attendance', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: User, key: 'id' },
  },
  date: { type: DataTypes.DATEONLY, allowNull: false },
  time: { type: DataTypes.STRING, allowNull: false },
  checkInAt: { type: DataTypes.DATE, allowNull: true },
  checkOutAt: { type: DataTypes.DATE, allowNull: true },
  checkOutTime: { type: DataTypes.STRING, allowNull: true },
  totalHours: { type: DataTypes.FLOAT, defaultValue: 0 },
  isLate: { type: DataTypes.BOOLEAN, defaultValue: false },
  checkInPhoto: {
    type: DataTypes.STRING,
    allowNull: true,
    comment: 'Filename of photo captured at check-in',
  },
  checkOutPhoto: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  markedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
});

Attendance.belongsTo(User, { foreignKey: 'userId', onDelete: 'CASCADE' });
User.hasMany(Attendance, { foreignKey: 'userId', onDelete: 'CASCADE' });

module.exports = Attendance;
