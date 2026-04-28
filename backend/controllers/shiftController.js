const Shift = require('../models/Shift');

const getShifts = async (req, res) => {
  try {
    const shifts = await Shift.findAll({ order: [['name', 'ASC']] });
    res.json(shifts);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const createShift = async (req, res) => {
  try {
    const { name, startTime, endTime, lateThresholdMinutes, isOvernight } = req.body;
    if (!name || !startTime || !endTime) {
      return res.status(400).json({ error: 'Name, startTime, and endTime are required' });
    }
    const shift = await Shift.create({
      name,
      startTime,
      endTime,
      lateThresholdMinutes: lateThresholdMinutes ?? 15,
      isOvernight: !!isOvernight,
    });
    res.status(201).json(shift);
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: 'Shift name already exists' });
    }
    res.status(500).json({ error: error.message });
  }
};

const updateShift = async (req, res) => {
  try {
    const { id } = req.params;
    const shift = await Shift.findByPk(id);
    if (!shift) return res.status(404).json({ error: 'Shift not found' });
    await shift.update(req.body);
    res.json(shift);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const deleteShift = async (req, res) => {
  try {
    const { id } = req.params;
    const shift = await Shift.findByPk(id);
    if (!shift) return res.status(404).json({ error: 'Shift not found' });
    await shift.destroy();
    res.json({ message: 'Shift deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = { getShifts, createShift, updateShift, deleteShift };
