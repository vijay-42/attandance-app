const { Op, fn, col } = require('sequelize');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const Shift = require('../models/Shift');

const VALID_DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const parseWeekOff = (raw) => {
  if (!raw) return ['sunday'];
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!Array.isArray(parsed)) return ['sunday'];
    return parsed.map((d) => String(d).toLowerCase()).filter((d) => VALID_DAYS.includes(d));
  } catch (e) {
    return ['sunday'];
  }
};

const register = async (req, res) => {
  try {
    const { name, employeeId, department, faceDescriptors, shiftId, weekOffDays, dob } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required' });

    if (employeeId) {
      const existing = await User.findOne({ where: { employeeId } });
      if (existing) return res.status(409).json({ error: `Employee ID "${employeeId}" already exists` });
    }

    let photoPath = null;
    if (req.file) photoPath = req.file.filename;

    const user = await User.create({
      name,
      employeeId: employeeId || null,
      department: department || 'General',
      shiftId: shiftId || null,
      weekOffDays: parseWeekOff(weekOffDays),
      dob: dob || null,
      faceDescriptors: faceDescriptors ? JSON.parse(faceDescriptors) : null,
      photoPath,
    });
    res.status(201).json(user);
  } catch (error) {
    console.error('Error registering user:', error);
    res.status(500).json({ error: error.message });
  }
};

const getUsers = async (req, res) => {
  try {
    const { department } = req.query;
    const where = {};
    if (department) where.department = department;

    const users = await User.findAll({
      where,
      attributes: ['id', 'employeeId', 'name', 'department', 'photoPath', 'weekOffDays', 'shiftId', 'dob', 'credentialId', 'createdAt'],
      include: [{ model: Shift, attributes: ['id', 'name', 'startTime', 'endTime'] }],
      order: [['department', 'ASC'], ['name', 'ASC']],
    });

    const result = users.map((u) => {
      const json = u.toJSON();
      json.hasFingerprint = !!json.credentialId;
      delete json.credentialId;
      return json;
    });
    res.json(result);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: error.message });
  }
};

const getUsersWithDescriptors = async (req, res) => {
  try {
    const { department } = req.query;
    const where = { faceDescriptors: { [Op.ne]: null } };
    if (department) where.department = department;

    const users = await User.findAll({
      where,
      attributes: ['id', 'employeeId', 'name', 'department', 'faceDescriptors', 'weekOffDays', 'shiftId'],
      include: [{ model: Shift, attributes: ['id', 'name', 'startTime', 'endTime', 'lateThresholdMinutes', 'isOvernight'] }],
    });
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getDepartments = async (req, res) => {
  try {
    const results = await User.findAll({
      attributes: [[fn('DISTINCT', col('department')), 'department']],
      order: [['department', 'ASC']],
      raw: true,
    });
    res.json(results.map((r) => r.department).filter(Boolean));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findByPk(id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const { name, employeeId, department, shiftId, weekOffDays, dob } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (employeeId !== undefined) updates.employeeId = employeeId || null;
    if (department !== undefined) updates.department = department;
    if (shiftId !== undefined) updates.shiftId = shiftId || null;
    if (weekOffDays !== undefined) updates.weekOffDays = parseWeekOff(weekOffDays);
    if (dob !== undefined) updates.dob = dob || null;

    await user.update(updates);
    res.json(user);
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: 'Employee ID already exists' });
    }
    res.status(500).json({ error: error.message });
  }
};

const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findByPk(id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    await Attendance.destroy({ where: { userId: id } });
    await user.destroy();
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const deleteFingerprint = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findByPk(id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    await user.update({ credentialId: null, publicKey: null, counter: 0 });
    res.json({ message: 'Fingerprint removed' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Bulk CSV import — expects array of {name, employeeId, department, shiftName, dob}
const bulkImport = async (req, res) => {
  try {
    const { users } = req.body;
    if (!Array.isArray(users) || users.length === 0) {
      return res.status(400).json({ error: 'Send "users" array' });
    }

    const shifts = await Shift.findAll();
    const shiftByName = {};
    shifts.forEach((s) => { shiftByName[s.name.toLowerCase()] = s.id; });

    const created = [];
    const errors = [];
    for (let i = 0; i < users.length; i++) {
      const u = users[i];
      try {
        if (!u.name) {
          errors.push({ row: i + 1, error: 'Missing name' });
          continue;
        }
        if (u.employeeId) {
          const dup = await User.findOne({ where: { employeeId: u.employeeId } });
          if (dup) {
            errors.push({ row: i + 1, name: u.name, error: `Employee ID ${u.employeeId} exists` });
            continue;
          }
        }
        const shiftId = u.shiftName ? shiftByName[String(u.shiftName).toLowerCase()] : null;
        const user = await User.create({
          name: u.name,
          employeeId: u.employeeId || null,
          department: u.department || 'General',
          shiftId: shiftId || null,
          weekOffDays: u.weekOffDays ? parseWeekOff(u.weekOffDays) : ['sunday'],
          dob: u.dob || null,
        });
        created.push({ id: user.id, name: user.name });
      } catch (e) {
        errors.push({ row: i + 1, name: u.name, error: e.message });
      }
    }
    res.json({ created: created.length, errors: errors.length, details: { created, errors } });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = {
  register, getUsers, getUsersWithDescriptors, getDepartments,
  updateUser, deleteUser, deleteFingerprint, bulkImport,
};
