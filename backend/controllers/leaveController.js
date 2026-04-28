const { Op } = require('sequelize');
const Leave = require('../models/Leave');
const User = require('../models/User');

const daysBetween = (start, end) => {
  const s = new Date(start);
  const e = new Date(end);
  const diff = Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, diff);
};

const applyLeave = async (req, res) => {
  try {
    const { userId, type, startDate, endDate, reason } = req.body;
    if (!userId || !type || !startDate || !endDate) {
      return res.status(400).json({ error: 'userId, type, startDate, endDate required' });
    }
    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const leave = await Leave.create({
      userId, type, startDate, endDate,
      days: daysBetween(startDate, endDate),
      reason, status: 'pending',
    });
    res.status(201).json(leave);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getLeaves = async (req, res) => {
  try {
    const { status, userId } = req.query;
    const where = {};
    if (status) where.status = status;
    if (userId) where.userId = userId;

    const leaves = await Leave.findAll({
      where,
      include: [{ model: User, attributes: ['id', 'name', 'employeeId', 'department'] }],
      order: [['createdAt', 'DESC']],
    });
    res.json(leaves);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const updateLeaveStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'status must be approved or rejected' });
    }
    const leave = await Leave.findByPk(id);
    if (!leave) return res.status(404).json({ error: 'Leave not found' });
    await leave.update({ status, approvedAt: new Date() });
    res.json(leave);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const deleteLeave = async (req, res) => {
  try {
    const { id } = req.params;
    const leave = await Leave.findByPk(id);
    if (!leave) return res.status(404).json({ error: 'Leave not found' });
    await leave.destroy();
    res.json({ message: 'Deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Check if user has approved leave on a specific date
const isOnLeave = async (userId, dateStr) => {
  const leave = await Leave.findOne({
    where: {
      userId,
      status: 'approved',
      startDate: { [Op.lte]: dateStr },
      endDate: { [Op.gte]: dateStr },
    },
  });
  return leave;
};

module.exports = { applyLeave, getLeaves, updateLeaveStatus, deleteLeave, isOnLeave };
