const Settings = require('../models/Settings');

const getSettings = async (req, res) => {
  try {
    const settings = await Settings.findByPk(1);
    res.json(settings || {
      officeStartTime: '09:00',
      officeEndTime: '17:00',
      lateThresholdMinutes: 15,
      timezone: 'Asia/Kolkata',
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const updateSettings = async (req, res) => {
  try {
    const { officeStartTime, officeEndTime, lateThresholdMinutes, timezone } = req.body;
    const [settings] = await Settings.findOrCreate({ where: { id: 1 } });

    await settings.update({
      ...(officeStartTime && { officeStartTime }),
      ...(officeEndTime && { officeEndTime }),
      ...(lateThresholdMinutes !== undefined && { lateThresholdMinutes }),
      ...(timezone && { timezone }),
    });

    res.json(settings);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = { getSettings, updateSettings };
