const Attendance = require('../models/Attendance');

const normSub = (obj) => {
  if (!obj || typeof obj !== 'object') return obj;
  return { ...obj, id: obj._id };
};

const normAtt = (a) => ({
  ...a,
  id: a._id,
  employee_id: a.employee_id && typeof a.employee_id === 'object' && a.employee_id._id
    ? normSub(a.employee_id)
    : a.employee_id,
  department_id: a.department_id && typeof a.department_id === 'object' && a.department_id._id
    ? normSub(a.department_id)
    : a.department_id,
});

// GET /api/attendance  — ?employee_id=, ?date=, ?department_id=, ?role=
const getAttendance = async (req, res) => {
  try {
    const filter = {};
    if (req.query.employee_id)   filter.employee_id   = req.query.employee_id;
    if (req.query.date)          filter.date          = req.query.date;
    if (req.query.department_id) filter.department_id = req.query.department_id;

    let records = await Attendance.find(filter)
      .populate('employee_id', 'name email role department_id designation phone')
      .populate('department_id', 'name category_tag')
      .sort({ date: -1, createdAt: -1 })
      .lean();

    if (req.query.role) {
      records = records.filter((r) => r.employee_id && r.employee_id.role === req.query.role);
    }

    res.json(records.map(normAtt));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// POST /api/attendance — clock in
const createAttendance = async (req, res) => {
  try {
    const { employee_id, date, clock_in, day_type, status, is_late, department_id, clock_in_lat, clock_in_lng } = req.body;

    const existing = await Attendance.findOne({ employee_id, date });
    if (existing) return res.status(400).json({ message: 'Already clocked in for today' });

    const payload = {
      employee_id,
      date,
      clock_in,
      day_type: day_type || 'Regular',
      status: status || 'Present',
      is_late: is_late || false,
      clock_in_lat: clock_in_lat !== undefined ? Number(clock_in_lat) : undefined,
      clock_in_lng: clock_in_lng !== undefined ? Number(clock_in_lng) : undefined,
    };
    if (department_id && String(department_id).trim() !== '') {
      payload.department_id = department_id;
    }

    const record = await Attendance.create(payload);
    const populated = await Attendance.findById(record._id)
      .populate('employee_id', 'name email role department_id designation phone')
      .populate('department_id', 'name category_tag')
      .lean();
    res.status(201).json(normAtt(populated));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// PATCH /api/attendance/:id — clock out / update
const updateAttendance = async (req, res) => {
  try {
    await Attendance.findByIdAndUpdate(req.params.id, req.body, { new: true });
    const record = await Attendance.findById(req.params.id)
      .populate('employee_id', 'name email role department_id designation phone')
      .populate('department_id', 'name category_tag')
      .lean();
    if (!record) return res.status(404).json({ message: 'Record not found' });
    res.json(normAtt(record));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

module.exports = { getAttendance, createAttendance, updateAttendance };
