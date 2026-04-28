const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const User = require('./User');

const Leave = sequelize.define('Leave', {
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
  type: {
    type: DataTypes.STRING(50),
    allowNull: false,
    defaultValue: 'casual',
    validate: {
      isIn: [['sick', 'casual', 'paid', 'unpaid', 'wfh']],
    },
  },
  startDate: { type: DataTypes.DATEONLY, allowNull: false },
  endDate: { type: DataTypes.DATEONLY, allowNull: false },
  days: { type: DataTypes.INTEGER, allowNull: false },
  reason: { type: DataTypes.TEXT, allowNull: true },
  status: {
    type: DataTypes.STRING(50),
    defaultValue: 'pending',
    validate: {
      isIn: [['pending', 'approved', 'rejected']],
    },
  },
  approvedBy: { type: DataTypes.UUID, allowNull: true },
  approvedAt: { type: DataTypes.DATE, allowNull: true },
});

Leave.belongsTo(User, { foreignKey: 'userId', onDelete: 'CASCADE' });
User.hasMany(Leave, { foreignKey: 'userId', onDelete: 'CASCADE' });

module.exports = Leave;
