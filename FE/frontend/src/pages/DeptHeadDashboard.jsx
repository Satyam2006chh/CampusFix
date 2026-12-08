import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import StatCard from '../components/StatCard.jsx';
import { DeadlineBadge, StatusBadge } from '../components/StatusBadge.jsx';
import Modal from '../components/Modal.jsx';
import { BASE_URL, apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useNotification } from '../context/NotificationContext.jsx';
import {
  CAMPUS_LAT,
  CAMPUS_LNG,
  MONTHS,
  formatDate,
  getCurrentPosition,
  getTimeCategory,
  isOnCampus,
  isValidEmail,
  isValidPhone
} from '../utils/helpers.js';

const TAB_TITLES = {
  overview: 'Dashboard Overview',
  'dept-complaints': 'Department Complaints',
  employees: 'Manage Staff',
  'dh-my-attendance': 'My Attendance',
  'dh-attendance': 'Staff Attendance',
  'dh-leaves': 'Leave Requests',
  'dh-payslips': 'Payslips'
};

export default function DeptHeadDashboard() {
  const navigate = useNavigate();
  const { currentUser, token, clearSession } = useAuth();
  const { showAlert, showConfirm, showToast } = useNotification();

  const [activeTab, setActiveTab] = useState('overview');
  const activeTabRef = useRef('overview');
  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  const [myDept, setMyDept] = useState(null);
  const myDeptRef = useRef(null);
  useEffect(() => {
    myDeptRef.current = myDept;
  }, [myDept]);

  const [complaintsData, setComplaintsData] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, inProgress: 0, closed: 0, reopened: 0, overdue: 0 });
  const [filterStatus, setFilterStatus] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [employees, setEmployees] = useState([]);

  // Assign modal
  const [assignModal, setAssignModal] = useState({ open: false, compId: null, empId: '', deadline: '' });

  // Add / Edit employee modals
  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [empForm, setEmpForm] = useState({ name: '', email: '', password: '', designation: '', phone: '' });
  const [empErrors, setEmpErrors] = useState({});

  const [editEmpModal, setEditEmpModal] = useState({ open: false, id: '', name: '', designation: '', phone: '' });
  const [editEmpErrors, setEditEmpErrors] = useState({});

  // Head's own attendance
  const [headAttRecords, setHeadAttRecords] = useState([]);
  const [todayHeadRecord, setTodayHeadRecord] = useState(null);
  const [headAttKpis, setHeadAttKpis] = useState({ present: 0, onTime: 0, late: 0, avgHours: '0.0' });
  const [headClockLoading, setHeadClockLoading] = useState(false);
  const [headAttError, setHeadAttError] = useState(false);

  // Staff attendance
  const [staffAttRecords, setStaffAttRecords] = useState([]);
  const [dhAttDateFilter, setDhAttDateFilter] = useState('');
  const [dhAttEmpFilter, setDhAttEmpFilter] = useState('');

  // Leaves
  const [myLeaves, setMyLeaves] = useState([]);
  const [myLeavesError, setMyLeavesError] = useState(false);
  const [staffLeaves, setStaffLeaves] = useState([]);
  const [pendingLeavesBadge, setPendingLeavesBadge] = useState(0);
  const lastPendingCountRef = useRef(null);

  const [headLeaveModalOpen, setHeadLeaveModalOpen] = useState(false);
  const [headLeaveForm, setHeadLeaveForm] = useState({ leaveType: '', fromDate: '', toDate: '', reason: '' });

  // Payslips
  const [myPayslips, setMyPayslips] = useState([]);
  const [myPayslipsError, setMyPayslipsError] = useState(false);
  const [staffPayslips, setStaffPayslips] = useState([]);

  const [payslipModalOpen, setPayslipModalOpen] = useState(false);
  const [psForm, setPsForm] = useState({
    employeeId: '',
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    basic: '',
    allow: '0',
    deduct: '0'
  });
  const [psBasicError, setPsBasicError] = useState('');

  const loadComplaintsAndStats = useCallback(async (dept = myDeptRef.current, statusFilt = filterStatus) => {
    if (!dept) return;
    try {
      const allComplaints = await apiFetch('/complaints');
      const deptComplaints = (allComplaints || []).filter(
        (c) =>
          c.source !== 'upvoted' &&
          c.category &&
          dept.category_tag &&
          c.category.toLowerCase() === dept.category_tag.toLowerCase()
      );

      let pending = 0;
      let inProgress = 0;
      let closed = 0;
      let reopened = 0;
      let overdue = 0;
      deptComplaints.forEach((c) => {
        if (c.status === 'Pending') pending += 1;
        else if (c.status === 'In Progress') inProgress += 1;
        else if (c.status === 'Closed' || c.status === 'Resolved' || c.status === 'Waiting Confirmation') closed += 1;
        else if (c.status === 'Reopened') reopened += 1;
        else if (c.status === 'Overdue') overdue += 1;
      });
      setStats({
        total: deptComplaints.length,
        pending,
        inProgress,
        closed,
        reopened,
        overdue
      });

      let filtered = [...deptComplaints];
      if (statusFilt) {
        filtered = filtered.filter((c) => c.status === statusFilt);
      }
      filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      setComplaintsData(filtered);
    } catch (err) {
      console.error(err);
    }
  }, [filterStatus]);

  const loadEmployees = useCallback(async (dept = myDeptRef.current) => {
    if (!dept) return;
    try {
      const allUsers = await apiFetch('/users');
      const deptId = String(dept.id || dept._id || '');
      const list = (allUsers || []).filter((u) => {
        if (u.role !== 'employee') return false;
        const rawDeptId =
          u.department_id && typeof u.department_id === 'object'
            ? String(u.department_id.id || u.department_id._id || '')
            : String(u.department_id || '');
        return rawDeptId === deptId;
      });
      setEmployees(list);
    } catch (err) {
      console.error('loadEmployees error:', err);
    }
  }, []);

  const loadHeadMyAttendance = useCallback(async () => {
    if (!currentUser?.id) return;
    try {
      setHeadAttError(false);
      const records = await apiFetch(`/attendance?employee_id=${currentUser.id}`);
      const today = new Date().toISOString().split('T')[0];
      const list = records || [];
      setTodayHeadRecord(list.find((r) => r.date === today) || null);

      const currentYearMonth = today.slice(0, 7);
      const thisMonthRecords = list.filter((r) => r.date && r.date.startsWith(currentYearMonth));
      const presentDays = thisMonthRecords.length;
      const onTimeDays = thisMonthRecords.filter((r) => r.status === 'Present').length;
      const lateDays = thisMonthRecords.filter(
        (r) => r.status === 'Late_1' || r.status === 'Late_2' || r.status === 'Late'
      ).length;
      const totalHours = thisMonthRecords.reduce((acc, r) => acc + (parseFloat(r.working_hours) || 0), 0);
      const avgHours = presentDays > 0 ? (totalHours / presentDays).toFixed(1) : '0.0';

      setHeadAttKpis({ present: presentDays, onTime: onTimeDays, late: lateDays, avgHours });
      setHeadAttRecords([...list].sort((a, b) => b.date.localeCompare(a.date)));
    } catch (err) {
      console.error('loadHeadMyAttendance error:', err);
      setHeadAttError(true);
    }
  }, [currentUser]);

  const loadDeptAttendance = useCallback(
    async (dateVal = dhAttDateFilter, empVal = dhAttEmpFilter) => {
      if (!myDeptRef.current) return;
      try {
        let url = '/attendance?';
        if (empVal) url += `employee_id=${empVal}&`;
        if (dateVal) url += `date=${dateVal}&`;
        const records = await apiFetch(url.replace(/&$/, ''));

        const deptEmpIds = new Set(employees.map((e) => String(e.id)));
        const filtered = (records || []).filter((r) => deptEmpIds.has(String(r.employee_id)));
        filtered.sort((a, b) => {
          if (b.date !== a.date) return b.date.localeCompare(a.date);
          return (b.clock_in || '').localeCompare(a.clock_in || '');
        });
        setStaffAttRecords(filtered);
      } catch (err) {
        console.error('loadDeptAttendance', err);
      }
    },
    [dhAttDateFilter, dhAttEmpFilter, employees]
  );

  const loadHeadMyLeaves = useCallback(async () => {
    if (!currentUser?.id) return;
    try {
      setMyLeavesError(false);
      const leaves = await apiFetch(`/leaves?employee_id=${currentUser.id}`);
      const sorted = [...(leaves || [])].sort(
        (a, b) => new Date(b.createdAt || b.created_at || 0) - new Date(a.createdAt || a.created_at || 0)
      );
      setMyLeaves(sorted);
    } catch (err) {
      console.error('loadHeadMyLeaves error:', err);
      setMyLeavesError(true);
    }
  }, [currentUser]);

  const loadDeptLeaves = useCallback(
    async (dept = myDeptRef.current) => {
      if (!dept || !currentUser) return;
      loadHeadMyLeaves();
      try {
        const deptId = String(dept.id || dept._id || '');
        const leaves = await apiFetch(`/leaves?department_id=${deptId}`);
        const staffOnly = (leaves || []).filter((l) => {
          const empId =
            l.employee_id && typeof l.employee_id === 'object'
              ? String(l.employee_id._id || l.employee_id.id)
              : String(l.employee_id);
          return empId !== String(currentUser.id);
        });
        const pendingCount = staffOnly.filter((l) => l.status === 'Pending').length;
        setPendingLeavesBadge(pendingCount);
        lastPendingCountRef.current = pendingCount;

        staffOnly.sort(
          (a, b) => new Date(b.createdAt || b.created_at || 0) - new Date(a.createdAt || a.created_at || 0)
        );
        setStaffLeaves(staffOnly);
      } catch (err) {
        console.error('loadDeptLeaves', err);
      }
    },
    [currentUser, loadHeadMyLeaves]
  );

  const checkDeptPendingLeavesBadge = useCallback(
    async (silent = false) => {
      const dept = myDeptRef.current;
      if (!dept || !currentUser) return;
      try {
        const deptId = String(dept.id || dept._id || '');
        const leaves = await apiFetch(`/leaves?department_id=${deptId}`);
        const staffLeavesList = (leaves || []).filter((l) => {
          const empId =
            l.employee_id && typeof l.employee_id === 'object'
              ? String(l.employee_id._id || l.employee_id.id)
              : String(l.employee_id);
          return empId !== String(currentUser.id);
        });
        const pendingCount = staffLeavesList.filter((l) => l.status === 'Pending').length;
        setPendingLeavesBadge(pendingCount);

        if (lastPendingCountRef.current !== null && pendingCount > lastPendingCountRef.current && !silent) {
          const latest = staffLeavesList.find((l) => l.status === 'Pending');
          const applicantName = latest?.employee_name || 'A staff member';
          showToast(`🔔 <strong>${applicantName}</strong> submitted a leave application pending review.`, 'warning');
          if (activeTabRef.current === 'dh-leaves') {
            loadDeptLeaves(dept);
          }
        }
        lastPendingCountRef.current = pendingCount;
      } catch {
        // suppress background poll errors
      }
    },
    [currentUser, showToast, loadDeptLeaves]
  );

  const loadHeadMyPayslips = useCallback(async () => {
    if (!currentUser?.id) return;
    try {
      setMyPayslipsError(false);
      const slips = await apiFetch(`/payslips?employee_id=${currentUser.id}`);
      const sorted = [...(slips || [])].sort((a, b) => {
        if (b.year !== a.year) return b.year - a.year;
        return b.month - a.month;
      });
      setMyPayslips(sorted);
    } catch (err) {
      console.error('loadHeadMyPayslips error:', err);
      setMyPayslipsError(true);
    }
  }, [currentUser]);

  const loadDeptPayslips = useCallback(
    async (dept = myDeptRef.current) => {
      if (!dept || !currentUser) return;
      loadHeadMyPayslips();
      try {
        const deptId = String(dept.id || dept._id || '');
        const slips = await apiFetch(`/payslips?department_id=${deptId}`);
        const staffOnly = (slips || []).filter((s) => {
          const empId =
            s.employee_id && typeof s.employee_id === 'object'
              ? String(s.employee_id._id || s.employee_id.id)
              : String(s.employee_id);
          return empId !== String(currentUser.id);
        });
        staffOnly.sort((a, b) => {
          if (b.year !== a.year) return b.year - a.year;
          return b.month - a.month;
        });
        setStaffPayslips(staffOnly);
      } catch (err) {
        console.error('loadDeptPayslips', err);
      }
    },
    [currentUser, loadHeadMyPayslips]
  );

  useEffect(() => {
    if (!currentUser || currentUser.role !== 'dept_head') {
      navigate('/login', { replace: true });
      return;
    }

    const init = async () => {
      try {
        const deptId = currentUser.department_id;
        if (!deptId) {
          showAlert('Error', 'Your account has no department assigned. Please contact admin.');
          return;
        }
        const dept = await apiFetch(`/departments/${deptId}`);
        if (!dept) {
          showAlert('Error', 'Could not load department data.');
          return;
        }
        setMyDept(dept);
        myDeptRef.current = dept;
        await Promise.all([loadComplaintsAndStats(dept, ''), loadEmployees(dept), loadHeadMyAttendance()]);
        checkDeptPendingLeavesBadge(true);
      } catch (err) {
        console.error('Failed to init dept head', err);
        showAlert('Error', 'Failed to load dashboard data. Is the server running?');
      }
    };

    init();
    const pollId = setInterval(() => {
      if (myDeptRef.current) checkDeptPendingLeavesBadge(false);
    }, 10000);

    return () => clearInterval(pollId);
  }, [currentUser, navigate, showAlert, loadComplaintsAndStats, loadEmployees, loadHeadMyAttendance, checkDeptPendingLeavesBadge]);

  const handleLogout = () => {
    fetch(`${BASE_URL}/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    }).catch(() => {});
    clearSession();
    navigate('/login');
  };

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    if (tabId === 'dh-my-attendance') loadHeadMyAttendance();
    if (tabId === 'dh-attendance') loadDeptAttendance();
    if (tabId === 'dh-leaves') loadDeptLeaves();
    if (tabId === 'dh-payslips') loadDeptPayslips();
  };

  const getPresetDeadline = (days) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0];
  };

  const openAssignModal = (compId) => {
    const available = employees.filter((e) => e.availability === 'Available' || !e.availability);
    const busy = employees.filter((e) => e.availability === 'Busy');
    const firstEmp = available[0] || busy[0];
    setAssignModal({
      open: true,
      compId,
      empId: firstEmp ? String(firstEmp.id) : '',
      deadline: getPresetDeadline(3)
    });
  };

  const submitAssignment = async () => {
    const { compId, empId, deadline } = assignModal;
    if (!empId) {
      showAlert('Select Employee', 'Please select an employee before assigning.');
      return;
    }
    const found = employees.find((e) => String(e.id) === String(empId));
    const empName = found ? found.name : 'Unknown';

    try {
      await apiFetch(`/complaints/${compId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          assigned_to_id: empId,
          assigned_to_name: empName,
          deadline: deadline || null,
          status: 'In Progress'
        })
      });
      await apiFetch(`/users/${empId}`, {
        method: 'PATCH',
        body: JSON.stringify({ availability: 'Busy' })
      });

      setAssignModal({ open: false, compId: null, empId: '', deadline: '' });
      loadComplaintsAndStats();
      loadEmployees();
      showAlert('Assigned', `Assigned to ${empName}${deadline ? ` — deadline: ${deadline}` : ''}.`);
    } catch (err) {
      showAlert('Error', err.message || 'Assignment failed. Please try again.');
    }
  };

  const submitEmployee = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!empForm.name.trim()) errs.empName = 'Full name is required.';
    if (!empForm.email.trim()) errs.empEmail = 'Email address is required.';
    else if (!isValidEmail(empForm.email)) errs.empEmail = 'Please enter a valid email address.';
    if (!empForm.designation.trim()) errs.empDesig = 'Designation is required.';
    if (!isValidPhone(empForm.phone)) errs.empPhone = 'Phone must be a 10-digit number.';
    if (!empForm.password.trim()) errs.empPassword = 'Password is required.';
    else if (empForm.password.trim().length < 6) errs.empPassword = 'Password must be at least 6 characters.';
    setEmpErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const data = {
      name: empForm.name.trim(),
      email: empForm.email.trim().toLowerCase(),
      password: empForm.password,
      designation: empForm.designation.trim(),
      phone: empForm.phone.trim(),
      role: 'employee',
      department_id: String(myDept.id || myDept._id || ''),
      availability: 'Available',
      is_active: 1
    };

    try {
      await apiFetch('/users', { method: 'POST', body: JSON.stringify(data) });
      setEmpModalOpen(false);
      loadEmployees();
      showAlert('Employee Added', `${data.name} has been added to your department.`);
    } catch (err) {
      showAlert('Error', err.message || 'Could not create employee. Please try again.');
    }
  };

  const submitEditEmployee = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!editEmpModal.name.trim()) errs.editEmpName = 'Full name is required.';
    if (!editEmpModal.designation.trim()) errs.editEmpDesig = 'Designation is required.';
    if (!isValidPhone(editEmpModal.phone)) errs.editEmpPhone = 'Phone must be a 10-digit number.';
    setEditEmpErrors(errs);
    if (Object.keys(errs).length > 0) return;

    try {
      await apiFetch(`/users/${editEmpModal.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editEmpModal.name,
          designation: editEmpModal.designation,
          phone: editEmpModal.phone
        })
      });
      setEditEmpModal({ open: false, id: '', name: '', designation: '', phone: '' });
      loadEmployees();
      showAlert('Updated', 'Employee details saved.');
    } catch (err) {
      showAlert('Error', err.message);
    }
  };

  const removeEmployee = (id) => {
    showConfirm(
      'Remove Employee',
      'Are you sure you want to remove this employee? This action cannot be undone.',
      async () => {
        try {
          await apiFetch(`/users/${id}`, { method: 'DELETE' });
          loadEmployees();
          showAlert('Removed', 'Employee removed successfully.');
        } catch (err) {
          showAlert('Error', err.message);
        }
      }
    );
  };

  const handleHeadClockAction = async () => {
    if (todayHeadRecord && todayHeadRecord.clock_out) {
      showAlert('Shift Completed', 'You have already completed your attendance shift for today.');
      return;
    }

    setHeadClockLoading(true);
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const timeStr = now.toTimeString().slice(0, 5);

    const coords = await getCurrentPosition({ fallbackToCampus: true, timeout: 8000 });
    const { onCampus, distance } = isOnCampus(coords.lat, coords.lng);

    if (!onCampus && !coords.simulated) {
      setHeadClockLoading(false);
      showAlert(
        '📍 Campus Geofence Alert',
        `You appear to be ${distance}m away from Chitkara University campus.\nAttendance must be marked within campus grounds.`
      );
      return;
    }

    if (!todayHeadRecord) {
      const { status, label: timeLabel, isLate } = getTimeCategory(timeStr);
      const deptId = currentUser.department_id || (myDept && (myDept.id || myDept._id)) || null;
      try {
        const newRecord = await apiFetch('/attendance', {
          method: 'POST',
          body: JSON.stringify({
            employee_id: currentUser.id,
            date: today,
            clock_in: timeStr,
            clock_in_lat: coords.lat,
            clock_in_lng: coords.lng,
            day_type: 'Regular',
            status,
            is_late: isLate,
            department_id: deptId ? String(deptId) : null
          })
        });
        setTodayHeadRecord(newRecord);
        setHeadClockLoading(false);
        loadHeadMyAttendance();

        let msg = `Clocked in successfully at ${timeStr}.`;
        if (status === 'Present') msg += '\n✅ On time arrival.';
        else if (status === 'Late_1') msg += '\n🟡 Slightly late (9:00 - 9:30 AM).';
        else msg += '\n🔴 Late arrival (after 9:30 AM).';
        msg += '\nYour attendance record has been logged for Campus Admin review.';
        showAlert(`Clock In — ${timeLabel}`, msg);
      } catch (err) {
        setHeadClockLoading(false);
        showAlert('Clock In Failed', err.message || 'Unable to record attendance.');
      }
    } else {
      const [inH, inM] = todayHeadRecord.clock_in.split(':').map(Number);
      const [outH, outM] = timeStr.split(':').map(Number);
      const rawHours = Math.max(0, (outH * 60 + outM - (inH * 60 + inM)) / 60);
      const effectiveHours = parseFloat(rawHours.toFixed(2));
      const finalStatus =
        effectiveHours < 4 && todayHeadRecord.status === 'Present'
          ? 'Early Departure'
          : todayHeadRecord.status || 'Present';

      try {
        const recId = todayHeadRecord.id || todayHeadRecord._id;
        const updated = await apiFetch(`/attendance/${recId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            clock_out: timeStr,
            clock_out_lat: coords.lat,
            clock_out_lng: coords.lng,
            working_hours: effectiveHours,
            status: finalStatus
          })
        });
        setTodayHeadRecord(updated);
        setHeadClockLoading(false);
        loadHeadMyAttendance();
        showAlert(
          'Shift Completed',
          `Clocked out at ${timeStr}.\nTotal shift: ${effectiveHours} hours.\nAttendance record updated.`
        );
      } catch (err) {
        setHeadClockLoading(false);
        showAlert('Clock Out Failed', err.message || 'Unable to clock out.');
      }
    }
  };

  const openHeadApplyLeaveModal = () => {
    const today = new Date().toISOString().split('T')[0];
    setHeadLeaveForm({ leaveType: '', fromDate: today, toDate: today, reason: '' });
    setHeadLeaveModalOpen(true);
  };

  const submitHeadLeave = async (e) => {
    e.preventDefault();
    const { leaveType, fromDate, toDate, reason } = headLeaveForm;
    if (!leaveType || !fromDate || !toDate || !reason.trim()) {
      showAlert('Missing Fields', 'Please fill in all leave application details.');
      return;
    }
    if (toDate < fromDate) {
      showAlert('Invalid Dates', 'The end date cannot be earlier than the start date.');
      return;
    }
    const deptId = currentUser.department_id || (myDept && (myDept.id || myDept._id)) || null;
    try {
      await apiFetch('/leaves', {
        method: 'POST',
        body: JSON.stringify({
          employee_id: currentUser.id,
          employee_name: currentUser.name,
          department_id: deptId ? String(deptId) : null,
          leave_type: leaveType,
          from_date: fromDate,
          to_date: toDate,
          reason: reason.trim()
        })
      });
      setHeadLeaveModalOpen(false);
      loadHeadMyLeaves();
      showAlert('Leave Application Submitted', 'Your leave request has been submitted to the Campus Administrator for approval.');
    } catch (err) {
      showAlert('Submission Error', err.message || 'Unable to submit leave request.');
    }
  };

  const reviewLeave = (leaveId, decision) => {
    const action = decision === 'Approved' ? 'approve' : 'reject';
    showConfirm(
      `${decision === 'Approved' ? 'Approve' : 'Reject'} Leave`,
      `Are you sure you want to ${action} this leave request?`,
      async () => {
        try {
          await apiFetch(`/leaves/${leaveId}`, {
            method: 'PATCH',
            body: JSON.stringify({
              status: decision,
              reviewed_by: currentUser.name,
              reviewed_at: new Date().toISOString()
            })
          });
          loadDeptLeaves();
          showAlert('Done', `Leave request has been ${decision.toLowerCase()}.`);
        } catch (err) {
          showAlert('Error', err.message || 'Failed to update leave.');
        }
      }
    );
  };

  const openPayslipModal = () => {
    const now = new Date();
    setPsForm({
      employeeId: '',
      month: now.getMonth() + 1,
      year: now.getFullYear(),
      basic: '',
      allow: '0',
      deduct: '0'
    });
    setPsBasicError('');
    setPayslipModalOpen(true);
  };

  const submitPayslip = async (e) => {
    e.preventDefault();
    setPsBasicError('');
    if (!psForm.employeeId) {
      showAlert('Select Employee', 'Please choose an employee.');
      return;
    }
    const emp = employees.find((em) => String(em.id) === String(psForm.employeeId));
    const empName = emp ? emp.name : '';
    const basic = parseFloat(psForm.basic);
    const allow = parseFloat(psForm.allow || 0);
    const deduct = parseFloat(psForm.deduct || 0);
    const month = parseInt(psForm.month, 10);
    const year = parseInt(psForm.year, 10);

    if (!basic || basic <= 0) {
      setPsBasicError('Basic salary must be greater than 0.');
      return;
    }

    try {
      const existing = await apiFetch(`/payslips?employee_id=${psForm.employeeId}`);
      const duplicate = (existing || []).find((s) => s.month === month && s.year === year);
      if (duplicate) {
        showAlert(
          'Already Generated',
          `A payslip for ${empName} for ${MONTHS[month - 1]} ${year} already exists. Delete it first if you need to regenerate.`
        );
        return;
      }

      await apiFetch('/payslips', {
        method: 'POST',
        body: JSON.stringify({
          employee_id: psForm.employeeId,
          employee_name: empName,
          department_id: String(myDept.id || myDept._id || ''),
          month,
          year,
          basic_salary: basic,
          allowances: allow,
          deductions: deduct,
          generated_by: currentUser.name
        })
      });
      setPayslipModalOpen(false);
      loadDeptPayslips();
      showAlert('Payslip Generated', `Payslip for ${empName} (${MONTHS[month - 1]} ${year}) has been created.`);
    } catch (err) {
      showAlert('Error', err.message || 'Failed to generate payslip.');
    }
  };

  const dhDownloadPayslip = (slip) => {
    const period = `${MONTHS[slip.month - 1]} ${slip.year}`;
    const html = `
      <html><head><title>Payslip - ${slip.employee_name}</title>
      <style>
        body{font-family:Arial,sans-serif;padding:32px;color:#0f0d1a;}
        h2{margin-bottom:4px;}
        .sub{color:#7c6b9a;font-size:0.82rem;margin-bottom:24px;}
        table{width:100%;border-collapse:collapse;margin-top:16px;}
        td{padding:10px 14px;border-bottom:1px solid #e2e8f0;}
        .net{background:#ede9f5;font-weight:700;color:#522377;}
        .footer{margin-top:24px;font-size:0.72rem;color:#7c6b9a;text-align:center;}
      </style></head><body>
      <h2>CampusFix — Payslip</h2>
      <div class="sub">${period} &nbsp;|&nbsp; ${slip.employee_name}</div>
      <table>
        <tr><td>Basic Salary</td><td>₹${Number(slip.basic_salary).toLocaleString()}</td></tr>
        <tr><td style="color:green;">Allowances</td><td style="color:green;">+ ₹${Number(slip.allowances || 0).toLocaleString()}</td></tr>
        <tr><td style="color:red;">Deductions</td><td style="color:red;">- ₹${Number(slip.deductions || 0).toLocaleString()}</td></tr>
        <tr class="net"><td>Net Salary</td><td>₹${Number(slip.net_salary).toLocaleString()}</td></tr>
      </table>
      <div class="footer">Generated by ${slip.generated_by || 'Dept Head'} &nbsp;|&nbsp; Computer-generated payslip</div>
      </body></html>`;
    const win = window.open('', '_blank');
    win.document.write(html);
    win.document.close();
    win.print();
  };

  if (!currentUser || currentUser.role !== 'dept_head') return null;

  const todayStr = new Date().toISOString().split('T')[0];
  const actionRequired = complaintsData
    .filter((c) => c.status === 'Pending' || c.status === 'Reopened' || c.status === 'Overdue')
    .slice(0, 5);

  const availableEmps = employees.filter((e) => e.availability === 'Available' || !e.availability);
  const busyEmps = employees.filter((e) => e.availability === 'Busy');
  const selectedAssignEmp = employees.find((e) => String(e.id) === String(assignModal.empId));
  const assignDotColor = !selectedAssignEmp
    ? 'var(--border)'
    : selectedAssignEmp.availability === 'Busy'
    ? 'var(--warning)'
    : 'var(--success)';

  const psNetPreview = Math.max(
    0,
    (parseFloat(psForm.basic || 0) || 0) + (parseFloat(psForm.allow || 0) || 0) - (parseFloat(psForm.deduct || 0) || 0)
  );

  let headClockBtnLabel = 'Clock In';
  let headClockBtnStyle = { minWidth: '160px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' };
  let headClockDisabled = headClockLoading;
  if (headClockLoading) {
    headClockBtnLabel = 'Verifying Location…';
  } else if (todayHeadRecord && !todayHeadRecord.clock_out) {
    headClockBtnLabel = 'Clock Out';
    headClockBtnStyle = { ...headClockBtnStyle, background: 'var(--danger, #ef4444)' };
  } else if (todayHeadRecord && todayHeadRecord.clock_out) {
    headClockBtnLabel = 'Shift Completed';
    headClockDisabled = true;
    headClockBtnStyle = {
      ...headClockBtnStyle,
      opacity: 0.65,
      cursor: 'not-allowed',
      background: 'var(--bg-tertiary)',
      color: 'var(--text-muted)'
    };
  }

  const navItems = [
    {
      id: 'overview',
      label: 'Overview',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="7" height="7" />
          <rect x="14" y="3" width="7" height="7" />
          <rect x="14" y="14" width="7" height="7" />
          <rect x="3" y="14" width="7" height="7" />
        </svg>
      )
    },
    {
      id: 'dept-complaints',
      label: 'Complaints',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
      )
    },
    {
      id: 'employees',
      label: 'Employees',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      )
    },
    {
      id: 'dh-my-attendance',
      label: 'My Attendance',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      )
    },
    {
      id: 'dh-attendance',
      label: 'Staff Attendance',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      )
    },
    {
      id: 'dh-leaves',
      label: 'Leave Requests',
      badge: pendingLeavesBadge,
      badgeId: 'dhLeavesNavBadge',
      badgeTitle: `${pendingLeavesBadge} pending employee leave application${pendingLeavesBadge > 1 ? 's' : ''}`,
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      )
    },
    {
      id: 'dh-payslips',
      label: 'Payslips',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="12" y1="1" x2="12" y2="23" />
          <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
        </svg>
      )
    }
  ];

  return (
    <DashboardLayout
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={handleTabChange}
      pageTitle={TAB_TITLES[activeTab] || 'Dashboard Overview'}
      userRoleLabel="Dept Head"
      onLogout={handleLogout}
      afterMain={
        <>
          {/* Assign Complaint Modal */}
          <Modal
            open={assignModal.open}
            onClose={() => setAssignModal({ open: false, compId: null, empId: '', deadline: '' })}
            title="Assign Complaint"
            subtitle="Select an employee and set a resolution deadline."
            footer={
              <>
                <button
                  className="btn-ghost"
                  type="button"
                  onClick={() => setAssignModal({ open: false, compId: null, empId: '', deadline: '' })}
                >
                  Cancel
                </button>
                <button className="btn-primary" type="button" onClick={submitAssignment}>
                  Assign →
                </button>
              </>
            }
          >
            <div className="form-group" style={{ marginBottom: '16px' }}>
              <label>Available Employees</label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span
                  id="assignStatusDot"
                  title={selectedAssignEmp ? (selectedAssignEmp.availability === 'Busy' ? 'Busy' : 'Available') : ''}
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '50%',
                    background: assignDotColor,
                    flexShrink: 0,
                    transition: 'background 0.2s ease'
                  }}
                />
                <select
                  id="assignSelect"
                  style={{ flex: 1 }}
                  value={assignModal.empId}
                  onChange={(e) => setAssignModal((prev) => ({ ...prev, empId: e.target.value }))}
                >
                  {availableEmps.length === 0 && busyEmps.length === 0 && (
                    <option value="" disabled>
                      No employees in this department yet.
                    </option>
                  )}
                  {availableEmps.length > 0 && (
                    <optgroup label="Available">
                      {availableEmps.map((e) => (
                        <option key={e.id} value={String(e.id)}>
                          {e.name} — {e.designation || 'Staff'}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {busyEmps.length > 0 && (
                    <optgroup label="Busy">
                      {busyEmps.map((e) => (
                        <option key={e.id} value={String(e.id)}>
                          {e.name} — {e.designation || 'Staff'}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>
            </div>
            <div className="form-group" style={{ marginBottom: '8px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
                Deadline <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(optional)</span>
              </label>
              <input
                type="date"
                id="assignDeadline"
                value={assignModal.deadline}
                onChange={(e) => setAssignModal((prev) => ({ ...prev, deadline: e.target.value }))}
              />
            </div>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
              <button
                type="button"
                className="action-btn"
                onClick={() => setAssignModal((prev) => ({ ...prev, deadline: getPresetDeadline(1) }))}
              >
                +1 day
              </button>
              <button
                type="button"
                className="action-btn"
                onClick={() => setAssignModal((prev) => ({ ...prev, deadline: getPresetDeadline(3) }))}
              >
                +3 days
              </button>
              <button
                type="button"
                className="action-btn"
                onClick={() => setAssignModal((prev) => ({ ...prev, deadline: getPresetDeadline(7) }))}
              >
                +7 days
              </button>
            </div>
          </Modal>

          {/* Add Employee Modal */}
          <Modal
            open={empModalOpen}
            onClose={() => setEmpModalOpen(false)}
            title="Add New Employee"
            subtitle="Create a staff account for your department."
          >
            <form id="empForm" onSubmit={submitEmployee}>
              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label>Full Name</label>
                <input
                  type="text"
                  id="empName"
                  className={empErrors.empName ? 'cf-input-error' : undefined}
                  required
                  placeholder="e.g. Rajan Sharma"
                  value={empForm.name}
                  onChange={(e) => setEmpForm((p) => ({ ...p, name: e.target.value }))}
                />
                {empErrors.empName && <span className="cf-field-error" style={{ display: 'block' }}>{empErrors.empName}</span>}
              </div>
              <div className="form-row" style={{ marginBottom: '14px' }}>
                <div className="form-group">
                  <label>Email</label>
                  <input
                    type="email"
                    id="empEmail"
                    className={empErrors.empEmail ? 'cf-input-error' : undefined}
                    required
                    value={empForm.email}
                    onChange={(e) => setEmpForm((p) => ({ ...p, email: e.target.value }))}
                  />
                  {empErrors.empEmail && <span className="cf-field-error" style={{ display: 'block' }}>{empErrors.empEmail}</span>}
                </div>
                <div className="form-group">
                  <label>Password (Temporary)</label>
                  <input
                    type="password"
                    id="empPassword"
                    className={empErrors.empPassword ? 'cf-input-error' : undefined}
                    required
                    minLength={6}
                    value={empForm.password}
                    onChange={(e) => setEmpForm((p) => ({ ...p, password: e.target.value }))}
                  />
                  {empErrors.empPassword && (
                    <span className="cf-field-error" style={{ display: 'block' }}>{empErrors.empPassword}</span>
                  )}
                </div>
              </div>
              <div className="form-row" style={{ marginBottom: '14px' }}>
                <div className="form-group">
                  <label>Designation</label>
                  <input
                    type="text"
                    id="empDesig"
                    className={empErrors.empDesig ? 'cf-input-error' : undefined}
                    required
                    placeholder="e.g. Senior Electrician"
                    value={empForm.designation}
                    onChange={(e) => setEmpForm((p) => ({ ...p, designation: e.target.value }))}
                  />
                  {empErrors.empDesig && <span className="cf-field-error" style={{ display: 'block' }}>{empErrors.empDesig}</span>}
                </div>
                <div className="form-group">
                  <label>Phone</label>
                  <input
                    type="text"
                    id="empPhone"
                    className={empErrors.empPhone ? 'cf-input-error' : undefined}
                    placeholder="Optional"
                    value={empForm.phone}
                    onChange={(e) => setEmpForm((p) => ({ ...p, phone: e.target.value }))}
                  />
                  {empErrors.empPhone && <span className="cf-field-error" style={{ display: 'block' }}>{empErrors.empPhone}</span>}
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-ghost" onClick={() => setEmpModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Save Employee
                </button>
              </div>
            </form>
          </Modal>

          {/* Edit Employee Modal */}
          <Modal
            open={editEmpModal.open}
            onClose={() => setEditEmpModal({ open: false, id: '', name: '', designation: '', phone: '' })}
            title="Edit Employee"
            subtitle="Update staff details."
          >
            <form id="editEmpForm" onSubmit={submitEditEmployee}>
              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label>Full Name</label>
                <input
                  type="text"
                  id="editEmpName"
                  className={editEmpErrors.editEmpName ? 'cf-input-error' : undefined}
                  required
                  value={editEmpModal.name}
                  onChange={(e) => setEditEmpModal((p) => ({ ...p, name: e.target.value }))}
                />
                {editEmpErrors.editEmpName && (
                  <span className="cf-field-error" style={{ display: 'block' }}>{editEmpErrors.editEmpName}</span>
                )}
              </div>
              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label>Designation</label>
                <input
                  type="text"
                  id="editEmpDesig"
                  className={editEmpErrors.editEmpDesig ? 'cf-input-error' : undefined}
                  required
                  value={editEmpModal.designation}
                  onChange={(e) => setEditEmpModal((p) => ({ ...p, designation: e.target.value }))}
                />
                {editEmpErrors.editEmpDesig && (
                  <span className="cf-field-error" style={{ display: 'block' }}>{editEmpErrors.editEmpDesig}</span>
                )}
              </div>
              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label>Phone</label>
                <input
                  type="text"
                  id="editEmpPhone"
                  className={editEmpErrors.editEmpPhone ? 'cf-input-error' : undefined}
                  value={editEmpModal.phone}
                  onChange={(e) => setEditEmpModal((p) => ({ ...p, phone: e.target.value }))}
                />
                {editEmpErrors.editEmpPhone && (
                  <span className="cf-field-error" style={{ display: 'block' }}>{editEmpErrors.editEmpPhone}</span>
                )}
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setEditEmpModal({ open: false, id: '', name: '', designation: '', phone: '' })}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Save Changes
                </button>
              </div>
            </form>
          </Modal>

          {/* Generate Payslip Modal */}
          <Modal
            open={payslipModalOpen}
            onClose={() => setPayslipModalOpen(false)}
            title="Generate Monthly Payslip"
            subtitle="Create a payslip for one of your employees."
          >
            <form id="payslipForm" onSubmit={submitPayslip}>
              <div className="form-group" style={{ marginBottom: '16px' }}>
                <label>Employee</label>
                <select
                  id="psEmployee"
                  required
                  value={psForm.employeeId}
                  onChange={(e) => setPsForm((p) => ({ ...p, employeeId: e.target.value }))}
                >
                  <option value="" disabled>
                    Select an employee
                  </option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                      {e.designation ? ` (${e.designation})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-row" style={{ marginBottom: '16px' }}>
                <div className="form-group">
                  <label>Month</label>
                  <select
                    id="psMonth"
                    required
                    value={psForm.month}
                    onChange={(e) => setPsForm((p) => ({ ...p, month: e.target.value }))}
                  >
                    <option value="1">January</option>
                    <option value="2">February</option>
                    <option value="3">March</option>
                    <option value="4">April</option>
                    <option value="5">May</option>
                    <option value="6">June</option>
                    <option value="7">July</option>
                    <option value="8">August</option>
                    <option value="9">September</option>
                    <option value="10">October</option>
                    <option value="11">November</option>
                    <option value="12">December</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Year</label>
                  <input
                    type="number"
                    id="psYear"
                    min={2020}
                    max={2099}
                    required
                    value={psForm.year}
                    onChange={(e) => setPsForm((p) => ({ ...p, year: e.target.value }))}
                  />
                </div>
              </div>
              <div className="form-group" style={{ marginBottom: '16px' }}>
                <label>Basic Salary (₹)</label>
                <input
                  type="number"
                  id="psBasic"
                  className={psBasicError ? 'cf-input-error' : undefined}
                  placeholder="e.g. 25000"
                  required
                  min={0}
                  value={psForm.basic}
                  onChange={(e) => setPsForm((p) => ({ ...p, basic: e.target.value }))}
                />
                {psBasicError && <span className="cf-field-error" style={{ display: 'block' }}>{psBasicError}</span>}
              </div>
              <div className="form-row" style={{ marginBottom: '20px' }}>
                <div className="form-group">
                  <label>Allowances (₹)</label>
                  <input
                    type="number"
                    id="psAllow"
                    min={0}
                    value={psForm.allow}
                    onChange={(e) => setPsForm((p) => ({ ...p, allow: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label>Deductions (₹)</label>
                  <input
                    type="number"
                    id="psDeduct"
                    min={0}
                    value={psForm.deduct}
                    onChange={(e) => setPsForm((p) => ({ ...p, deduct: e.target.value }))}
                  />
                </div>
              </div>
              <div
                style={{
                  background: 'var(--bg-surface-2)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius)',
                  padding: '12px 16px',
                  marginBottom: '20px',
                  fontSize: '0.86rem'
                }}
              >
                Net Salary:{' '}
                <strong id="psNetPreview" style={{ color: 'var(--accent)' }}>
                  ₹{psNetPreview.toLocaleString()}
                </strong>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-ghost" onClick={() => setPayslipModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Generate
                </button>
              </div>
            </form>
          </Modal>

          {/* Dept Head Apply Leave Modal */}
          <Modal
            open={headLeaveModalOpen}
            onClose={() => setHeadLeaveModalOpen(false)}
            title="Apply for Leave"
            subtitle="Submit your leave request to Campus Administrator."
            maxWidth="500px"
          >
            <form id="headApplyLeaveForm" onSubmit={submitHeadLeave}>
              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label>Leave Type</label>
                <select
                  id="headLeaveType"
                  required
                  value={headLeaveForm.leaveType}
                  onChange={(e) => setHeadLeaveForm((p) => ({ ...p, leaveType: e.target.value }))}
                >
                  <option value="" disabled>
                    Select leave type
                  </option>
                  <option value="Casual Leave">Casual Leave</option>
                  <option value="Sick Leave">Sick Leave</option>
                  <option value="Annual Leave">Annual Leave</option>
                  <option value="Emergency Leave">Emergency Leave</option>
                </select>
              </div>
              <div className="form-row" style={{ marginBottom: '14px' }}>
                <div className="form-group">
                  <label>From Date</label>
                  <input
                    type="date"
                    id="headLeaveFrom"
                    min={todayStr}
                    required
                    value={headLeaveForm.fromDate}
                    onChange={(e) => setHeadLeaveForm((p) => ({ ...p, fromDate: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label>To Date</label>
                  <input
                    type="date"
                    id="headLeaveTo"
                    min={todayStr}
                    required
                    value={headLeaveForm.toDate}
                    onChange={(e) => setHeadLeaveForm((p) => ({ ...p, toDate: e.target.value }))}
                  />
                </div>
              </div>
              <div className="form-group" style={{ marginBottom: '20px' }}>
                <label>Reason for Leave</label>
                <textarea
                  id="headLeaveReason"
                  rows={3}
                  required
                  placeholder="Provide clear reason or handover details..."
                  value={headLeaveForm.reason}
                  onChange={(e) => setHeadLeaveForm((p) => ({ ...p, reason: e.target.value }))}
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-ghost" onClick={() => setHeadLeaveModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Submit Application
                </button>
              </div>
            </form>
          </Modal>
        </>
      }
    >
      {/* TAB: OVERVIEW */}
      {activeTab === 'overview' && (
        <section id="tab-overview" className="tab-pane active">
          <div className="stats-grid">
            <StatCard
              title="Total"
              value={stats.total}
              valueId="statTotal"
              iconColor="indigo"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
              }
            />
            <StatCard
              title="Pending"
              value={stats.pending}
              valueId="statPending"
              iconColor="yellow"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              }
            />
            <StatCard
              title="In Progress"
              value={stats.inProgress}
              valueId="statInProgress"
              iconColor="blue"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                </svg>
              }
            />
            <StatCard
              title="Closed"
              value={stats.closed}
              valueId="statClosed"
              iconColor="green"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              }
            />
            <StatCard
              title="Reopened"
              value={stats.reopened}
              valueId="statReopened"
              iconColor="red"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="1 4 1 10 7 10" />
                  <polyline points="23 20 23 14 17 14" />
                  <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4-4.64 4.36A9 9 0 0 1 3.51 15" />
                </svg>
              }
            />
            <StatCard
              title="Overdue"
              value={stats.overdue}
              valueId="statOverdue"
              cardStyle={{ borderColor: 'var(--warning)' }}
              titleStyle={{ color: 'var(--warning)' }}
              valueStyle={{ color: 'var(--warning)' }}
              iconColor="yellow"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              }
            />
          </div>

          <div className="recent-section">
            <div className="section-header-row">
              <h3>Action Required</h3>
              <a
                href="#"
                className="view-all"
                onClick={(e) => {
                  e.preventDefault();
                  handleTabChange('dept-complaints');
                }}
              >
                View All →
              </a>
            </div>
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Title &amp; Location</th>
                    <th>Urgency</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody id="actionRequiredBody">
                  {actionRequired.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px' }}>
                        No pending actions.
                      </td>
                    </tr>
                  ) : (
                    actionRequired.map((c) => {
                      const locText = c.location_desc || `Loc ID: ${c.location_id}`;
                      return (
                        <tr key={c.id} style={c.status === 'Overdue' ? { background: 'var(--danger-bg)' } : undefined}>
                          <td>#CF-{c.id}</td>
                          <td>
                            <strong>{c.title}</strong>
                            <small>{locText}</small>
                          </td>
                          <td>
                            <span className={`urgency-${(c.urgency || '').toLowerCase()}`}>{c.urgency}</span>
                          </td>
                          <td>
                            <StatusBadge status={c.status} />
                            <DeadlineBadge deadline={c.deadline} status={c.status} />
                          </td>
                          <td>{formatDate(c.created_at)}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* TAB: COMPLAINTS */}
      {activeTab === 'dept-complaints' && (
        <section id="tab-dept-complaints" className="tab-pane active">
          <div className="filter-row">
            <select
              id="filterStatus"
              value={filterStatus}
              onChange={(e) => {
                const val = e.target.value;
                setFilterStatus(val);
                loadComplaintsAndStats(myDeptRef.current, val);
              }}
            >
              <option value="">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Overdue">Overdue</option>
              <option value="Waiting Confirmation">Waiting Confirmation</option>
              <option value="Closed">Closed</option>
              <option value="Reopened">Reopened</option>
            </select>
            <input
              type="date"
              id="filterDate"
              value={filterDate}
              onChange={(e) => {
                setFilterDate(e.target.value);
                loadComplaintsAndStats(myDeptRef.current, filterStatus);
              }}
            />
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Title / Location</th>
                  <th>Urgency</th>
                  <th>Status</th>
                  <th>Assigned To</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody id="allComplaintsBody">
                {complaintsData.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px' }}>
                      No complaints found.
                    </td>
                  </tr>
                ) : (
                  complaintsData.map((c) => {
                    const isOverdue = c.status === 'Overdue';
                    const locText = c.location_desc || `Loc ID: ${c.location_id}`;
                    let actionCell = <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>—</span>;
                    if (c.status === 'Pending' || c.status === 'Reopened') {
                      actionCell = (
                        <button className="action-btn" type="button" onClick={() => openAssignModal(c.id)}>
                          Assign
                        </button>
                      );
                    } else if (c.status === 'In Progress' || c.status === 'Overdue') {
                      actionCell = (
                        <span style={{ fontSize: '0.78rem', color: 'var(--info)' }}>
                          🔧 Being fixed by {c.assigned_to_name || 'staff'}
                        </span>
                      );
                    } else if (c.status === 'Waiting Confirmation') {
                      actionCell = <span style={{ fontSize: '0.78rem', color: 'var(--warning)' }}>⏳ Awaiting Student</span>;
                    } else if (c.status === 'Closed') {
                      actionCell = <span style={{ fontSize: '0.78rem', color: 'var(--success)' }}>✓ Closed</span>;
                    }

                    return (
                      <tr key={c.id} style={isOverdue ? { background: 'var(--danger-bg)' } : undefined}>
                        <td>#CF-{c.id}</td>
                        <td>
                          <strong>{c.title}</strong>
                          {c.upvote_count > 0 && (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                                fontSize: '0.72rem',
                                background: 'var(--accent-light)',
                                color: 'var(--accent)',
                                padding: '2px 7px',
                                borderRadius: '20px',
                                marginLeft: '6px',
                                fontWeight: 600
                              }}
                            >
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                <polyline points="18 15 12 9 6 15" />
                              </svg>
                              {c.upvote_count}
                            </span>
                          )}
                          <small>{locText}</small>
                          <small>By: {c.user_name || 'Student'}</small>
                        </td>
                        <td>
                          <span className={`urgency-${(c.urgency || '').toLowerCase()}`}>{c.urgency}</span>
                        </td>
                        <td>
                          <StatusBadge status={c.status} />
                          <DeadlineBadge deadline={c.deadline} status={c.status} />
                        </td>
                        <td style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{c.assigned_to_name || 'Unassigned'}</td>
                        <td>{actionCell}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB: EMPLOYEES */}
      {activeTab === 'employees' && (
        <section id="tab-employees" className="tab-pane active">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>Manage Employees</h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '2px' }}>Add and manage your department staff.</p>
            </div>
            <button
              className="btn-primary"
              type="button"
              onClick={() => {
                setEmpForm({ name: '', email: '', password: '', designation: '', phone: '' });
                setEmpErrors({});
                setEmpModalOpen(true);
              }}
            >
              + Add Employee
            </button>
          </div>
          <div
            id="employeesGrid"
            className="employee-grid"
            style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '16px' }}
          >
            {employees.length === 0 ? (
              <div style={{ textAlign: 'center', width: '100%', color: 'var(--text-muted)', padding: '40px' }}>
                No employees added yet.
              </div>
            ) : (
              employees.map((e) => {
                const initials = (e.name || 'Emp')
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .substring(0, 2)
                  .toUpperCase();
                const isAvail = e.availability === 'Available' || !e.availability;
                let deadlineCrossedCount = 0;
                complaintsData
                  .filter((c) => String(c.assigned_to_id) === String(e.id))
                  .forEach((c) => {
                    if (c.deadline) {
                      const today = new Date();
                      today.setHours(0, 0, 0, 0);
                      const dDay = new Date(`${c.deadline}T00:00:00`);
                      const diff = Math.round((dDay - today) / (1000 * 60 * 60 * 24));
                      if (c.status === 'Closed' || c.status === 'Resolved') {
                        if (diff < 0) deadlineCrossedCount += 1;
                      } else if (diff < 0 || c.status === 'Overdue') {
                        deadlineCrossedCount += 1;
                      }
                    }
                  });

                return (
                  <div className="employee-card" key={e.id}>
                    <div className="employee-card-top">
                      <div className="employee-avatar">{initials}</div>
                      <div>
                        <div className="employee-name">{e.name}</div>
                        <div className="employee-desig">{e.designation}</div>
                        {deadlineCrossedCount > 0 && (
                          <div
                            style={{
                              color: 'var(--danger)',
                              fontSize: '0.75rem',
                              marginTop: '5px',
                              fontWeight: 600,
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <circle cx="12" cy="12" r="10" />
                              <line x1="12" y1="8" x2="12" y2="12" />
                              <line x1="12" y1="16" x2="12.01" y2="16" />
                            </svg>
                            Deadline crossed = {deadlineCrossedCount}
                          </div>
                        )}
                      </div>
                      <span className={`employee-status ${isAvail ? 'available' : 'busy'}`}>
                        {isAvail ? 'Available' : 'Busy'}
                      </span>
                    </div>
                    <div className="employee-card-footer">
                      <button
                        className="action-btn"
                        type="button"
                        onClick={() => {
                          setEditEmpErrors({});
                          setEditEmpModal({
                            open: true,
                            id: e.id,
                            name: e.name,
                            designation: e.designation,
                            phone: e.phone || ''
                          });
                        }}
                      >
                        Edit
                      </button>
                      <button className="action-btn danger" type="button" onClick={() => removeEmployee(e.id)}>
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* TAB: MY ATTENDANCE */}
      {activeTab === 'dh-my-attendance' && (
        <section id="tab-dh-my-attendance" className="tab-pane active">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>Department Head Attendance</h3>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: '3px' }}>
                Mark your daily shift check-in &amp; check-out. Synced directly with Campus Administration.
              </p>
            </div>
            <button
              className="btn-primary"
              id="dhHeadClockBtn"
              type="button"
              disabled={headClockDisabled}
              onClick={handleHeadClockAction}
              style={headClockBtnStyle}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <span id="dhHeadClockBtnLabel">{headClockBtnLabel}</span>
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '12px 16px',
              borderRadius: 'var(--radius)',
              border: '1px solid rgba(99,102,241,0.25)',
              background: 'rgba(99,102,241,0.06)',
              marginBottom: '22px',
              fontSize: '0.84rem',
              color: 'var(--text-secondary)'
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" style={{ flexShrink: 0 }}>
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <span>
              Attendance is verified against <strong style={{ color: 'var(--text-primary)' }}>Chitkara University Campus Geofence</strong>. Your attendance is analyzed live on the Super Admin Portal.
            </span>
          </div>

          <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', marginBottom: '24px' }}>
            <StatCard
              title="Days Present (This Month)"
              value={headAttKpis.present}
              valueId="dhHeadPresentCount"
              iconColor="green"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20 6L9 17l-5-5" />
                </svg>
              }
            />
            <StatCard
              title="Punctual / On-Time"
              value={headAttKpis.onTime}
              valueId="dhHeadOnTimeCount"
              iconColor="indigo"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              }
            />
            <StatCard
              title="Late Arrivals"
              value={headAttKpis.late}
              valueId="dhHeadLateCount"
              iconColor="yellow"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              }
            />
            <StatCard
              title="Avg. Hours / Day"
              value={
                <>
                  {headAttKpis.avgHours} <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Hrs</span>
                </>
              }
              valueId="dhHeadAvgHours"
              iconColor="blue"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              }
            />
          </div>

          {todayHeadRecord && (
            <div
              id="dhHeadClockStatusBanner"
              style={{
                display: 'block',
                padding: '12px 18px',
                borderRadius: 'var(--radius)',
                marginBottom: '20px',
                fontSize: '0.88rem',
                fontWeight: 600,
                border: `1px solid ${todayHeadRecord.clock_out ? 'var(--accent)' : 'var(--success)'}`,
                background: todayHeadRecord.clock_out ? 'rgba(99,102,241,0.08)' : 'var(--success-bg)',
                color: todayHeadRecord.clock_out ? 'var(--accent)' : 'var(--success)'
              }}
            >
              {todayHeadRecord.clock_out ? (
                <>
                  ✓ You completed your shift today ({todayHeadRecord.clock_in} — {todayHeadRecord.clock_out},{' '}
                  <strong>{todayHeadRecord.working_hours || 0} hrs</strong>).
                </>
              ) : (
                <>
                  ✓ You are currently clocked in today at <span id="dhHeadClockInTimeText">{todayHeadRecord.clock_in}</span>. Don&apos;t forget to Clock Out at shift end.
                </>
              )}
            </div>
          )}

          <div className="section-header-row" style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: '0.95rem', fontWeight: 700 }}>My Attendance History</h3>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Stored permanently in MongoDB Atlas</span>
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Clock In</th>
                  <th>Clock Out</th>
                  <th>Working Hours</th>
                  <th>Shift Type</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody id="dhHeadMyAttendanceBody">
                {headAttError ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--danger)', padding: '24px' }}>
                      Failed to load attendance records.
                    </td>
                  </tr>
                ) : headAttRecords.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '32px' }}>
                      No attendance records found yet. Click <strong>Clock In</strong> to begin today&apos;s shift!
                    </td>
                  </tr>
                ) : (
                  headAttRecords.map((r, idx) => {
                    const statusClass =
                      r.status === 'Present' ? 'status-closed' : r.status === 'Late_1' || r.status === 'Late' ? 'status-pending' : 'status-reopened';
                    const displayStatus =
                      r.status === 'Late_1' ? 'Slightly Late' : r.status === 'Late_2' ? 'Late' : r.status || 'Present';
                    return (
                      <tr key={r.id || r._id || idx}>
                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{r.date}</td>
                        <td>{r.clock_in || '—'}</td>
                        <td>{r.clock_out || '—'}</td>
                        <td>{r.working_hours ? `${r.working_hours.toFixed(1)} hrs` : r.clock_out ? '0.0 hrs' : 'In Progress'}</td>
                        <td>
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', background: 'var(--bg-tertiary)', padding: '3px 8px', borderRadius: '6px' }}>
                            Regular
                          </span>
                        </td>
                        <td>
                          <StatusBadge status={displayStatus} classNameOverride={statusClass} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB: STAFF ATTENDANCE */}
      {activeTab === 'dh-attendance' && (
        <section id="tab-dh-attendance" className="tab-pane active">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>Employee Attendance</h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                See who clocked in when — filter by date or employee.
              </p>
            </div>
            <div className="filter-row" style={{ margin: 0, flexWrap: 'wrap' }}>
              <input
                type="date"
                id="dhAttDateFilter"
                value={dhAttDateFilter}
                onChange={(e) => {
                  const v = e.target.value;
                  setDhAttDateFilter(v);
                  loadDeptAttendance(v, dhAttEmpFilter);
                }}
                style={{ minWidth: '160px' }}
              />
              <select
                id="dhAttEmpFilter"
                value={dhAttEmpFilter}
                onChange={(e) => {
                  const v = e.target.value;
                  setDhAttEmpFilter(v);
                  loadDeptAttendance(dhAttDateFilter, v);
                }}
                style={{ minWidth: '170px' }}
              >
                <option value="">All Employees</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Date</th>
                  <th>Clock In</th>
                  <th>Clock Out</th>
                  <th>Working Hrs</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody id="dhAttBody">
                {staffAttRecords.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '32px' }}>
                      No records found.
                    </td>
                  </tr>
                ) : (
                  staffAttRecords.map((r, idx) => {
                    const emp = employees.find((e) => String(e.id) === String(r.employee_id));
                    const empName = emp ? emp.name : `Emp #${r.employee_id}`;
                    const statusClass =
                      r.status === 'Present' ? 'status-closed' : r.status === 'Late_1' || r.status === 'Late' ? 'status-pending' : 'status-reopened';
                    const displayStatus =
                      r.status === 'Late_1' ? 'Slightly Late' : r.status === 'Late_2' ? 'Late' : r.status || 'Present';
                    return (
                      <tr key={r.id || idx}>
                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{empName}</td>
                        <td>{r.date}</td>
                        <td>{r.clock_in || '—'}</td>
                        <td>{r.clock_out || '—'}</td>
                        <td>{r.working_hours ? `${r.working_hours.toFixed(1)} hrs` : '—'}</td>
                        <td>
                          <StatusBadge status={displayStatus} classNameOverride={statusClass} />
                          {r.status === 'Early Departure' && r.off_campus_count ? (
                            <small style={{ color: 'var(--danger)', display: 'block', marginTop: '2px' }}>
                              Left campus {r.off_campus_count}x ({r.off_campus_times})
                            </small>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB: LEAVE REQUESTS */}
      {activeTab === 'dh-leaves' && (
        <section id="tab-dh-leaves" className="tab-pane active">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>Leave Management</h3>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                Apply for personal leave (reviewed by Super Admin) and manage departmental staff requests.
              </p>
            </div>
            <button className="btn-primary" type="button" onClick={openHeadApplyLeaveModal} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Apply for Leave
            </button>
          </div>

          <div style={{ marginBottom: '28px' }}>
            <div className="section-header-row" style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>My Leave Applications</h4>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Decided by Campus Administrator</span>
            </div>
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Leave Type</th>
                    <th>Dates</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th>Admin Review Details</th>
                  </tr>
                </thead>
                <tbody id="dhMyLeavesBody">
                  {myLeavesError ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', color: 'var(--danger)', padding: '24px' }}>
                        Failed to load your leave applications.
                      </td>
                    </tr>
                  ) : myLeaves.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px' }}>
                        You haven&apos;t submitted any leave applications yet. Click <strong>Apply for Leave</strong> above.
                      </td>
                    </tr>
                  ) : (
                    myLeaves.map((l, idx) => {
                      const statusClass =
                        l.status === 'Approved' ? 'status-closed' : l.status === 'Rejected' ? 'status-reopened' : 'status-pending';
                      return (
                        <tr key={l.id || idx}>
                          <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{l.leave_type}</td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            {l.from_date} → {l.to_date}
                          </td>
                          <td style={{ maxWidth: '220px', color: 'var(--text-secondary)' }}>{l.reason}</td>
                          <td>
                            <StatusBadge status={l.status} classNameOverride={statusClass} />
                          </td>
                          <td>
                            {l.status === 'Pending' ? (
                              <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  <circle cx="12" cy="12" r="10" />
                                  <polyline points="12 6 12 12 16 14" />
                                </svg>
                                Awaiting Admin Action
                              </span>
                            ) : (
                              <>
                                <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                                  {l.reviewed_by || 'Admin'}
                                </div>
                                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                                  {l.reviewed_at ? new Date(l.reviewed_at).toLocaleDateString() : ''}
                                </div>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <div className="section-header-row" style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>Department Staff Requests</h4>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Reviewed and Approved by You</span>
            </div>
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Type</th>
                    <th>Dates</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody id="dhLeaveBody">
                  {staffLeaves.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px' }}>
                        No employee leave applications found.
                      </td>
                    </tr>
                  ) : (
                    staffLeaves.map((l, idx) => {
                      const statusClass =
                        l.status === 'Approved' ? 'status-closed' : l.status === 'Rejected' ? 'status-reopened' : 'status-pending';
                      return (
                        <tr key={l.id || idx}>
                          <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{l.employee_name || 'Employee'}</td>
                          <td>{l.leave_type}</td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            {l.from_date} → {l.to_date}
                          </td>
                          <td style={{ maxWidth: '200px', color: 'var(--text-secondary)' }}>{l.reason}</td>
                          <td>
                            <StatusBadge status={l.status} classNameOverride={statusClass} />
                          </td>
                          <td>
                            {l.status === 'Pending' ? (
                              <div style={{ display: 'flex', gap: '6px' }}>
                                <button
                                  className="action-btn"
                                  style={{ color: 'var(--success)', borderColor: 'rgba(16,185,129,0.3)' }}
                                  type="button"
                                  onClick={() => reviewLeave(l.id, 'Approved')}
                                >
                                  Approve
                                </button>
                                <button className="action-btn danger" type="button" onClick={() => reviewLeave(l.id, 'Rejected')}>
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>{l.status}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* TAB: PAYSLIPS */}
      {activeTab === 'dh-payslips' && (
        <section id="tab-dh-payslips" className="tab-pane active">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>Payslip Management</h3>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                View your official compensation payslips issued by Super Admin, and issue payslips for your staff.
              </p>
            </div>
            <button className="btn-primary" type="button" onClick={openPayslipModal} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              + Issue Staff Payslip
            </button>
          </div>

          <div style={{ marginBottom: '28px' }}>
            <div className="section-header-row" style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>My Payslips (Issued by Super Admin)</h4>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Verified Monthly Remuneration</span>
            </div>
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Period</th>
                    <th>Basic Salary</th>
                    <th>Allowances</th>
                    <th>Deductions</th>
                    <th>Net Disbursed</th>
                    <th>Issued By</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody id="dhMyPayslipsBody">
                  {myPayslipsError ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', color: 'var(--danger)', padding: '24px' }}>
                        Failed to load your payslips.
                      </td>
                    </tr>
                  ) : myPayslips.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px' }}>
                        No payslips have been issued for you by Super Admin yet.
                      </td>
                    </tr>
                  ) : (
                    myPayslips.map((s, idx) => (
                      <tr key={s.id || idx}>
                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                          {MONTHS[s.month - 1]} {s.year}
                        </td>
                        <td>₹{Number(s.basic_salary).toLocaleString()}</td>
                        <td style={{ color: 'var(--success)' }}>+₹{Number(s.allowances || 0).toLocaleString()}</td>
                        <td style={{ color: 'var(--danger)' }}>-₹{Number(s.deductions || 0).toLocaleString()}</td>
                        <td style={{ fontWeight: 700, color: 'var(--accent)' }}>₹{Number(s.net_salary).toLocaleString()}</td>
                        <td>
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{s.generated_by || 'Super Admin'}</span>
                        </td>
                        <td>
                          <button className="action-btn" type="button" onClick={() => dhDownloadPayslip(s)}>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <polyline points="8 17 12 21 16 17" />
                              <line x1="12" y1="12" x2="12" y2="21" />
                              <path d="M20.88 18.09A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.29" />
                            </svg>{' '}
                            Download
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <div className="section-header-row" style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>Department Staff Payslips</h4>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Generated by You for Department Employees</span>
            </div>
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Period</th>
                    <th>Basic Salary</th>
                    <th>Net Salary</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody id="dhPayslipBody">
                  {staffPayslips.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '32px' }}>
                        No employee payslips generated yet. Click <strong>+ Issue Staff Payslip</strong> to generate one.
                      </td>
                    </tr>
                  ) : (
                    staffPayslips.map((s, idx) => (
                      <tr key={s.id || idx}>
                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{s.employee_name || '—'}</td>
                        <td>
                          {MONTHS[s.month - 1]} {s.year}
                        </td>
                        <td>₹{Number(s.basic_salary).toLocaleString()}</td>
                        <td style={{ fontWeight: 700, color: 'var(--accent)' }}>₹{Number(s.net_salary).toLocaleString()}</td>
                        <td>
                          <button className="action-btn" type="button" onClick={() => dhDownloadPayslip(s)}>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <polyline points="8 17 12 21 16 17" />
                              <line x1="12" y1="12" x2="12" y2="21" />
                              <path d="M20.88 18.09A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.29" />
                            </svg>{' '}
                            Download
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </DashboardLayout>
  );
}
