const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const User = sequelize.define('User', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  employeeId: { type: DataTypes.STRING, allowNull: true },
  name: { type: DataTypes.STRING, allowNull: false },
  department: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'General',
  },
  shiftId: { type: DataTypes.UUID, allowNull: true },
  weekOffDays: {
    type: DataTypes.JSON,
    allowNull: true,
    defaultValue: ['sunday'],
  },
  dob: {
    type: DataTypes.DATEONLY,
    allowNull: true,
    comment: 'Date of birth (MM-DD for birthday checks)',
  },
  faceDescriptors: { type: DataTypes.JSON, allowNull: true },
  photoPath: { type: DataTypes.STRING, allowNull: true },
  credentialId: { type: DataTypes.TEXT, allowNull: true },
  publicKey: { type: DataTypes.TEXT, allowNull: true },
  counter: { type: DataTypes.INTEGER, defaultValue: 0 },
}, {
  indexes: [{ unique: true, fields: ['employeeId'], where: { employeeId: { [require('sequelize').Op.ne]: null } } }],
});

module.exports = User;
