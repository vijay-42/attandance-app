const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Shift = sequelize.define('Shift', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  startTime: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  endTime: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  lateThresholdMinutes: {
    type: DataTypes.INTEGER,
    defaultValue: 15,
  },
  isOvernight: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
}, {
  indexes: [{ unique: true, fields: ['name'] }],
});

module.exports = Shift;
