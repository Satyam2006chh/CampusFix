const mongoose = require('mongoose');
const Payslip = require('../models/Payslip');

const normSub = (obj) => {
  if (!obj || typeof obj !== 'object') return obj;
  return { ...obj, id: obj._id };
};

const normPayslip = (p) => ({
  ...p,
  id: p._id,
  employee_id: p.employee_id && typeof p.employee_id === 'object' && p.employee_id._id
    ? normSub(p.employee_id)
    : p.employee_id,
  department_id: p.department_id && typeof p.department_id === 'object' && p.department_id._id
    ? normSub(p.department_id)
    : p.department_id,
});

// GET /api/payslips  — ?employee_id=, ?department_id=, ?role=, ?year=, ?month=
const getPayslips = async (req, res) => {
  try {
    const filter = {};
    if (req.query.employee_id)   filter.employee_id   = req.query.employee_id;
    if (req.query.department_id) filter.department_id = req.query.department_id;
    if (req.query.year)          filter.year          = Number(req.query.year);
    if (req.query.month)         filter.month         = Number(req.query.month);

    let slips = await Payslip.find(filter)
      .populate('employee_id', 'name email role department_id designation phone')
      .populate('department_id', 'name category_tag')
      .sort({ year: -1, month: -1, createdAt: -1 })
      .lean();

    if (req.query.role) {
      slips = slips.filter((p) => p.employee_id && p.employee_id.role === req.query.role);
    }

    res.json(slips.map(normPayslip));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// POST /api/payslips
const createPayslip = async (req, res) => {
  try {
    const { employee_id, employee_name, department_id, month, year, basic_salary, allowances, deductions, generated_by } = req.body;
    if (!employee_id || !month || !year || !basic_salary) {
      return res.status(400).json({ message: 'employee_id, month, year, basic_salary are required' });
    }

    const net_salary = Number(basic_salary) + Number(allowances || 0) - Number(deductions || 0);

    const payload = {
      employee_id,
      employee_name: employee_name || '',
      month: Number(month),
      year: Number(year),
      basic_salary: Number(basic_salary),
      allowances: Number(allowances || 0),
      deductions: Number(deductions || 0),
      net_salary,
      generated_by: generated_by || 'Admin',
    };

    if (department_id) {
      const dId = typeof department_id === 'object'
        ? String(department_id._id || department_id.id || '')
        : String(department_id);
      if (dId && dId !== '[object Object]' && mongoose.Types.ObjectId.isValid(dId)) {
        payload.department_id = dId;
      }
    }

    const slip = await Payslip.create(payload);
    const populated = await Payslip.findById(slip._id)
      .populate('employee_id', 'name email role department_id designation phone')
      .populate('department_id', 'name category_tag')
      .lean();
    res.status(201).json(normPayslip(populated));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// DELETE /api/payslips/:id
const deletePayslip = async (req, res) => {
  try {
    const slip = await Payslip.findByIdAndDelete(req.params.id);
    if (!slip) return res.status(404).json({ message: 'Payslip not found' });
    res.json({ message: 'Payslip deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

module.exports = { getPayslips, createPayslip, deletePayslip };
