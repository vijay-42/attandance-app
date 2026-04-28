const Holiday = require('../models/Holiday');

const getHolidays = async (req, res) => {
  try {
    const holidays = await Holiday.findAll({ order: [['date', 'ASC']] });
    res.json(holidays);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const createHoliday = async (req, res) => {
  try {
    const { date, name, description } = req.body;
    if (!date || !name) return res.status(400).json({ error: 'date and name are required' });
    const holiday = await Holiday.create({ date, name, description });
    res.status(201).json(holiday);
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: 'A holiday already exists on this date' });
    }
    res.status(500).json({ error: error.message });
  }
};

const deleteHoliday = async (req, res) => {
  try {
    const { id } = req.params;
    const holiday = await Holiday.findByPk(id);
    if (!holiday) return res.status(404).json({ error: 'Holiday not found' });
    await holiday.destroy();
    res.json({ message: 'Holiday deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = { getHolidays, createHoliday, deleteHoliday };
