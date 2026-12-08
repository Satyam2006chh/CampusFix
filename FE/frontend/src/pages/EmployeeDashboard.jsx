import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import StatCard from '../components/StatCard.jsx';
import { DeadlineBadge, StatusBadge } from '../components/StatusBadge.jsx';
import Modal from '../components/Modal.jsx';
import { BASE_URL, apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useNotification } from '../context/NotificationContext.jsx';
import { MONTHS, formatDate, getCurrentPosition, getTimeCategory, isOnCampus } from '../utils/helpers.js';

const BG_CHECK_INTERVAL_MS = 30 * 60 * 1000;

const TAB_TITLES = {
  overview: 'Dashboard Overview',
  attendance: 'Attendance',
  leave: 'Leave Management',
  payslips: 'Payslips',
  'my-complaints': 'My Tasks'
};

export default function EmployeeDashboard() {
  const navigate = useNavigate();
  const { currentUser, token, clearSession } = useAuth();
  const { showAlert, showConfirm } = useNotification();

  const [activeTab, setActiveTab] = useState('overview');
  const [deptInfo, setDeptInfo] = useState({ name: currentUser?.department_name || '', categoryTag: '' });

  const [overviewStats, setOverviewStats] = useState({
    total: 0,
    assigned: 0,
    completed: 0,
    pending: 0,
    late: 0,
    present: 0
  });
  const [recentTasks, setRecentTasks] = useState([]);
  const [allTasks, setAllTasks] = useState([]);
  const [taskFilterStatus, setTaskFilterStatus] = useState('');

  // Attendance state
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [todayAttRecord, setTodayAttRecord] = useState(null);
  const [attStats, setAttStats] = useState({ present: 0, late: 0, avgHrs: '0' });
  const [clockLoading, setClockLoading] = useState(false);
  const [locationWarningDist, setLocationWarningDist] = useState(null);
  const violationsRef = useRef([]);
  const bgIntervalRef = useRef(null);
  const todayAttRef = useRef(null);

  // Leave state
  const [leaves, setLeaves] = useState([]);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveType, setLeaveType] = useState('');
  const [leaveFrom, setLeaveFrom] = useState('');
  const [leaveTo, setLeaveTo] = useState('');
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveErrors, setLeaveErrors] = useState({});

  // Payslips state
  const [payslips, setPayslips] = useState([]);
  const [previewSlip, setPreviewSlip] = useState(null);
  const payslipContentRef = useRef(null);

  useEffect(() => {
    todayAttRef.current = todayAttRecord;
  }, [todayAttRecord]);

  const stopBackgroundLocationCheck = useCallback(() => {
    if (bgIntervalRef.current) {
      clearInterval(bgIntervalRef.current);
      bgIntervalRef.current = null;
    }
  }, []);

  const startBackgroundLocationCheck = useCallback(() => {
    stopBackgroundLocationCheck();
    violationsRef.current = [];
    bgIntervalRef.current = setInterval(async () => {
      const rec = todayAttRef.current;
      if (!rec || rec.clock_out) {
        stopBackgroundLocationCheck();
        return;
      }
      let coords;
      try {
        coords = await getCurrentPosition();
      } catch {
        return;
      }
      const { onCampus, distance } = isOnCampus(coords.lat, coords.lng);
      if (!onCampus) {
        const timeStr = new Date().toTimeString().slice(0, 5);
        violationsRef.current.push({ time: timeStr, distance });
        setLocationWarningDist(distance);
      } else {
        setLocationWarningDist(null);
      }
    }, BG_CHECK_INTERVAL_MS);
  }, [stopBackgroundLocationCheck]);

  useEffect(() => {
    return () => stopBackgroundLocationCheck();
  }, [stopBackgroundLocationCheck]);

  const loadOverviewStats = useCallback(
    async (categoryTag = deptInfo.categoryTag) => {
      if (!currentUser) return;
      try {
        const [complaints, attRecords] = await Promise.all([
          apiFetch('/complaints'),
          apiFetch(`/attendance?employee_id=${currentUser.id}`)
        ]);
        const list = complaints || [];
        const deptComplaints = list.filter(
          (c) =>
            c.source !== 'upvoted' &&
            c.category &&
            categoryTag &&
            c.category.toLowerCase() === categoryTag.toLowerCase()
        );
        const myAssigned = list.filter((c) => String(c.assigned_to_id) === String(currentUser.id));
        const myCompleted = myAssigned.filter((c) => c.status === 'Closed' || c.status === 'Waiting Confirmation');
        const myPending = myAssigned.filter((c) => c.status === 'In Progress' || c.status === 'Pending');
        const myLate = myCompleted.filter((c) => {
          if (!c.deadline) return false;
          const closeDate = new Date(c.updatedAt || c.created_at);
          const dl = new Date(`${c.deadline}T23:59:59`);
          return closeDate > dl;
        });
        const daysPresent = (attRecords || []).filter((a) => a.status === 'Present' || a.status === 'Late').length;

        setOverviewStats({
          total: deptComplaints.length,
          assigned: myAssigned.length,
          completed: myCompleted.length,
          pending: myPending.length,
          late: myLate.length,
          present: daysPresent
        });
      } catch (err) {
        console.error('loadOverviewStats', err);
      }
    },
    [currentUser, deptInfo.categoryTag]
  );

  const loadTasks = useCallback(async () => {
    if (!currentUser) return;
    try {
      const complaints = await apiFetch('/complaints');
      const myTasks = (complaints || [])
        .filter((c) => String(c.assigned_to_id) === String(currentUser.id))
        .sort((a, b) => new Date(b.created_at || b.createdAt) - new Date(a.created_at || a.createdAt));
      setRecentTasks(myTasks.slice(0, 5));
      setAllTasks(myTasks);
    } catch (err) {
      console.error('loadTasks', err);
    }
  }, [currentUser]);

  const loadAttendance = useCallback(async () => {
    if (!currentUser) return null;
    try {
      const records = await apiFetch(`/attendance?employee_id=${currentUser.id}`);
      const sorted = [...(records || [])].sort((a, b) => new Date(b.date) - new Date(a.date));
      const today = new Date().toISOString().split('T')[0];
      const todayRec = sorted.find((r) => r.date === today) || null;
      setTodayAttRecord(todayRec);
      setAttendanceRecords(sorted);

      const present = sorted.filter(
        (r) => r.status === 'Present' || r.status === 'Late' || r.status === 'Late_1' || r.status === 'Late_2'
      ).length;
      const late = sorted.filter(
        (r) => r.status === 'Late' || r.status === 'Late_1' || r.status === 'Late_2' || r.is_late
      ).length;
      const withHrs = sorted.filter((r) => r.working_hours && r.working_hours > 0);
      const avgHrs = withHrs.length
        ? (withHrs.reduce((s, r) => s + r.working_hours, 0) / withHrs.length).toFixed(1)
        : '0';

      setAttStats({ present, late, avgHrs });
      setOverviewStats((prev) => ({ ...prev, present }));
      return todayRec;
    } catch (err) {
      console.error('loadAttendance', err);
      return null;
    }
  }, [currentUser]);

  const loadLeaves = useCallback(async () => {
    if (!currentUser) return;
    try {
      const data = await apiFetch(`/leaves?employee_id=${currentUser.id}`);
      const sorted = [...(data || [])].sort(
        (a, b) => new Date(b.createdAt || b.created_at) - new Date(a.createdAt || a.created_at)
      );
      setLeaves(sorted);
    } catch (err) {
      console.error('loadLeaves', err);
    }
  }, [currentUser]);

  const loadPayslips = useCallback(async () => {
    if (!currentUser) return;
    try {
      const slips = await apiFetch(`/payslips?employee_id=${currentUser.id}`);
      const sorted = [...(slips || [])].sort((a, b) => {
        if (b.year !== a.year) return b.year - a.year;
        return b.month - a.month;
      });
      setPayslips(sorted);
    } catch (err) {
      console.error('loadPayslips', err);
    }
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser || currentUser.role !== 'employee') {
      navigate('/login', { replace: true });
      return;
    }

    const init = async () => {
      let catTag = '';
      if (currentUser.department_id) {
        try {
          const dept = await apiFetch(`/departments/${currentUser.department_id}`);
          if (dept) {
            catTag = dept.category_tag || '';
            setDeptInfo({ name: dept.name, categoryTag: catTag });
          }
        } catch {
          // ignore
        }
      }
      const [, , todayRec] = await Promise.all([
        loadOverviewStats(catTag),
        loadTasks(),
        loadAttendance(),
        loadLeaves(),
        loadPayslips()
      ]);
      if (todayRec && todayRec.clock_in && !todayRec.clock_out) {
        startBackgroundLocationCheck();
      }
    };

    init();
  }, [currentUser, navigate, loadOverviewStats, loadTasks, loadAttendance, loadLeaves, loadPayslips, startBackgroundLocationCheck]);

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
    if (tabId === 'my-complaints') loadTasks();
    if (tabId === 'attendance') loadAttendance();
    if (tabId === 'leave') loadLeaves();
    if (tabId === 'payslips') loadPayslips();
  };

  const employeeMarkResolved = (complaintId) => {
    showConfirm(
      'Mark as Resolved',
      'Mark this complaint as resolved? The student will be asked to confirm the fix.',
      async () => {
        try {
          await apiFetch(`/complaints/${complaintId}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: 'Waiting Confirmation' })
          });
          showAlert('Done ✓', 'Complaint marked as resolved. The student will now confirm.');
          loadTasks();
          loadOverviewStats();
        } catch (err) {
          showAlert('Error', err.message || 'Failed to update complaint.');
        }
      }
    );
  };

  const calcEffectiveHours = (clockInStr, clockOutStr) => {
    const toMins = (t) => {
      const [h, m] = t.split(':').map(Number);
      return h * 60 + m;
    };
    const totalMins = toMins(clockOutStr) - toMins(clockInStr);
    const violations = violationsRef.current;

    if (violations.length === 0) {
      return { effectiveHours: totalMins / 60, earlyDeparture: false, violations: 0, onPercent: 100, violationTimes: '' };
    }

    const offMins = (violations.length * BG_CHECK_INTERVAL_MS) / 60000;
    const onMins = Math.max(0, totalMins - offMins);
    const onPercent = totalMins > 0 ? (onMins / totalMins) * 100 : 100;

    return {
      effectiveHours: parseFloat((onMins / 60).toFixed(2)),
      earlyDeparture: onPercent < 80,
      onPercent: Math.round(onPercent),
      violations: violations.length,
      violationTimes: violations.map((v) => v.time).join(', ')
    };
  };

  const handleClockAction = async () => {
    if (todayAttRecord && todayAttRecord.clock_out) return;
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const timeStr = now.toTimeString().slice(0, 5);

    setClockLoading(true);
    let coords;
    try {
      coords = await getCurrentPosition();
    } catch (geoErr) {
      setClockLoading(false);
      showAlert('Location Required', `${geoErr}\n\nAttendance cannot be marked without verifying your campus location.`);
      return;
    }

    const { onCampus, distance } = isOnCampus(coords.lat, coords.lng);

    if (!todayAttRecord) {
      if (!onCampus) {
        setClockLoading(false);
        showAlert(
          '📍 Not on Campus',
          `You are ${distance}m away from Chitkara University.\n\nClock-in is only allowed when physically on campus. Your location has been recorded.`
        );
        return;
      }

      const { status, label, isLate } = getTimeCategory(timeStr);
      try {
        const record = await apiFetch('/attendance', {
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
            department_id: String(currentUser.department_id || '')
          })
        });
        setTodayAttRecord(record);
        setClockLoading(false);
        startBackgroundLocationCheck();

        let msg = `You clocked in at ${timeStr}.`;
        if (status === 'Present') msg += '\n✅ On time.';
        if (status === 'Late_1') msg += '\n🟡 Slightly late (9:00–9:30). Minor deduction may apply.';
        if (status === 'Late_2') msg += '\n🔴 Late arrival (after 9:30). Marked as Late.';
        msg += "\n\nYour location will be checked periodically while you're clocked in.";

        showAlert(`Clocked In — ${label}`, msg);
        loadAttendance();
      } catch (err) {
        setClockLoading(false);
        showAlert('Error', err.message || 'Clock-in failed. Already clocked in today?');
      }
    } else if (!todayAttRecord.clock_out) {
      if (!onCampus) {
        setClockLoading(false);
        showAlert(
          '📍 Not on Campus',
          `You are ${distance}m away from campus.\n\nClock-out requires you to be on campus. If you left early, contact your department head.`
        );
        return;
      }

      stopBackgroundLocationCheck();
      setLocationWarningDist(null);

      const { effectiveHours, earlyDeparture, onPercent, violations, violationTimes } = calcEffectiveHours(
        todayAttRecord.clock_in,
        timeStr
      );
      const [inH, inM] = todayAttRecord.clock_in.split(':').map(Number);
      const [outH, outM] = timeStr.split(':').map(Number);
      const rawHours = Math.max(0, (outH * 60 + outM - (inH * 60 + inM)) / 60);
      const finalStatus = earlyDeparture ? 'Early Departure' : todayAttRecord.status || 'Present';

      try {
        const updated = await apiFetch(`/attendance/${todayAttRecord.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            clock_out: timeStr,
            clock_out_lat: coords.lat,
            clock_out_lng: coords.lng,
            working_hours: parseFloat(effectiveHours.toFixed(2)),
            status: finalStatus,
            off_campus_count: violations,
            off_campus_times: violationTimes || ''
          })
        });
        setTodayAttRecord((prev) => ({ ...prev, ...updated }));
        setClockLoading(false);

        let msg = `Clocked out at ${timeStr}.\n`;
        if (earlyDeparture) {
          msg += `\n⚠️ Early Departure detected.\nYou were found off-campus ${violations} time(s) during your shift.\nOn-campus time: ${onPercent}% (below 80% threshold).\nEffective hours recorded: ${effectiveHours.toFixed(1)} hrs (of ${rawHours.toFixed(1)} total).\n\nYour department head has been notified.`;
        } else {
          msg += `Total hours worked: ${rawHours.toFixed(1)} hrs. `;
          if (violations > 0) {
            msg += `\n(${violations} off-campus check(s) detected but within acceptable range — ${onPercent}% on campus.)`;
          }
          msg += '\n\nSee you tomorrow!';
        }

        showAlert(earlyDeparture ? '⚠️ Early Departure Recorded' : 'Clocked Out ✓', msg);
        loadAttendance();
      } catch (err) {
        setClockLoading(false);
        showAlert('Error', err.message || 'Clock-out failed. Try again.');
      }
    }
  };

  const openLeaveModal = () => {
    setLeaveType('');
    setLeaveFrom('');
    setLeaveTo('');
    setLeaveReason('');
    setLeaveErrors({});
    setLeaveModalOpen(true);
  };

  const submitLeave = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!leaveType) errs.leaveType = 'Please select a leave type.';
    if (!leaveFrom) errs.leaveFrom = 'From date is required.';
    if (!leaveTo) errs.leaveTo = 'To date is required.';
    if (!leaveReason.trim()) errs.leaveReason = 'Reason is required.';
    if (leaveFrom && leaveTo && leaveTo < leaveFrom) errs.leaveTo = 'End date must be after start date.';
    setLeaveErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const payload = {
      employee_id: currentUser.id,
      employee_name: currentUser.name,
      department_id: String(currentUser.department_id || ''),
      leave_type: leaveType,
      from_date: leaveFrom,
      to_date: leaveTo,
      reason: leaveReason.trim()
    };

    try {
      await apiFetch('/leaves', { method: 'POST', body: JSON.stringify(payload) });
      setLeaveModalOpen(false);
      loadLeaves();
      setActiveTab('leave');
      showAlert('Leave Submitted', 'Your leave request has been sent to your department head for approval.');
    } catch (err) {
      showAlert('Error', err.message || 'Failed to submit leave. Try again.');
    }
  };

  const printPayslip = () => {
    if (!payslipContentRef.current) return;
    const content = payslipContentRef.current.innerHTML;
    const win = window.open('', '_blank');
    win.document.write(`
      <html><head><title>Payslip</title>
      <style>
        body { font-family: 'DM Sans', Arial, sans-serif; padding: 32px; color: #0f0d1a; }
        table { width:100%; border-collapse:collapse; }
        td { padding:8px 12px; border-bottom:1px solid #e2e8f0; }
        hr { border-color:#e2e8f0; }
      </style>
      </head><body>${content}</body></html>`);
    win.document.close();
    win.print();
  };

  if (!currentUser || currentUser.role !== 'employee') return null;

  const todayStr = new Date().toISOString().split('T')[0];
  const filteredTasks = taskFilterStatus ? allTasks.filter((t) => t.status === taskFilterStatus) : allTasks;

  const approvedLeaves = leaves.filter((l) => l.status === 'Approved');
  const sickCount = approvedLeaves.filter((l) => l.leave_type === 'Sick Leave').length;
  const casualCount = approvedLeaves.filter((l) => l.leave_type === 'Casual Leave').length;
  const annualCount = approvedLeaves.filter((l) => l.leave_type === 'Annual Leave').length;

  let clockBtnLabel = 'Clock In';
  let clockBtnBg = 'var(--accent)';
  let clockBtnDisabled = clockLoading;
  let clockBtnOpacity = clockLoading ? '0.7' : '1';
  let clockBtnCursor = 'pointer';
  if (clockLoading) {
    clockBtnLabel = 'Getting location…';
  } else if (todayAttRecord && !todayAttRecord.clock_out) {
    clockBtnLabel = 'Clock Out';
    clockBtnBg = 'var(--danger)';
  } else if (todayAttRecord && todayAttRecord.clock_out) {
    clockBtnLabel = 'Done for today ✓';
    clockBtnDisabled = true;
    clockBtnOpacity = '0.55';
    clockBtnCursor = 'default';
    clockBtnBg = 'var(--text-muted)';
  }

  const navItems = [
    {
      id: 'overview',
      label: 'Dashboard',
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
      id: 'attendance',
      label: 'Attendance',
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
      id: 'leave',
      label: 'Leave',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      )
    },
    {
      id: 'payslips',
      label: 'Payslips',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="12" y1="1" x2="12" y2="23" />
          <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
        </svg>
      )
    },
    {
      id: 'my-complaints',
      label: 'My Tasks',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
        </svg>
      )
    }
  ];

  const renderTaskRows = (tasks, showActions) => {
    if (tasks.length === 0) {
      return (
        <tr>
          <td colSpan={showActions ? 6 : 5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '28px' }}>
            {showActions ? 'No tasks found.' : 'No tasks assigned yet.'}
          </td>
        </tr>
      );
    }

    return tasks.map((c) => {
      const locText = c.location_desc || `Loc #${c.location_id}`;
      let actionCell = null;
      if (showActions) {
        if (c.status === 'In Progress' || c.status === 'Overdue') {
          actionCell = (
            <button
              className="action-btn"
              style={{ color: 'var(--success)', borderColor: 'rgba(16,185,129,0.3)' }}
              type="button"
              onClick={() => employeeMarkResolved(c.id)}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M20 6L9 17l-5-5" />
              </svg>{' '}
              Mark Resolved
            </button>
          );
        } else if (c.status === 'Waiting Confirmation') {
          actionCell = <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Awaiting student</span>;
        } else if (c.status === 'Closed') {
          actionCell = <span style={{ fontSize: '0.78rem', color: 'var(--success)' }}>✓ Closed</span>;
        } else if (c.status === 'Reopened') {
          actionCell = <span style={{ fontSize: '0.78rem', color: 'var(--danger)' }}>Reopened — work again</span>;
        } else {
          actionCell = <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>—</span>;
        }
      }

      return (
        <tr key={c.id}>
          <td style={{ fontWeight: 600, color: 'var(--accent)', fontSize: '0.8rem' }}>#CF-{c.id}</td>
          <td>
            <strong>{c.title}</strong>
            <small>{locText}</small>
          </td>
          <td>
            <span className={`urgency-${(c.urgency || '').toLowerCase()}`}>{c.urgency || 'Medium'}</span>
          </td>
          <td>
            <StatusBadge status={c.status} />
          </td>
          <td>
            {formatDate(c.deadline) || '—'}
            <DeadlineBadge deadline={c.deadline} status={c.status} compact />
          </td>
          {showActions && <td>{actionCell}</td>}
        </tr>
      );
    });
  };

  return (
    <DashboardLayout
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={handleTabChange}
      pageTitle={TAB_TITLES[activeTab] || 'Dashboard'}
      userRoleLabel={currentUser.designation || 'Staff'}
      onLogout={handleLogout}
      sidebarUserBlock={
        <div className="sidebar-user-block">
          <div className="user-greeting">Employee</div>
          <div className="user-name-big" id="sidebarEmpName">
            {currentUser.name || '—'}
          </div>
        </div>
      }
      afterMain={
        <>
          {locationWarningDist !== null && (
            <div
              id="locationWarningBanner"
              style={{
                position: 'fixed',
                bottom: '80px',
                right: '24px',
                zIndex: 9999,
                background: 'var(--danger-bg)',
                border: '1px solid var(--danger)',
                color: 'var(--danger)',
                padding: '12px 18px',
                borderRadius: 'var(--radius)',
                fontSize: '0.84rem',
                fontWeight: 600,
                maxWidth: '320px',
                boxShadow: 'var(--shadow-lg)',
                animation: 'fadeUp 0.3s ease'
              }}
            >
              ⚠️ Location check failed — you appear to be <strong>{locationWarningDist}m away</strong> from campus.
              <br />
              <small style={{ fontWeight: 400, opacity: 0.85 }}>
                This absence has been recorded. Your attendance may be adjusted.
              </small>
            </div>
          )}

          {/* Apply Leave Modal */}
          <Modal
            open={leaveModalOpen}
            onClose={() => setLeaveModalOpen(false)}
            title="Apply for Leave"
            subtitle="Submit your leave request for approval"
          >
            <form id="leaveForm" onSubmit={submitLeave}>
              <div className="form-group" style={{ marginBottom: '16px' }}>
                <label htmlFor="leaveType">
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    style={{ verticalAlign: 'middle', marginRight: '4px' }}
                  >
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                  </svg>
                  Leave Type
                </label>
                <select
                  id="leaveType"
                  className={leaveErrors.leaveType ? 'cf-input-error' : undefined}
                  required
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value)}
                >
                  <option value="" disabled>
                    Select leave type
                  </option>
                  <option value="Sick Leave">Sick Leave</option>
                  <option value="Casual Leave">Casual Leave</option>
                  <option value="Annual Leave">Annual Leave</option>
                  <option value="Emergency Leave">Emergency Leave</option>
                </select>
                {leaveErrors.leaveType && (
                  <span className="cf-field-error" style={{ display: 'block' }}>
                    {leaveErrors.leaveType}
                  </span>
                )}
              </div>
              <div style={{ marginBottom: '6px', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  style={{ verticalAlign: 'middle', marginRight: '4px' }}
                >
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
                Duration
              </div>
              <div className="form-row" style={{ marginBottom: '16px' }}>
                <div className="form-group">
                  <label htmlFor="leaveFrom">From</label>
                  <input
                    type="date"
                    id="leaveFrom"
                    min={todayStr}
                    className={leaveErrors.leaveFrom ? 'cf-input-error' : undefined}
                    required
                    value={leaveFrom}
                    onChange={(e) => setLeaveFrom(e.target.value)}
                  />
                  {leaveErrors.leaveFrom && (
                    <span className="cf-field-error" style={{ display: 'block' }}>
                      {leaveErrors.leaveFrom}
                    </span>
                  )}
                </div>
                <div className="form-group">
                  <label htmlFor="leaveTo">To</label>
                  <input
                    type="date"
                    id="leaveTo"
                    min={todayStr}
                    className={leaveErrors.leaveTo ? 'cf-input-error' : undefined}
                    required
                    value={leaveTo}
                    onChange={(e) => setLeaveTo(e.target.value)}
                  />
                  {leaveErrors.leaveTo && (
                    <span className="cf-field-error" style={{ display: 'block' }}>
                      {leaveErrors.leaveTo}
                    </span>
                  )}
                </div>
              </div>
              <div className="form-group" style={{ marginBottom: '20px' }}>
                <label htmlFor="leaveReason">Reason</label>
                <textarea
                  id="leaveReason"
                  rows={4}
                  className={leaveErrors.leaveReason ? 'cf-input-error' : undefined}
                  placeholder="Briefly describe why you need this leave..."
                  required
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                />
                {leaveErrors.leaveReason && (
                  <span className="cf-field-error" style={{ display: 'block' }}>
                    {leaveErrors.leaveReason}
                  </span>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-ghost" onClick={() => setLeaveModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="22" y1="2" x2="11" y2="13" />
                    <polygon points="22 2 15 22 11 13 2 9 22 2" />
                  </svg>{' '}
                  Submit
                </button>
              </div>
            </form>
          </Modal>

          {/* Payslip Preview Modal */}
          <Modal
            open={Boolean(previewSlip)}
            onClose={() => setPreviewSlip(null)}
            title="Payslip"
            maxWidth="500px"
            footer={
              <>
                <button className="btn-ghost" type="button" onClick={() => setPreviewSlip(null)}>
                  Close
                </button>
                <button className="btn-primary" type="button" onClick={printPayslip}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="8 17 12 21 16 17" />
                    <line x1="12" y1="12" x2="12" y2="21" />
                    <path d="M20.88 18.09A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.29" />
                  </svg>{' '}
                  Download PDF
                </button>
              </>
            }
          >
            {previewSlip && (
              <div id="payslipPreviewContent" ref={payslipContentRef} style={{ padding: '4px 0' }}>
                <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '24px', fontSize: '0.86rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
                    <div>
                      <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)' }}>CampusFix</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Campus Infrastructure System</div>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>PAYSLIP</div>
                      <div>
                        {MONTHS[previewSlip.month - 1]} {previewSlip.year}
                      </div>
                    </div>
                  </div>
                  <hr style={{ borderColor: 'var(--border)', marginBottom: '16px' }} />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '16px' }}>
                    <div>
                      <span style={{ color: 'var(--text-muted)' }}>Employee:</span>{' '}
                      <strong>{previewSlip.employee_name || currentUser.name}</strong>
                    </div>
                    <div>
                      <span style={{ color: 'var(--text-muted)' }}>Period:</span>{' '}
                      <strong>
                        {MONTHS[previewSlip.month - 1]} {previewSlip.year}
                      </strong>
                    </div>
                  </div>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                    <tbody>
                      <tr style={{ background: 'var(--bg-surface-2)' }}>
                        <td style={{ padding: '8px 12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Component</td>
                        <td style={{ padding: '8px 12px', fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'right' }}>
                          Amount
                        </td>
                      </tr>
                      <tr>
                        <td style={{ padding: '8px 12px', borderBottom: '1px solid var(--border)' }}>Basic Salary</td>
                        <td style={{ padding: '8px 12px', borderBottom: '1px solid var(--border)', textAlign: 'right' }}>
                          ₹{Number(previewSlip.basic_salary).toLocaleString()}
                        </td>
                      </tr>
                      <tr>
                        <td style={{ padding: '8px 12px', borderBottom: '1px solid var(--border)', color: 'var(--success)' }}>
                          Allowances
                        </td>
                        <td
                          style={{
                            padding: '8px 12px',
                            borderBottom: '1px solid var(--border)',
                            textAlign: 'right',
                            color: 'var(--success)'
                          }}
                        >
                          + ₹{Number(previewSlip.allowances || 0).toLocaleString()}
                        </td>
                      </tr>
                      <tr>
                        <td style={{ padding: '8px 12px', borderBottom: '1px solid var(--border)', color: 'var(--danger)' }}>
                          Deductions
                        </td>
                        <td
                          style={{
                            padding: '8px 12px',
                            borderBottom: '1px solid var(--border)',
                            textAlign: 'right',
                            color: 'var(--danger)'
                          }}
                        >
                          - ₹{Number(previewSlip.deductions || 0).toLocaleString()}
                        </td>
                      </tr>
                      <tr style={{ background: 'var(--accent-light)' }}>
                        <td style={{ padding: '10px 12px', fontWeight: 800, color: 'var(--accent)' }}>Net Salary</td>
                        <td style={{ padding: '10px 12px', fontWeight: 800, color: 'var(--accent)', textAlign: 'right' }}>
                          ₹{Number(previewSlip.net_salary).toLocaleString()}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  <div style={{ marginTop: '16px', fontSize: '0.73rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                    This is a computer-generated payslip — no signature required.
                  </div>
                </div>
              </div>
            )}
          </Modal>
        </>
      }
    >
      {/* TAB: OVERVIEW */}
      {activeTab === 'overview' && (
        <section id="tab-overview" className="tab-pane active">
          <div style={{ marginBottom: '24px' }}>
            <h3 style={{ fontSize: '1.35rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
              Welcome, <span id="welcomeName">{currentUser.name || '—'}</span>!
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '4px' }} id="welcomeDesig">
              {`${currentUser.designation || 'Staff'} · ${deptInfo.name || 'Loading department...'}`}
            </p>
          </div>

          <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(165px,1fr))', marginBottom: '28px' }}>
            <StatCard
              title="Dept Complaints"
              value={overviewStats.total}
              valueId="dStatTotal"
              iconColor="indigo"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
              }
            />
            <StatCard
              title="Assigned to Me"
              value={overviewStats.assigned}
              valueId="dStatAssigned"
              iconColor="blue"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              }
            />
            <StatCard
              title="Completed by Me"
              value={overviewStats.completed}
              valueId="dStatCompleted"
              iconColor="green"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              }
            />
            <StatCard
              title="Pending for Me"
              value={overviewStats.pending}
              valueId="dStatPending"
              iconColor="yellow"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              }
            />
            <StatCard
              title="Late Completed"
              value={overviewStats.late}
              valueId="dStatLate"
              valueStyle={{ color: 'var(--danger)' }}
              iconColor="red"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              }
            />
            <StatCard
              title="Days Present"
              value={overviewStats.present}
              valueId="dStatPresent"
              iconColor="purple"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              }
            />
          </div>

          <div className="recent-section">
            <div className="section-header-row">
              <h3>My Recent Tasks</h3>
              <a
                href="#"
                className="view-all"
                onClick={(e) => {
                  e.preventDefault();
                  handleTabChange('my-complaints');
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
                    <th>Deadline</th>
                  </tr>
                </thead>
                <tbody id="recentTasksBody">{renderTaskRows(recentTasks, false)}</tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* TAB: ATTENDANCE */}
      {activeTab === 'attendance' && (
        <section id="tab-attendance" className="tab-pane active">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>Attendance</h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Track your work hours and daily check-ins.</p>
            </div>
            <button
              className="btn-primary"
              id="clockBtn"
              type="button"
              disabled={clockBtnDisabled}
              onClick={handleClockAction}
              style={{
                minWidth: '148px',
                background: clockBtnBg,
                opacity: clockBtnOpacity,
                cursor: clockBtnCursor
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <span id="clockBtnLabel">{clockBtnLabel}</span>
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '10px 14px',
              borderRadius: 'var(--radius)',
              border: '1px solid rgba(192,132,252,0.2)',
              background: 'rgba(192,132,252,0.06)',
              marginBottom: '20px',
              fontSize: '0.82rem',
              color: 'var(--text-secondary)'
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" style={{ flexShrink: 0 }}>
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <span>
              Clock-in and Clock-out require you to be physically present at{' '}
              <strong style={{ color: 'var(--text-primary)', margin: '0 4px' }}>Chitkara University, Rajpura</strong>. Your GPS location is verified automatically.
            </span>
          </div>

          <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)', marginBottom: '28px' }}>
            <StatCard
              title="Days Present"
              value={attStats.present}
              valueId="attPresent"
              iconColor="purple"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              }
            />
            <StatCard
              title="Late Arrivals"
              value={attStats.late}
              valueId="attLate"
              iconColor="yellow"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              }
            />
            <StatCard
              title="Avg. Working Hrs"
              value={
                <>
                  {attStats.avgHrs} <span style={{ fontSize: '1rem', fontWeight: 600 }}>Hrs</span>
                </>
              }
              valueId="attAvgHrs"
              iconColor="blue"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              }
            />
          </div>

          {todayAttRecord && todayAttRecord.clock_in && (
            <div
              id="clockStatusBanner"
              style={{
                display: 'flex',
                padding: '12px 18px',
                borderRadius: 'var(--radius)',
                marginBottom: '20px',
                fontSize: '0.88rem',
                fontWeight: 600,
                border: `1px solid ${todayAttRecord.clock_out ? 'var(--success)' : todayAttRecord.is_late ? 'var(--warning)' : 'var(--success)'}`,
                background: todayAttRecord.clock_out ? 'var(--success-bg)' : todayAttRecord.is_late ? 'var(--warning-bg)' : 'var(--success-bg)',
                color: todayAttRecord.clock_out ? 'var(--success)' : todayAttRecord.is_late ? 'var(--warning)' : 'var(--success)'
              }}
            >
              {todayAttRecord.clock_out
                ? `✓ Clocked in at ${todayAttRecord.clock_in}  |  Clocked out at ${todayAttRecord.clock_out}  |  ${
                    todayAttRecord.working_hours ? `${todayAttRecord.working_hours.toFixed(1)} hrs worked` : ''
                  }`
                : `🟢 Clocked in at ${todayAttRecord.clock_in}${
                    todayAttRecord.status === 'Late_1'
                      ? ' (Slightly Late)'
                      : todayAttRecord.status === 'Late_2'
                      ? ' (Late)'
                      : ''
                  }  —  Work in progress. Click Clock Out when done.`}
            </div>
          )}

          <div className="section-header-row" style={{ marginBottom: '12px' }}>
            <h3>Recent Activity</h3>
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Check In</th>
                  <th>Check Out</th>
                  <th>Working Hours</th>
                  <th>Day Type</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody id="attendanceBody">
                {attendanceRecords.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '32px' }}>
                      No records found.
                    </td>
                  </tr>
                ) : (
                  attendanceRecords.map((r, idx) => {
                    const statusColor =
                      r.status === 'Present'
                        ? 'status-closed'
                        : r.status === 'Late_1' || r.status === 'Late'
                        ? 'status-pending'
                        : 'status-reopened';
                    const displayStatus =
                      r.status === 'Late_1' ? 'Slightly Late' : r.status === 'Late_2' ? 'Late' : r.status || 'Present';
                    return (
                      <tr key={r.id || idx}>
                        <td>{r.date}</td>
                        <td>{r.clock_in || '—'}</td>
                        <td>{r.clock_out || '—'}</td>
                        <td>{r.working_hours ? `${r.working_hours.toFixed(1)} hrs` : '—'}</td>
                        <td>{r.day_type || 'Regular'}</td>
                        <td>
                          <StatusBadge status={displayStatus} classNameOverride={statusColor} />
                          {r.status === 'Early Departure' && r.off_campus_count ? (
                            <small style={{ color: 'var(--danger)', display: 'block', marginTop: '3px' }}>
                              Off-campus {r.off_campus_count}x at: {r.off_campus_times}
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

      {/* TAB: LEAVE */}
      {activeTab === 'leave' && (
        <section id="tab-leave" className="tab-pane active">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>Leave Management</h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Your leave history and requests.</p>
            </div>
            <button className="btn-primary" type="button" onClick={openLeaveModal}>
              + Apply for Leave
            </button>
          </div>

          <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)', marginBottom: '28px' }}>
            <StatCard
              title="Sick Leave"
              value={
                <>
                  {sickCount} <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-muted)' }}>taken</span>
                </>
              }
              valueId="leaveSick"
              iconColor="red"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                </svg>
              }
            />
            <StatCard
              title="Casual Leave"
              value={
                <>
                  {casualCount} <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-muted)' }}>taken</span>
                </>
              }
              valueId="leaveCasual"
              iconColor="blue"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              }
            />
            <StatCard
              title="Annual Leave"
              value={
                <>
                  {annualCount} <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-muted)' }}>taken</span>
                </>
              }
              valueId="leaveAnnual"
              iconColor="green"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              }
            />
          </div>

          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Dates</th>
                  <th>Reason</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody id="leaveBody">
                {leaves.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '32px' }}>
                      No leave applications found.
                    </td>
                  </tr>
                ) : (
                  leaves.map((l, idx) => {
                    const statusClass =
                      l.status === 'Approved' ? 'status-closed' : l.status === 'Rejected' ? 'status-reopened' : 'status-pending';
                    return (
                      <tr key={l.id || idx}>
                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{l.leave_type}</td>
                        <td>
                          {l.from_date} → {l.to_date}
                        </td>
                        <td style={{ maxWidth: '220px', color: 'var(--text-secondary)' }}>{l.reason}</td>
                        <td>
                          <StatusBadge status={l.status} classNameOverride={statusClass} />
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

      {/* TAB: PAYSLIPS */}
      {activeTab === 'payslips' && (
        <section id="tab-payslips" className="tab-pane active">
          <div style={{ marginBottom: '24px' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>Payslips</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Your payslip history — download anytime.</p>
          </div>

          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Period</th>
                  <th>Basic Salary</th>
                  <th>Allowances</th>
                  <th>Deductions</th>
                  <th>Net Salary</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody id="payslipBody">
                {payslips.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '32px' }}>
                      No payslips generated yet.
                    </td>
                  </tr>
                ) : (
                  payslips.map((s, idx) => (
                    <tr key={s.id || idx}>
                      <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {MONTHS[s.month - 1]} {s.year}
                      </td>
                      <td>₹{Number(s.basic_salary).toLocaleString()}</td>
                      <td style={{ color: 'var(--success)' }}>+₹{Number(s.allowances || 0).toLocaleString()}</td>
                      <td style={{ color: 'var(--danger)' }}>-₹{Number(s.deductions || 0).toLocaleString()}</td>
                      <td style={{ fontWeight: 700, color: 'var(--accent)' }}>₹{Number(s.net_salary).toLocaleString()}</td>
                      <td>
                        <button className="action-btn" type="button" onClick={() => setPreviewSlip(s)}>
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
        </section>
      )}

      {/* TAB: MY TASKS */}
      {activeTab === 'my-complaints' && (
        <section id="tab-my-complaints" className="tab-pane active">
          <div style={{ marginBottom: '20px' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>My Assigned Tasks</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>All complaints assigned to you.</p>
          </div>
          <div className="filter-row" style={{ marginBottom: '16px' }}>
            <select id="taskFilterStatus" value={taskFilterStatus} onChange={(e) => setTaskFilterStatus(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="In Progress">In Progress</option>
              <option value="Overdue">Overdue</option>
              <option value="Waiting Confirmation">Waiting Confirmation</option>
              <option value="Closed">Closed</option>
            </select>
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Title &amp; Location</th>
                  <th>Urgency</th>
                  <th>Status</th>
                  <th>Deadline</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody id="allTasksBody">{renderTaskRows(filteredTasks, true)}</tbody>
            </table>
          </div>
        </section>
      )}
    </DashboardLayout>
  );
}
