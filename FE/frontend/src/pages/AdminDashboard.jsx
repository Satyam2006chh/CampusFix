import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import StatCard from '../components/StatCard.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import Modal from '../components/Modal.jsx';
import PasswordMeter from '../components/PasswordMeter.jsx';
import AiCopilotDrawer from '../components/AiCopilotDrawer.jsx';
import { apiFetch, logoutRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useNotification } from '../context/NotificationContext.jsx';
import {
  MONTHS,
  checkPasswordStrength,
  formatDate,
  isValidEmail,
  isValidPhone
} from '../utils/helpers.js';

const TAB_TITLES = {
  overview: 'Campus Overview',
  complaints: 'All Complaints',
  departments: 'Departments',
  locations: 'Locations',
  users: 'Users',
  'head-attendance': 'Department Head Attendance Analytics',
  'head-leaves': 'Department Head Leave Management',
  'head-payslips': 'Department Head Payslips'
};

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { currentUser, token, clearSession } = useAuth();
  const { showAlert, showConfirm, showToast } = useNotification();

  const [activeTab, setActiveTab] = useState('overview');
  const activeTabRef = useRef('overview');
  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  const [copilotOpen, setCopilotOpen] = useState(false);

  // Overview + Complaints + Depts + Locations + Users
  const [overviewFiltDept, setOverviewFiltDept] = useState('');
  const overviewFiltDeptRef = useRef('');
  const [overviewStats, setOverviewStats] = useState({ total: 0, pending: 0, inProgress: 0, resolved: 0 });
  const [deptStatsRows, setDeptStatsRows] = useState([]);
  const [blockStatsRows, setBlockStatsRows] = useState([]);

  const [allComplaints, setAllComplaints] = useState([]);
  const [filtDept, setFiltDept] = useState('');
  const [filtStatus, setFiltStatus] = useState('');
  const [triageMap, setTriageMap] = useState({});
  const [radarInfo, setRadarInfo] = useState({ visible: false, hazardCount: 0, escalationCount: 0 });
  const [filterOnlyHazardsMode, setFilterOnlyHazardsMode] = useState(false);

  const [allDepts, setAllDepts] = useState([]);
  const [deptHeads, setDeptHeads] = useState([]);
  const [deptRawComplaints, setDeptRawComplaints] = useState([]);

  const [locations, setLocations] = useState([]);
  const [infraRisks, setInfraRisks] = useState([]);
  const [infraStatus, setInfraStatus] = useState('loading'); // 'loading' | 'ready' | 'error'

  const [users, setUsers] = useState([]);
  const [userFiltRole, setUserFiltRole] = useState('');
  const userFiltRoleRef = useRef('');

  // Head Attendance
  const [headAttRecords, setHeadAttRecords] = useState([]);
  const [headAttError, setHeadAttError] = useState(false);
  const [adminHeadDeptFilter, setAdminHeadDeptFilter] = useState('');
  const [adminHeadDateFilter, setAdminHeadDateFilter] = useState(() => new Date().toISOString().split('T')[0]);
  const [adminHeadStatusFilter, setAdminHeadStatusFilter] = useState('');
  const [adminHeadSearchInput, setAdminHeadSearchInput] = useState('');
  const [attAnomalies, setAttAnomalies] = useState({ status: 'loading', items: [], count: 0 });
  const [attAuditBtnState, setAttAuditBtnState] = useState('idle'); // 'idle' | 'auditing' | 'audited'
  const headAttTableBodyRef = useRef(null);

  // Head Leaves
  const [allHeadLeaves, setAllHeadLeaves] = useState([]);
  const [headLeavesError, setHeadLeavesError] = useState(false);
  const [pendingLeavesBadge, setPendingLeavesBadge] = useState(0);
  const lastPendingLeavesRef = useRef(null);
  const [adminLeaveDeptFilter, setAdminLeaveDeptFilter] = useState('');
  const [adminLeaveStatusFilter, setAdminLeaveStatusFilter] = useState('');
  const [adminLeaveSearchInput, setAdminLeaveSearchInput] = useState('');

  // Head Payslips
  const [allHeadPayslips, setAllHeadPayslips] = useState([]);
  const [headPayslipsError, setHeadPayslipsError] = useState(false);
  const [adminHeadPsDeptFilter, setAdminHeadPsDeptFilter] = useState('');
  const [adminHeadPsMonthFilter, setAdminHeadPsMonthFilter] = useState('');
  const [adminHeadPsYearFilter, setAdminHeadPsYearFilter] = useState('2026');
  const [adminHeadPsSearchInput, setAdminHeadPsSearchInput] = useState('');
  const [payrollAudit, setPayrollAudit] = useState({
    status: 'loading',
    anomalies: [],
    count: 0,
    totalVouchersAudited: 0,
    projectedQuarterExpenditure: 0
  });
  const [payrollBtnState, setPayrollBtnState] = useState('idle');

  // AI Daily Brief
  const [briefState, setBriefState] = useState('initial'); // 'initial' | 'loading' | 'content'
  const [briefData, setBriefData] = useState(null);
  const [briefTimestamp, setBriefTimestamp] = useState('');

  // Modals
  const [addDeptOpen, setAddDeptOpen] = useState(false);
  const [deptForm, setDeptForm] = useState({ name: '', tag: '', desc: '' });
  const [deptFormErrors, setDeptFormErrors] = useState({});

  const [addHeadOpen, setAddHeadOpen] = useState(false);
  const [headForm, setHeadForm] = useState({ deptId: '', name: '', email: '', pass: '', phone: '' });
  const [headFormErrors, setHeadFormErrors] = useState({});

  const [editHeadOpen, setEditHeadOpen] = useState(false);
  const [editHeadForm, setEditHeadForm] = useState({ id: '', name: '', email: '', phone: '', pass: '' });
  const [editHeadErrors, setEditHeadErrors] = useState({});

  const [addLocOpen, setAddLocOpen] = useState(false);
  const [locForm, setLocForm] = useState({ campus: '', block: '', floor: '', room: '' });
  const [locErrors, setLocErrors] = useState({});

  const [headPsModalOpen, setHeadPsModalOpen] = useState(false);
  const [headPsForm, setHeadPsForm] = useState({
    headId: '',
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    basic: '',
    allow: '0',
    deduct: '0'
  });

  // Data loaders
  const loadStats = useCallback(async (deptFilterVal = overviewFiltDeptRef.current) => {
      try {
        let complaints = await apiFetch('/complaints');
        complaints = (complaints || []).filter((c) => c.source !== 'upvoted');

        if (deptFilterVal) {
          const depts = await apiFetch('/departments');
          const dept = (depts || []).find((d) => String(d.id) === String(deptFilterVal));
          if (dept) {
            complaints = complaints.filter(
              (c) => c.category && c.category.toLowerCase() === dept.category_tag.toLowerCase()
            );
          }
        }

        let pending = 0;
        let inProgress = 0;
        let resolved = 0;
        const byDept = {};
        const byBlock = {};

        complaints.forEach((c) => {
          if (c.status === 'Pending') pending += 1;
          else if (c.status === 'In Progress') inProgress += 1;
          else if (c.status === 'Resolved' || c.status === 'Waiting Confirmation' || c.status === 'Closed') {
            resolved += 1;
          }

          const deptName = c.category || 'Unassigned';
          byDept[deptName] = (byDept[deptName] || 0) + 1;

          let block = 'Unknown';
          if (c.location_desc) block = c.location_desc.split(',')[0].trim();
          byBlock[block] = (byBlock[block] || 0) + 1;
        });

        setOverviewStats({ total: complaints.length, pending, inProgress, resolved });
        setDeptStatsRows(Object.entries(byDept).sort((a, b) => b[1] - a[1]));
        setBlockStatsRows(Object.entries(byBlock).sort((a, b) => b[1] - a[1]));
      } catch (err) {
        console.error(err);
      }
    },
    []
  );

  const loadAllComplaints = useCallback(async () => {
    try {
      const complaints = await apiFetch('/complaints');
      const filtered = (complaints || []).filter((c) => c.source !== 'upvoted');
      filtered.sort((a, b) => new Date(b.created_at || b.createdAt || 0) - new Date(a.created_at || a.createdAt || 0));
      setAllComplaints(filtered);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadDepartments = useCallback(async () => {
    try {
      const [depts, heads, complaints] = await Promise.all([
        apiFetch('/departments'),
        apiFetch('/users?role=dept_head'),
        apiFetch('/complaints')
      ]);
      setAllDepts(depts || []);
      setDeptHeads(heads || []);
      setDeptRawComplaints(complaints || []);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadLocations = useCallback(async () => {
    try {
      const locs = await apiFetch('/locations');
      setLocations(locs || []);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadUsers = useCallback(async (roleVal = userFiltRoleRef.current) => {
      try {
        const url = roleVal ? `/users?role=${roleVal}` : '/users';
        const [userData, depts] = await Promise.all([apiFetch(url), apiFetch('/departments')]);
        setUsers(userData || []);
        if (depts) setAllDepts(depts);
      } catch (err) {
        console.error(err);
      }
    }, []);

  const loadHeadAttendanceAnalytics = useCallback(async () => {
    try {
      setHeadAttError(false);
      const [heads, depts, attendances] = await Promise.all([
        apiFetch('/users?role=dept_head'),
        apiFetch('/departments'),
        apiFetch('/attendance?role=dept_head')
      ]);
      setDeptHeads(heads || []);
      setAllDepts(depts || []);
      setHeadAttRecords(attendances || []);
    } catch (err) {
      console.error('loadHeadAttendanceAnalytics error:', err);
      setHeadAttError(true);
    }
  }, []);

  const loadHeadLeavesAdmin = useCallback(async () => {
    try {
      setHeadLeavesError(false);
      const [heads, depts, leaves] = await Promise.all([
        apiFetch('/users?role=dept_head'),
        apiFetch('/departments'),
        apiFetch('/leaves?role=dept_head')
      ]);
      const list = leaves || [];
      setDeptHeads(heads || []);
      setAllDepts(depts || []);
      setAllHeadLeaves(list);

      const pendingCount = list.filter((l) => l.status === 'Pending').length;
      setPendingLeavesBadge(pendingCount);
      lastPendingLeavesRef.current = pendingCount;
    } catch (err) {
      console.error('loadHeadLeavesAdmin error:', err);
      setHeadLeavesError(true);
    }
  }, []);

  const checkPendingLeavesBadge = useCallback(
    async (silent = false) => {
      try {
        const leaves = await apiFetch('/leaves?role=dept_head');
        const pendingList = (leaves || []).filter((l) => l.status === 'Pending');
        const count = pendingList.length;
        setPendingLeavesBadge(count);

        if (lastPendingLeavesRef.current !== null && count > lastPendingLeavesRef.current && !silent) {
          const latest = pendingList[0];
          const applicantName = latest?.employee_name || latest?.employee_id?.name || 'A Department Head';
          showToast(`🔔 <strong>${applicantName}</strong> submitted a leave request pending approval.`, 'warning');
          if (activeTabRef.current === 'head-leaves') {
            loadHeadLeavesAdmin();
          }
        }
        lastPendingLeavesRef.current = count;
      } catch {
        // suppress background poll errors
      }
    },
    [showToast, loadHeadLeavesAdmin]
  );

  const loadHeadPayslipsAdmin = useCallback(async () => {
    try {
      setHeadPayslipsError(false);
      const [heads, depts, slips] = await Promise.all([
        apiFetch('/users?role=dept_head'),
        apiFetch('/departments'),
        apiFetch('/payslips?role=dept_head')
      ]);
      setDeptHeads(heads || []);
      setAllDepts(depts || []);
      setAllHeadPayslips(slips || []);
    } catch (err) {
      console.error('loadHeadPayslipsAdmin error:', err);
      setHeadPayslipsError(true);
    }
  }, []);

  const loadComplaintTriageAdmin = useCallback(async () => {
    try {
      const res = await apiFetch('/ai/admin/triage-audit');
      if (!res || !res.success) return;
      const map = {};
      (res.items || []).forEach((item) => {
        map[String(item.id)] = item;
      });
      setTriageMap(map);
      setRadarInfo({
        visible: res.hazardCount > 0,
        hazardCount: res.hazardCount || 0,
        escalationCount: res.escalationCount || 0
      });
      loadAllComplaints();
    } catch (err) {
      console.warn('loadComplaintTriageAdmin error:', err);
    }
  }, [loadAllComplaints]);

  const loadInfrastructureRisksAdmin = useCallback(async () => {
    setInfraStatus('loading');
    try {
      const res = await apiFetch('/ai/admin/infrastructure-risks');
      if (!res || !res.success || !res.risks?.length) {
        setInfraRisks([]);
        setInfraStatus('ready');
        return;
      }
      setInfraRisks(res.risks);
      setInfraStatus('ready');
    } catch (err) {
      console.error('loadInfrastructureRisksAdmin error:', err);
      setInfraStatus('error');
    }
  }, []);

  const loadAttendanceAnomaliesAdmin = useCallback(async () => {
    setAttAuditBtnState('auditing');
    try {
      const res = await apiFetch('/ai/admin/attendance-audit');
      if (!res || !res.success || !res.anomalies?.length) {
        setAttAnomalies({ status: 'clean', items: [], count: 0 });
      } else {
        setAttAnomalies({ status: 'flagged', items: res.anomalies, count: res.anomalyCount });
      }
      setAttAuditBtnState('audited');
      setTimeout(() => setAttAuditBtnState('idle'), 1400);
    } catch {
      setAttAnomalies({ status: 'error', items: [], count: 0 });
      setAttAuditBtnState('idle');
    }
  }, []);

  const loadPayrollAnomaliesAdmin = useCallback(async () => {
    setPayrollBtnState('auditing');
    try {
      const res = await apiFetch('/ai/admin/payroll-audit?role=dept_head');
      if (!res || !res.success || !res.anomalies?.length) {
        setPayrollAudit({
          status: 'clean',
          anomalies: [],
          count: 0,
          totalVouchersAudited: res?.totalVouchersAudited || 0,
          projectedQuarterExpenditure: res?.projectedQuarterExpenditure || 0
        });
      } else {
        setPayrollAudit({
          status: 'flagged',
          anomalies: res.anomalies,
          count: res.anomalyCount,
          totalVouchersAudited: res.totalVouchersAudited || 0,
          projectedQuarterExpenditure: res.projectedQuarterExpenditure || 0
        });
      }
      setPayrollBtnState('audited');
      setTimeout(() => setPayrollBtnState('idle'), 1400);
    } catch {
      setPayrollAudit((p) => ({ ...p, status: 'error' }));
      setPayrollBtnState('idle');
    }
  }, []);

  useEffect(() => {
    if (!currentUser || currentUser.role !== 'admin') {
      navigate('/login', { replace: true });
      return;
    }
    loadStats('');
    loadAllComplaints();
    loadDepartments();
    loadLocations();
    loadUsers('');
    loadHeadAttendanceAnalytics();
    loadHeadLeavesAdmin();
    loadHeadPayslipsAdmin();
    loadComplaintTriageAdmin();
    loadInfrastructureRisksAdmin();
    loadAttendanceAnomaliesAdmin();
    loadPayrollAnomaliesAdmin();

    checkPendingLeavesBadge(true);
    const pollId = setInterval(() => {
      checkPendingLeavesBadge(false);
    }, 10000);
    return () => clearInterval(pollId);
  }, [
    currentUser,
    navigate,
    loadStats,
    loadAllComplaints,
    loadDepartments,
    loadLocations,
    loadUsers,
    loadHeadAttendanceAnalytics,
    loadHeadLeavesAdmin,
    loadHeadPayslipsAdmin,
    loadComplaintTriageAdmin,
    loadInfrastructureRisksAdmin,
    loadAttendanceAnomaliesAdmin,
    loadPayrollAnomaliesAdmin,
    checkPendingLeavesBadge
  ]);

  const handleLogout = () => {
    logoutRequest(token);
    clearSession();
    navigate('/login');
  };

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    if (tabId === 'head-attendance') {
      loadHeadAttendanceAnalytics();
      loadAttendanceAnomaliesAdmin();
    }
    if (tabId === 'head-leaves') loadHeadLeavesAdmin();
    if (tabId === 'head-payslips') {
      loadHeadPayslipsAdmin();
      loadPayrollAnomaliesAdmin();
    }
    if (tabId === 'locations') loadInfrastructureRisksAdmin();
    if (tabId === 'complaints') loadComplaintTriageAdmin();
  };

  // Daily AI Brief
  const fetchDailyAiBrief = async () => {
    setBriefState('loading');
    try {
      const res = await apiFetch('/ai/admin/daily-brief', { method: 'POST' });
      if (!res || !res.success) throw new Error(res?.message || 'Failed to generate brief');
      setBriefData(res.brief || {});
      setBriefTimestamp(res.generatedAt || new Date().toLocaleTimeString());
      setBriefState('content');
    } catch (err) {
      console.error('fetchDailyAiBrief error:', err);
      setBriefState('initial');
      showAlert('AI Brief Error', err.message || 'Unable to generate daily brief at this time.');
    }
  };

  // Filtered complaints
  const visibleComplaints = useMemo(() => {
    let list = [...allComplaints];
    if (filtStatus) list = list.filter((c) => c.status === filtStatus);
    if (filtDept) {
      const dept = allDepts.find((d) => String(d.id) === String(filtDept));
      if (dept) {
        list = list.filter((c) => c.category && c.category.toLowerCase() === dept.category_tag.toLowerCase());
      }
    }
    if (filterOnlyHazardsMode) {
      list = list.filter((c) => {
        const tr = triageMap[String(c.id || c._id)];
        return tr && tr.isSafetyHazard;
      });
    }
    return list;
  }, [allComplaints, filtStatus, filtDept, allDepts, filterOnlyHazardsMode, triageMap]);

  const escalateComplaintUrgency = (complaintId, hazardType) => {
    showConfirm(
      '⚡ Escalate to High Priority',
      `Escalate this complaint to High Priority due to detected hazard (${hazardType || 'Safety Hazard'})?`,
      async () => {
        try {
          await apiFetch('/ai/admin/escalate-complaint', {
            method: 'POST',
            body: JSON.stringify({
              complaintId,
              reason: `Safety hazard (${hazardType}) identified via AI triage audit.`
            })
          });
          showAlert('Priority Escalated', 'Complaint has been successfully upgraded to High Priority.');
          loadComplaintTriageAdmin();
        } catch (err) {
          showAlert('Error', err.message || 'Failed to escalate priority.');
        }
      }
    );
  };

  // Department & Head & Location & User mutations
  const submitDept = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!deptForm.name.trim()) errs.dName = 'Department name is required.';
    if (!deptForm.tag.trim()) errs.dTag = 'Category tag is required.';
    setDeptFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    try {
      await apiFetch('/departments', {
        method: 'POST',
        body: JSON.stringify({
          name: deptForm.name,
          category_tag: deptForm.tag,
          description: deptForm.desc
        })
      });
      setAddDeptOpen(false);
      setDeptForm({ name: '', tag: '', desc: '' });
      loadDepartments();
      showAlert('Success', 'Department added!');
    } catch (err) {
      showAlert('Error', err.message || 'Failed.');
    }
  };

  const submitHead = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!headForm.deptId) errs.hDept = 'Please select a department.';
    if (!headForm.name.trim()) errs.hName = 'Name is required.';
    if (!headForm.email.trim()) errs.hEmail = 'Email address is required.';
    else if (!isValidEmail(headForm.email)) errs.hEmail = 'Please enter a valid email address.';
    if (!headForm.pass) errs.hPass = 'Password is required.';
    else {
      const pwCheck = checkPasswordStrength(headForm.pass);
      if (!pwCheck.valid) errs.hPass = `Password needs: ${pwCheck.missing[0]}.`;
    }
    if (!isValidPhone(headForm.phone)) errs.hPhone = 'Phone must be a 10-digit number.';
    setHeadFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    try {
      await apiFetch('/users', {
        method: 'POST',
        body: JSON.stringify({
          department_id: parseInt(headForm.deptId, 10),
          name: headForm.name,
          email: headForm.email,
          password: headForm.pass,
          phone: headForm.phone,
          role: 'dept_head',
          is_active: 1
        })
      });
      setAddHeadOpen(false);
      setHeadForm({ deptId: '', name: '', email: '', pass: '', phone: '' });
      loadDepartments();
      loadUsers();
      showAlert('Success', 'Department Head assigned!');
    } catch (err) {
      showAlert('Error', err.message || 'Failed.');
    }
  };

  const submitEditHead = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!editHeadForm.name.trim()) errs.editHeadName = 'Name is required.';
    if (!editHeadForm.email.trim()) errs.editHeadEmail = 'Email address is required.';
    else if (!isValidEmail(editHeadForm.email)) errs.editHeadEmail = 'Please enter a valid email address.';
    if (!isValidPhone(editHeadForm.phone)) errs.editHeadPhone = 'Phone must be a 10-digit number.';
    if (editHeadForm.pass && editHeadForm.pass.length < 6) {
      errs.editHeadPass = 'Password must be at least 6 characters.';
    }
    setEditHeadErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const payload = {
      name: editHeadForm.name,
      email: editHeadForm.email,
      phone: editHeadForm.phone
    };
    if (editHeadForm.pass) payload.password = editHeadForm.pass;

    try {
      await apiFetch(`/users/${editHeadForm.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload)
      });
      setEditHeadOpen(false);
      loadDepartments();
      loadUsers();
      showAlert('Success', 'Department Head updated!');
    } catch (err) {
      showAlert('Error', err.message || 'Failed.');
    }
  };

  const submitLoc = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!locForm.campus.trim()) errs.lCampus = 'Campus is required.';
    if (!locForm.block.trim()) errs.lBlock = 'Block is required.';
    if (!locForm.floor.trim()) errs.lFloor = 'Floor is required.';
    if (!locForm.room.trim()) errs.lRoom = 'Room/Area is required.';
    setLocErrors(errs);
    if (Object.keys(errs).length > 0) return;

    try {
      await apiFetch('/locations', {
        method: 'POST',
        body: JSON.stringify({
          campus: locForm.campus,
          block: locForm.block,
          floor: locForm.floor,
          room_area: locForm.room
        })
      });
      setAddLocOpen(false);
      setLocForm({ campus: '', block: '', floor: '', room: '' });
      loadLocations();
      showAlert('Success', 'Location added!');
    } catch (err) {
      showAlert('Error', err.message || 'Failed.');
    }
  };

  const toggleUserStatus = (userId, activate) => {
    const action = activate ? 1 : 0;
    const label = activate ? 'Activate' : 'Deactivate';
    showConfirm(
      `${label} User`,
      `Are you sure you want to ${label.toLowerCase()} this user? ${
        !activate
          ? 'They will be locked out immediately on their next login attempt.'
          : 'They will regain access immediately.'
      }`,
      async () => {
        try {
          await apiFetch(`/users/${userId}`, {
            method: 'PATCH',
            body: JSON.stringify({ is_active: action })
          });
          showAlert(`${label} User`, `User has been ${label.toLowerCase()}d successfully.`);
          loadUsers();
          loadDepartments();
        } catch (err) {
          showAlert('Error', err.message || 'Something went wrong.');
        }
      }
    );
  };

  // Head attendance computed KPIs & rows
  const headAttendanceComputed = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const targetDate = adminHeadDateFilter || todayStr;
    const headsInDept = adminHeadDeptFilter
      ? deptHeads.filter((h) => String(h.department_id) === String(adminHeadDeptFilter))
      : deptHeads;

    const recordsOnTargetDate = headAttRecords.filter((r) => r.date === targetDate);
    const presentHeadIds = new Set(
      recordsOnTargetDate.map((r) =>
        r.employee_id && typeof r.employee_id === 'object'
          ? String(r.employee_id._id || r.employee_id.id)
          : String(r.employee_id)
      )
    );

    const presentCount = headsInDept.filter((h) => presentHeadIds.has(String(h.id || h._id))).length;
    const onTimeCount = recordsOnTargetDate.filter((r) => {
      const hId =
        r.employee_id && typeof r.employee_id === 'object'
          ? String(r.employee_id._id || r.employee_id.id)
          : String(r.employee_id);
      return headsInDept.some((h) => String(h.id || h._id) === hId) && r.status === 'Present';
    }).length;
    const lateCount = recordsOnTargetDate.filter((r) => {
      const hId =
        r.employee_id && typeof r.employee_id === 'object'
          ? String(r.employee_id._id || r.employee_id.id)
          : String(r.employee_id);
      return (
        headsInDept.some((h) => String(h.id || h._id) === hId) &&
        (r.status === 'Late_1' || r.status === 'Late_2' || r.status === 'Late' || r.status === 'Early Departure')
      );
    }).length;
    const absentCount = Math.max(0, headsInDept.length - presentCount);
    const rate = presentCount > 0 ? Math.round((onTimeCount / presentCount) * 100) : 0;

    let rows = [];
    if (adminHeadDateFilter) {
      headsInDept.forEach((head) => {
        const headId = String(head.id || head._id);
        const rec = recordsOnTargetDate.find((r) => {
          const empId =
            r.employee_id && typeof r.employee_id === 'object'
              ? String(r.employee_id._id || r.employee_id.id)
              : String(r.employee_id);
          return empId === headId;
        });
        const dept = allDepts.find((d) => String(d.id || d._id) === String(head.department_id));
        const deptName = dept ? dept.name : '—';
        if (rec) {
          rows.push({
            headName: head.name,
            headEmail: head.email,
            deptName,
            date: rec.date,
            clock_in: rec.clock_in || '—',
            clock_out: rec.clock_out || '—',
            working_hours: rec.working_hours
              ? `${rec.working_hours.toFixed(1)} hrs`
              : rec.clock_out
              ? '0.0 hrs'
              : 'In Progress',
            status: rec.status || 'Present',
            lat: rec.clock_in_lat,
            lng: rec.clock_in_lng,
            isAbsent: false
          });
        } else {
          rows.push({
            headName: head.name,
            headEmail: head.email,
            deptName,
            date: adminHeadDateFilter,
            clock_in: '—',
            clock_out: '—',
            working_hours: '—',
            status: 'Absent',
            lat: null,
            lng: null,
            isAbsent: true
          });
        }
      });
    } else {
      headAttRecords.forEach((rec) => {
        const empId =
          rec.employee_id && typeof rec.employee_id === 'object'
            ? String(rec.employee_id._id || rec.employee_id.id)
            : String(rec.employee_id);
        const head = deptHeads.find((h) => String(h.id || h._id) === empId);
        const headName = head ? head.name : rec.employee_id?.name || 'Dept Head';
        const headEmail = head ? head.email : rec.employee_id?.email || '';
        let deptName = '—';
        if (rec.department_id && typeof rec.department_id === 'object') {
          deptName = rec.department_id.name;
        } else {
          const d = allDepts.find((dep) => String(dep.id || dep._id) === String(rec.department_id || head?.department_id));
          if (d) deptName = d.name;
        }
        rows.push({
          headName,
          headEmail,
          deptName,
          date: rec.date,
          clock_in: rec.clock_in || '—',
          clock_out: rec.clock_out || '—',
          working_hours: rec.working_hours
            ? `${rec.working_hours.toFixed(1)} hrs`
            : rec.clock_out
            ? '0.0 hrs'
            : 'In Progress',
          status: rec.status || 'Present',
          lat: rec.clock_in_lat,
          lng: rec.clock_in_lng,
          isAbsent: false
        });
      });
    }

    if (adminHeadStatusFilter) {
      if (adminHeadStatusFilter === 'Present') rows = rows.filter((r) => r.status === 'Present');
      else if (adminHeadStatusFilter === 'Late') {
        rows = rows.filter((r) => r.status === 'Late_1' || r.status === 'Late_2' || r.status === 'Late');
      } else if (adminHeadStatusFilter === 'Early Departure') {
        rows = rows.filter((r) => r.status === 'Early Departure');
      } else if (adminHeadStatusFilter === 'Absent') {
        rows = rows.filter((r) => r.isAbsent || r.status === 'Absent');
      }
    }

    const q = adminHeadSearchInput.toLowerCase().trim();
    if (q) {
      rows = rows.filter(
        (r) =>
          r.headName.toLowerCase().includes(q) ||
          r.headEmail.toLowerCase().includes(q) ||
          r.deptName.toLowerCase().includes(q)
      );
    }

    rows.sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return a.headName.localeCompare(b.headName);
    });

    return {
      totalHeads: headsInDept.length,
      presentCount,
      rate,
      lateCount,
      absentCount,
      rows
    };
  }, [
    headAttRecords,
    deptHeads,
    allDepts,
    adminHeadDeptFilter,
    adminHeadDateFilter,
    adminHeadStatusFilter,
    adminHeadSearchInput
  ]);

  const exportHeadAttendanceReport = () => {
    const dateVal = adminHeadDateFilter || 'All Dates';
    const tableHtml = headAttTableBodyRef.current?.innerHTML || '';
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
        <head>
          <title>CampusFix — Department Head Attendance Analytics</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 24px; color: #1e1b4b; }
            h2 { margin: 0 0 4px; color: #312e81; }
            .subtitle { font-size: 0.85rem; color: #64748b; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 0.85rem; }
            th { text-align: left; padding: 8px 12px; background: #e0e7ff; color: #3730a3; border-bottom: 2px solid #c7d2fe; }
            td { padding: 8px 12px; border-bottom: 1px solid #e2e8f0; }
            .status-badge { padding: 3px 8px; border-radius: 9999px; font-size: 0.75rem; font-weight: 600; }
            .status-closed { background: #dcfce7; color: #15803d; }
            .status-pending { background: #fef9c3; color: #a16207; }
            .status-reopened { background: #fee2e2; color: #b91c1c; }
          </style>
        </head>
        <body>
          <h2>CampusFix — Department Head Attendance Audit</h2>
          <div class="subtitle">Report Date: ${dateVal} &nbsp;|&nbsp; Chitkara University Campus Administration</div>
          <table>
            <thead>
              <tr>
                <th>Department Head</th>
                <th>Department</th>
                <th>Date</th>
                <th>Punch In</th>
                <th>Punch Out</th>
                <th>Working Hours</th>
                <th>Punctuality / Status</th>
                <th>Geofence Audit</th>
              </tr>
            </thead>
            <tbody>
              ${tableHtml}
            </tbody>
          </table>
          <div style="margin-top:24px; font-size:0.75rem; color:#94a3b8; text-align:center;">
            Generated automatically by CampusFix Super Admin Portal &nbsp;|&nbsp; Powered by MongoDB Atlas
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  // Head Leaves computed
  const headLeavesStats = useMemo(() => {
    const total = allHeadLeaves.length;
    const pending = allHeadLeaves.filter((l) => l.status === 'Pending').length;
    const approved = allHeadLeaves.filter((l) => l.status === 'Approved').length;
    const rejected = allHeadLeaves.filter((l) => l.status === 'Rejected').length;
    return { total, pending, approved, rejected };
  }, [allHeadLeaves]);

  const filteredHeadLeaves = useMemo(() => {
    let list = [...allHeadLeaves];
    if (adminLeaveDeptFilter) {
      list = list.filter((l) => {
        const dId =
          l.department_id && typeof l.department_id === 'object'
            ? String(l.department_id._id || l.department_id.id)
            : String(l.department_id);
        return dId === String(adminLeaveDeptFilter);
      });
    }
    if (adminLeaveStatusFilter) {
      list = list.filter((l) => l.status === adminLeaveStatusFilter);
    }
    const q = adminLeaveSearchInput.toLowerCase().trim();
    if (q) {
      list = list.filter((l) => {
        const empName = (l.employee_name || l.employee_id?.name || '').toLowerCase();
        const empEmail = (l.employee_id?.email || '').toLowerCase();
        const reason = (l.reason || '').toLowerCase();
        const type = (l.leave_type || '').toLowerCase();
        return empName.includes(q) || empEmail.includes(q) || reason.includes(q) || type.includes(q);
      });
    }
    list.sort((a, b) => {
      if (a.status === 'Pending' && b.status !== 'Pending') return -1;
      if (a.status !== 'Pending' && b.status === 'Pending') return 1;
      return new Date(b.createdAt || b.created_at || 0) - new Date(a.createdAt || a.created_at || 0);
    });
    return list;
  }, [allHeadLeaves, adminLeaveDeptFilter, adminLeaveStatusFilter, adminLeaveSearchInput]);

  const reviewHeadLeaveAdmin = (leaveId, decision) => {
    const action = decision === 'Approved' ? 'approve' : 'reject';
    showConfirm(
      `${decision === 'Approved' ? 'Approve' : 'Reject'} Department Head Leave`,
      `Are you sure you want to ${action} this leave request? The Department Head will see this decision immediately.`,
      async () => {
        try {
          await apiFetch(`/leaves/${leaveId}`, {
            method: 'PATCH',
            body: JSON.stringify({
              status: decision,
              reviewed_by: currentUser.name || 'Campus Administrator',
              reviewed_at: new Date().toISOString()
            })
          });
          loadHeadLeavesAdmin();
          showAlert('Leave Updated', `Department Head leave request has been ${decision.toLowerCase()}.`);
        } catch (err) {
          showAlert('Error', err.message || 'Failed to update leave request.');
        }
      }
    );
  };

  const openLeaveAdvisorModal = async (leaveId) => {
    try {
      const res = await apiFetch('/ai/admin/leave-advisor', {
        method: 'POST',
        body: JSON.stringify({ leaveId })
      });
      if (!res || !res.success) throw new Error(res?.message || 'Failed to analyze leave');
      const riskColor = res.riskLevel === 'High' ? 'var(--danger)' : res.riskLevel === 'Medium' ? '#f59e0b' : 'var(--success)';
      const bgColor =
        res.riskLevel === 'High' ? 'var(--danger-bg)' : res.riskLevel === 'Medium' ? 'var(--warning-bg)' : 'var(--success-bg)';

      const contentHtml = `
        <div style="border-bottom:1px solid var(--border);padding-bottom:16px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
          <div>
            <div style="font-size:1rem;font-weight:700;color:var(--text-primary);margin-bottom:4px;">${res.applicant}</div>
            <div style="font-size:0.8rem;color:var(--text-muted);">${res.department} &nbsp;&middot;&nbsp; ${res.dates}</div>
          </div>
          <span style="flex-shrink:0;padding:5px 14px;border-radius:var(--radius-full);font-weight:700;font-size:0.78rem;background:${bgColor};color:${riskColor};border:1px solid ${riskColor};">
            ${res.riskLevel} Risk
          </span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:18px;">
          <div style="background:var(--bg-surface-2);padding:14px 16px;border-radius:var(--radius);border:1px solid var(--border);">
            <div style="font-size:0.68rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.08em;font-weight:700;margin-bottom:6px;">Active Dept Tickets</div>
            <div style="font-size:1.6rem;font-weight:800;color:var(--text-primary);letter-spacing:-0.03em;">${res.openTickets}</div>
          </div>
          <div style="background:var(--bg-surface-2);padding:14px 16px;border-radius:var(--radius);border:1px solid var(--border);">
            <div style="font-size:0.68rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.08em;font-weight:700;margin-bottom:6px;">Overlapping Leaves</div>
            <div style="font-size:1.6rem;font-weight:800;color:var(--text-primary);letter-spacing:-0.03em;">${res.overlappingLeavesCount}</div>
          </div>
        </div>
        <div style="margin-bottom:16px;">
          <div style="font-size:0.72rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:8px;">Workforce Context</div>
          <ul style="padding-left:16px;margin:0;display:flex;flex-direction:column;gap:6px;">
            ${(res.reasons || []).map((r) => `<li style="font-size:0.84rem;color:var(--text-secondary);line-height:1.5;">${r}</li>`).join('')}
          </ul>
        </div>
        <div style="background:var(--accent-light);border-left:3px solid var(--accent);padding:12px 14px;border-radius:var(--radius);font-size:0.84rem;color:var(--text-primary);line-height:1.5;">
          <strong style="color:var(--accent);">Recommendation:</strong> ${res.recommendation}
        </div>`;

      showAlert('Staffing Capacity Analysis', contentHtml, { isHtml: true });
    } catch (err) {
      showAlert('Error', err.message || 'Unable to evaluate leave risk.');
    }
  };

  // Head Payslips computed
  const headPayslipsKpis = useMemo(() => {
    const now = new Date();
    const curMonth = now.getMonth() + 1;
    const curYear = now.getFullYear();
    const totalCount = allHeadPayslips.length;
    const totalDisbursed = allHeadPayslips.reduce((acc, s) => acc + (Number(s.net_salary) || 0), 0);
    const thisMonthCount = allHeadPayslips.filter((s) => s.month === curMonth && s.year === curYear).length;
    const avgSalary = totalCount > 0 ? Math.round(totalDisbursed / totalCount) : 0;
    return { totalCount, totalDisbursed, thisMonthCount, avgSalary };
  }, [allHeadPayslips]);

  const filteredHeadPayslips = useMemo(() => {
    let list = [...allHeadPayslips];
    if (adminHeadPsDeptFilter) {
      list = list.filter((s) => {
        const dId =
          s.department_id && typeof s.department_id === 'object'
            ? String(s.department_id._id || s.department_id.id)
            : String(s.department_id || '');
        return dId === String(adminHeadPsDeptFilter);
      });
    }
    if (adminHeadPsMonthFilter) {
      list = list.filter((s) => String(s.month) === String(adminHeadPsMonthFilter));
    }
    if (adminHeadPsYearFilter) {
      list = list.filter((s) => String(s.year) === String(adminHeadPsYearFilter));
    }
    const q = adminHeadPsSearchInput.toLowerCase().trim();
    if (q) {
      list = list.filter((s) => {
        const name = (s.employee_name || s.employee_id?.name || '').toLowerCase();
        const email = (s.employee_id?.email || '').toLowerCase();
        return name.includes(q) || email.includes(q);
      });
    }
    list.sort((a, b) => {
      if (b.year !== a.year) return b.year - a.year;
      return b.month - a.month;
    });
    return list;
  }, [allHeadPayslips, adminHeadPsDeptFilter, adminHeadPsMonthFilter, adminHeadPsYearFilter, adminHeadPsSearchInput]);

  const openAdminHeadPayslipModal = async () => {
    if (!deptHeads || deptHeads.length === 0) {
      try {
        const heads = await apiFetch('/users?role=dept_head');
        setDeptHeads(heads || []);
      } catch (err) {
        console.warn('Failed to fetch heads on modal open:', err);
      }
    }
    const now = new Date();
    setHeadPsForm({
      headId: '',
      month: now.getMonth() + 1,
      year: now.getFullYear(),
      basic: '',
      allow: '0',
      deduct: '0'
    });
    setHeadPsModalOpen(true);
  };

  const submitAdminHeadPayslip = async (e) => {
    e.preventDefault();
    if (!headPsForm.headId) {
      showAlert('Missing Selection', 'Please select a Department Head.');
      return;
    }
    const head = deptHeads.find((h) => String(h.id || h._id) === String(headPsForm.headId));
    const headName = head ? head.name : 'Dept Head';
    let deptId = null;
    if (head && head.department_id) {
      deptId = typeof head.department_id === 'object' ? head.department_id._id || head.department_id.id : head.department_id;
    }
    const month = parseInt(headPsForm.month || 1, 10);
    const year = parseInt(headPsForm.year || 2026, 10);
    const basic = parseFloat(headPsForm.basic || 0);
    const allow = parseFloat(headPsForm.allow || 0);
    const deduct = parseFloat(headPsForm.deduct || 0);

    if (!basic || basic <= 0) {
      showAlert('Invalid Salary', 'Basic salary must be greater than zero.');
      return;
    }

    try {
      await apiFetch('/payslips', {
        method: 'POST',
        body: JSON.stringify({
          employee_id: headPsForm.headId,
          employee_name: headName,
          department_id: deptId && deptId !== '[object Object]' ? String(deptId) : null,
          month,
          year,
          basic_salary: basic,
          allowances: allow,
          deductions: deduct,
          generated_by: currentUser.name || 'Super Admin'
        })
      });
      setHeadPsModalOpen(false);
      loadHeadPayslipsAdmin();
      showAlert(
        'Payslip Generated',
        `Official payslip for ${headName} (${MONTHS[month - 1]} ${year}) has been issued successfully.`
      );
    } catch (err) {
      showAlert('Error', err.message || 'Failed to generate payslip.');
    }
  };

  const deleteHeadPayslipAdmin = (slipId) => {
    showConfirm(
      'Delete Payslip',
      'Are you sure you want to permanently delete this Department Head payslip?',
      async () => {
        try {
          await apiFetch(`/payslips/${slipId}`, { method: 'DELETE' });
          loadHeadPayslipsAdmin();
          showAlert('Deleted', 'The payslip record has been deleted.');
        } catch (err) {
          showAlert('Error', err.message || 'Failed to delete payslip.');
        }
      }
    );
  };

  const printHeadPayslip = (slip) => {
    const period = `${MONTHS[slip.month - 1] || slip.month} ${slip.year}`;
    const html = `
      <html><head><title>Payslip - ${slip.employee_name}</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 40px; color: #0f172a; }
        .header { border-bottom: 2px solid #6366f1; padding-bottom: 16px; margin-bottom: 24px; }
        h2 { margin: 0 0 6px; color: #4338ca; }
        .sub { color: #64748b; font-size: 0.88rem; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; font-size: 0.9rem; }
        table { width: 100%; border-collapse: collapse; margin-top: 16px; }
        td { padding: 12px 16px; border-bottom: 1px solid #e2e8f0; font-size: 0.92rem; }
        .net { background: #eef2ff; font-weight: 700; color: #4338ca; font-size: 1.05rem; }
        .footer { margin-top: 36px; font-size: 0.78rem; color: #94a3b8; text-align: center; border-top: 1px dashed #cbd5e1; padding-top: 16px; }
      </style></head><body>
      <div class="header">
        <h2>CampusFix — Department Head Remuneration Voucher</h2>
        <div class="sub">Chitkara University Administration &nbsp;|&nbsp; Pay Period: ${period}</div>
      </div>
      <div class="grid">
        <div><strong>Beneficiary:</strong> ${slip.employee_name} (Department Head)</div>
        <div><strong>Disbursed By:</strong> ${slip.generated_by || 'Campus Administration'}</div>
      </div>
      <table>
        <tr><td>Basic Salary</td><td style="text-align:right;">₹${Number(slip.basic_salary).toLocaleString()}</td></tr>
        <tr><td style="color:#16a34a;">Special Allowances & Incentives</td><td style="text-align:right;color:#16a34a;">+ ₹${Number(slip.allowances || 0).toLocaleString()}</td></tr>
        <tr><td style="color:#dc2626;">Statutory Deductions & TDS</td><td style="text-align:right;color:#dc2626;">- ₹${Number(slip.deductions || 0).toLocaleString()}</td></tr>
        <tr class="net"><td>Total Net Salary Credited</td><td style="text-align:right;">₹${Number(slip.net_salary).toLocaleString()}</td></tr>
      </table>
      <div class="footer">
        Computer-generated remuneration payslip issued via CampusFix Super Admin Portal.<br/>
        Secured and synchronized with MongoDB Atlas.
      </div>
      </body></html>`;
    const win = window.open('', '_blank');
    win.document.write(html);
    win.document.close();
    win.print();
  };

  if (!currentUser || currentUser.role !== 'admin') return null;

  const adminPsNetPreview = Math.max(
    0,
    (Number(headPsForm.basic) || 0) + (Number(headPsForm.allow) || 0) - (Number(headPsForm.deduct) || 0)
  );

  const navItems = [
    {
      id: 'overview',
      label: 'Campus Overview',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      )
    },
    {
      id: 'complaints',
      label: 'All Complaints',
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
      id: 'departments',
      label: 'Departments',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="4" y="2" width="16" height="20" rx="2" />
          <path d="M9 22v-4h6v4" />
          <path d="M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01" />
        </svg>
      )
    },
    {
      id: 'locations',
      label: 'Locations',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
          <circle cx="12" cy="10" r="3" />
        </svg>
      )
    },
    {
      id: 'users',
      label: 'Users',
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
      id: 'head-attendance',
      label: 'Head Attendance',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <polyline points="16 11 18 13 22 9" />
        </svg>
      )
    },
    {
      id: 'head-leaves',
      label: 'Head Leaves',
      badge: pendingLeavesBadge,
      badgeId: 'adminHeadLeavesNavBadge',
      badgeTitle: `${pendingLeavesBadge} Department Head leave request${pendingLeavesBadge > 1 ? 's' : ''} awaiting review`,
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="9" y1="15" x2="15" y2="15" />
        </svg>
      )
    },
    {
      id: 'head-payslips',
      label: 'Head Payslips',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="12" y1="1" x2="12" y2="23" />
          <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
        </svg>
      )
    }
  ];

  const unassignedDepts = allDepts.filter((d) => !deptHeads.find((u) => u.department_id == d.id));

  return (
    <DashboardLayout
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={handleTabChange}
      pageTitle={TAB_TITLES[activeTab] || 'Campus Overview'}
      userRoleLabel="Super Admin"
      onLogout={handleLogout}
      topbarActions={
        <button
          className="btn-ai-magic"
          id="btnOpenAiCopilot"
          type="button"
          onClick={() => setCopilotOpen((prev) => !prev)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '7px',
            padding: '7px 14px',
            fontSize: '0.84rem',
            fontWeight: 600,
            borderRadius: '8px',
            cursor: 'pointer'
          }}
        >
          <span className="ai-sparkle-icon">✨</span>
          <span>Ask CampusFix AI</span>
        </button>
      }
      afterMain={
        <>
          <AiCopilotDrawer open={copilotOpen} onClose={() => setCopilotOpen(false)} />

          {/* Modal: Add Department */}
          <Modal
            open={addDeptOpen}
            onClose={() => setAddDeptOpen(false)}
            title="Add Department"
            subtitle="Create a new department for complaint routing."
          >
            <form onSubmit={submitDept}>
              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label>Department Name</label>
                <input
                  type="text"
                  id="dName"
                  className={deptFormErrors.dName ? 'cf-input-error' : undefined}
                  required
                  placeholder="e.g. Electrical Department"
                  value={deptForm.name}
                  onChange={(e) => setDeptForm((p) => ({ ...p, name: e.target.value }))}
                />
                {deptFormErrors.dName && <span className="cf-field-error" style={{ display: 'block' }}>{deptFormErrors.dName}</span>}
              </div>
              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label>Category Tag (used for auto-routing)</label>
                <input
                  type="text"
                  id="dTag"
                  className={deptFormErrors.dTag ? 'cf-input-error' : undefined}
                  required
                  placeholder="e.g. electrical"
                  value={deptForm.tag}
                  onChange={(e) => setDeptForm((p) => ({ ...p, tag: e.target.value }))}
                />
                {deptFormErrors.dTag && <span className="cf-field-error" style={{ display: 'block' }}>{deptFormErrors.dTag}</span>}
              </div>
              <div className="form-group" style={{ marginBottom: '20px' }}>
                <label>Description</label>
                <textarea
                  id="dDesc"
                  rows={2}
                  placeholder="Brief description..."
                  value={deptForm.desc}
                  onChange={(e) => setDeptForm((p) => ({ ...p, desc: e.target.value }))}
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-ghost" onClick={() => setAddDeptOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Add Department
                </button>
              </div>
            </form>
          </Modal>

          {/* Modal: Assign Head */}
          <Modal
            open={addHeadOpen}
            onClose={() => setAddHeadOpen(false)}
            title="Assign Department Head"
            subtitle="Create login credentials for the new head."
          >
            <form onSubmit={submitHead}>
              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label>Department</label>
                <select
                  id="hDept"
                  className={headFormErrors.hDept ? 'cf-input-error' : undefined}
                  required
                  value={headForm.deptId}
                  onChange={(e) => setHeadForm((p) => ({ ...p, deptId: e.target.value }))}
                >
                  <option value="" disabled>
                    Select Dept
                  </option>
                  {unassignedDepts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                {headFormErrors.hDept && <span className="cf-field-error" style={{ display: 'block' }}>{headFormErrors.hDept}</span>}
              </div>
              <div className="form-row" style={{ marginBottom: '14px' }}>
                <div className="form-group">
                  <label>Name</label>
                  <input
                    type="text"
                    id="hName"
                    className={headFormErrors.hName ? 'cf-input-error' : undefined}
                    required
                    value={headForm.name}
                    onChange={(e) => setHeadForm((p) => ({ ...p, name: e.target.value }))}
                  />
                  {headFormErrors.hName && <span className="cf-field-error" style={{ display: 'block' }}>{headFormErrors.hName}</span>}
                </div>
                <div className="form-group">
                  <label>Email</label>
                  <input
                    type="email"
                    id="hEmail"
                    className={headFormErrors.hEmail ? 'cf-input-error' : undefined}
                    required
                    value={headForm.email}
                    onChange={(e) => setHeadForm((p) => ({ ...p, email: e.target.value }))}
                  />
                  {headFormErrors.hEmail && <span className="cf-field-error" style={{ display: 'block' }}>{headFormErrors.hEmail}</span>}
                </div>
              </div>
              <div className="form-row" style={{ marginBottom: '14px' }}>
                <div className="form-group">
                  <label>Password</label>
                  <input
                    type="password"
                    id="hPass"
                    className={headFormErrors.hPass ? 'cf-input-error' : undefined}
                    required
                    minLength={6}
                    value={headForm.pass}
                    onChange={(e) => setHeadForm((p) => ({ ...p, pass: e.target.value }))}
                  />
                  <PasswordMeter password={headForm.pass} />
                  {headFormErrors.hPass && <span className="cf-field-error" style={{ display: 'block' }}>{headFormErrors.hPass}</span>}
                </div>
                <div className="form-group">
                  <label>Phone</label>
                  <input
                    type="text"
                    id="hPhone"
                    className={headFormErrors.hPhone ? 'cf-input-error' : undefined}
                    value={headForm.phone}
                    onChange={(e) => setHeadForm((p) => ({ ...p, phone: e.target.value }))}
                  />
                  {headFormErrors.hPhone && <span className="cf-field-error" style={{ display: 'block' }}>{headFormErrors.hPhone}</span>}
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-ghost" onClick={() => setAddHeadOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Assign Head
                </button>
              </div>
            </form>
          </Modal>

          {/* Modal: Edit Head */}
          <Modal
            open={editHeadOpen}
            onClose={() => setEditHeadOpen(false)}
            title="Edit Department Head"
            subtitle="Update details for the department head."
          >
            <form onSubmit={submitEditHead}>
              <div className="form-row" style={{ marginBottom: '14px' }}>
                <div className="form-group">
                  <label>Name</label>
                  <input
                    type="text"
                    id="editHeadName"
                    className={editHeadErrors.editHeadName ? 'cf-input-error' : undefined}
                    required
                    value={editHeadForm.name}
                    onChange={(e) => setEditHeadForm((p) => ({ ...p, name: e.target.value }))}
                  />
                  {editHeadErrors.editHeadName && (
                    <span className="cf-field-error" style={{ display: 'block' }}>{editHeadErrors.editHeadName}</span>
                  )}
                </div>
                <div className="form-group">
                  <label>Email</label>
                  <input
                    type="email"
                    id="editHeadEmail"
                    className={editHeadErrors.editHeadEmail ? 'cf-input-error' : undefined}
                    required
                    value={editHeadForm.email}
                    onChange={(e) => setEditHeadForm((p) => ({ ...p, email: e.target.value }))}
                  />
                  {editHeadErrors.editHeadEmail && (
                    <span className="cf-field-error" style={{ display: 'block' }}>{editHeadErrors.editHeadEmail}</span>
                  )}
                </div>
              </div>
              <div className="form-row" style={{ marginBottom: '14px' }}>
                <div className="form-group">
                  <label>Phone</label>
                  <input
                    type="text"
                    id="editHeadPhone"
                    className={editHeadErrors.editHeadPhone ? 'cf-input-error' : undefined}
                    value={editHeadForm.phone}
                    onChange={(e) => setEditHeadForm((p) => ({ ...p, phone: e.target.value }))}
                  />
                  {editHeadErrors.editHeadPhone && (
                    <span className="cf-field-error" style={{ display: 'block' }}>{editHeadErrors.editHeadPhone}</span>
                  )}
                </div>
                <div className="form-group">
                  <label>New Password (Optional)</label>
                  <input
                    type="password"
                    id="editHeadPass"
                    className={editHeadErrors.editHeadPass ? 'cf-input-error' : undefined}
                    minLength={6}
                    placeholder="Leave blank to keep current"
                    value={editHeadForm.pass}
                    onChange={(e) => setEditHeadForm((p) => ({ ...p, pass: e.target.value }))}
                  />
                  {editHeadErrors.editHeadPass && (
                    <span className="cf-field-error" style={{ display: 'block' }}>{editHeadErrors.editHeadPass}</span>
                  )}
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-ghost" onClick={() => setEditHeadOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Save Changes
                </button>
              </div>
            </form>
          </Modal>

          {/* Modal: Add Location */}
          <Modal
            open={addLocOpen}
            onClose={() => setAddLocOpen(false)}
            title="Add Location"
            subtitle="Define a campus location for complaint reporting."
          >
            <form onSubmit={submitLoc}>
              <div className="form-row" style={{ marginBottom: '14px' }}>
                <div className="form-group">
                  <label>Campus</label>
                  <input
                    type="text"
                    id="lCampus"
                    className={locErrors.lCampus ? 'cf-input-error' : undefined}
                    required
                    value={locForm.campus}
                    onChange={(e) => setLocForm((p) => ({ ...p, campus: e.target.value }))}
                  />
                  {locErrors.lCampus && <span className="cf-field-error" style={{ display: 'block' }}>{locErrors.lCampus}</span>}
                </div>
                <div className="form-group">
                  <label>Block</label>
                  <input
                    type="text"
                    id="lBlock"
                    className={locErrors.lBlock ? 'cf-input-error' : undefined}
                    required
                    value={locForm.block}
                    onChange={(e) => setLocForm((p) => ({ ...p, block: e.target.value }))}
                  />
                  {locErrors.lBlock && <span className="cf-field-error" style={{ display: 'block' }}>{locErrors.lBlock}</span>}
                </div>
              </div>
              <div className="form-row" style={{ marginBottom: '14px' }}>
                <div className="form-group">
                  <label>Floor</label>
                  <input
                    type="text"
                    id="lFloor"
                    className={locErrors.lFloor ? 'cf-input-error' : undefined}
                    required
                    value={locForm.floor}
                    onChange={(e) => setLocForm((p) => ({ ...p, floor: e.target.value }))}
                  />
                  {locErrors.lFloor && <span className="cf-field-error" style={{ display: 'block' }}>{locErrors.lFloor}</span>}
                </div>
                <div className="form-group">
                  <label>Room / Area</label>
                  <input
                    type="text"
                    id="lRoom"
                    className={locErrors.lRoom ? 'cf-input-error' : undefined}
                    required
                    value={locForm.room}
                    onChange={(e) => setLocForm((p) => ({ ...p, room: e.target.value }))}
                  />
                  {locErrors.lRoom && <span className="cf-field-error" style={{ display: 'block' }}>{locErrors.lRoom}</span>}
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-ghost" onClick={() => setAddLocOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Add Location
                </button>
              </div>
            </form>
          </Modal>

          {/* Modal: Issue Head Payslip */}
          <Modal
            open={headPsModalOpen}
            onClose={() => setHeadPsModalOpen(false)}
            title="Issue Department Head Payslip"
            subtitle="Generate official monthly salary slip for department heads."
            maxWidth="520px"
          >
            <form id="adminHeadPayslipForm" onSubmit={submitAdminHeadPayslip}>
              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label>Department Head</label>
                <select
                  id="adminHeadPsSelect"
                  required
                  value={headPsForm.headId}
                  onChange={(e) => setHeadPsForm((p) => ({ ...p, headId: e.target.value }))}
                >
                  <option value="" disabled>
                    Select a Department Head
                  </option>
                  {deptHeads.map((h) => (
                    <option key={h.id || h._id} value={h.id || h._id}>
                      {h.name} ({h.email})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-row" style={{ marginBottom: '14px' }}>
                <div className="form-group">
                  <label>Month</label>
                  <select
                    id="adminHeadPsMonth"
                    required
                    value={headPsForm.month}
                    onChange={(e) => setHeadPsForm((p) => ({ ...p, month: e.target.value }))}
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
                    id="adminHeadPsYear"
                    min={2020}
                    max={2099}
                    required
                    value={headPsForm.year}
                    onChange={(e) => setHeadPsForm((p) => ({ ...p, year: e.target.value }))}
                  />
                </div>
              </div>
              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label>Basic Salary (₹)</label>
                <input
                  type="number"
                  id="adminHeadPsBasic"
                  placeholder="e.g. 75000"
                  min={0}
                  required
                  value={headPsForm.basic}
                  onChange={(e) => setHeadPsForm((p) => ({ ...p, basic: e.target.value }))}
                />
              </div>
              <div className="form-row" style={{ marginBottom: '16px' }}>
                <div className="form-group">
                  <label>Allowances (₹)</label>
                  <input
                    type="number"
                    id="adminHeadPsAllow"
                    min={0}
                    value={headPsForm.allow}
                    onChange={(e) => setHeadPsForm((p) => ({ ...p, allow: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label>Deductions (₹)</label>
                  <input
                    type="number"
                    id="adminHeadPsDeduct"
                    min={0}
                    value={headPsForm.deduct}
                    onChange={(e) => setHeadPsForm((p) => ({ ...p, deduct: e.target.value }))}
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
                  fontSize: '0.86rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <span>Net Disbursable Salary:</span>
                <strong id="adminHeadPsNetPreview" style={{ color: 'var(--accent)', fontSize: '1.1rem' }}>
                  ₹{adminPsNetPreview.toLocaleString()}
                </strong>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-ghost" onClick={() => setHeadPsModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Generate Payslip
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
          <div
            id="aiExecutiveBriefCard"
            className="ai-starter-card"
            style={{
              margin: '0 auto 28px',
              maxWidth: '860px',
              padding: '28px 32px',
              borderRadius: '16px',
              background: 'linear-gradient(135deg, rgba(99,102,241,0.10) 0%, rgba(168,85,247,0.07) 100%)',
              border: '1px solid rgba(99,102,241,0.28)',
              position: 'relative',
              overflow: 'hidden',
              textAlign: 'center'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '18px' }}>
              <span
                className="ai-pill-badge"
                style={{
                  background: 'rgba(99,102,241,0.18)',
                  color: 'var(--accent)',
                  border: '1px solid rgba(99,102,241,0.3)',
                  padding: '5px 14px',
                  borderRadius: '20px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  letterSpacing: '0.5px',
                  textTransform: 'uppercase'
                }}
              >
                <span className="ai-sparkle-icon">✨</span> Gemini Operations Intelligence
              </span>
              {briefTimestamp && (
                <span id="aiBriefTimestamp" style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'inline-flex' }}>
                  Last updated: <span id="aiBriefTimeVal">{briefTimestamp}</span>
                </span>
              )}
            </div>

            {briefState === 'initial' && (
              <div id="aiBriefInitialState" style={{ padding: '4px 0 20px' }}>
                <h4 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px' }}>
                  Campus Operations Daily Briefing
                </h4>
                <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', maxWidth: '560px', lineHeight: 1.6, margin: '0 auto 20px' }}>
                  Synthesize real-time complaints, department resolution velocity, infrastructure hotspots, and department head attendance in a 30-second AI executive summary.
                </p>
                <button
                  id="btnGenerateBrief"
                  className="btn-primary"
                  type="button"
                  onClick={fetchDailyAiBrief}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '11px 28px', fontSize: '0.9rem', cursor: 'pointer', margin: '0 auto' }}
                >
                  <span className="ai-sparkle-icon">✨</span>
                  <span id="btnGenerateBriefText">Generate Daily AI Brief</span>
                </button>
              </div>
            )}

            {briefState === 'loading' && (
              <div id="aiBriefLoadingState" style={{ padding: '14px 2px', textAlign: 'left' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                  <span className="ai-spin-icon" style={{ fontSize: '1.1rem' }}>
                    ⚡
                  </span>
                  <span style={{ fontSize: '0.88rem', color: 'var(--text-primary)', fontWeight: 600 }}>
                    Analyzing live MongoDB records with Google Gemini...
                  </span>
                </div>
                <div style={{ height: '12px', background: 'rgba(255,255,255,0.06)', borderRadius: '6px', marginBottom: '8px', width: '92%' }} />
                <div style={{ height: '12px', background: 'rgba(255,255,255,0.06)', borderRadius: '6px', marginBottom: '8px', width: '75%' }} />
                <div style={{ height: '12px', background: 'rgba(255,255,255,0.06)', borderRadius: '6px', width: '50%' }} />
              </div>
            )}

            {briefState === 'content' && briefData && (
              <div id="aiBriefContentState" style={{ textAlign: 'left' }}>
                <div
                  id="aiBriefHeadline"
                  style={{
                    fontSize: '0.95rem',
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                    lineHeight: 1.5,
                    marginBottom: '14px',
                    padding: '10px 14px',
                    background: 'rgba(255,255,255,0.04)',
                    borderLeft: '3px solid var(--accent)',
                    borderRadius: '6px'
                  }}
                >
                  {briefData.headline || 'Operational summary generated.'}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '14px', marginBottom: '16px' }}>
                  <div style={{ background: 'var(--bg-card)', padding: '14px', borderRadius: '8px', border: '1px solid rgba(239,68,68,0.25)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                      <span style={{ color: 'var(--danger)', fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase' }}>
                        🚨 Critical Alerts
                      </span>
                    </div>
                    <ul id="aiBriefAlertsList" style={{ listStyle: 'none', padding: 0, margin: 0, fontSize: '0.83rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                      {briefData.criticalAlerts?.length ? (
                        briefData.criticalAlerts.map((a, idx) => (
                          <li key={idx} style={{ marginBottom: '6px', display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                            <span style={{ color: 'var(--danger)', fontWeight: 'bold' }}>•</span>
                            <span>{a}</span>
                          </li>
                        ))
                      ) : (
                        <li style={{ color: 'var(--text-muted)' }}>No urgent safety issues detected.</li>
                      )}
                    </ul>
                  </div>

                  <div style={{ background: 'var(--bg-card)', padding: '14px', borderRadius: '8px', border: '1px solid rgba(99,102,241,0.25)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                      <span style={{ color: 'var(--accent)', fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase' }}>
                        🏢 Department Highlights
                      </span>
                    </div>
                    <ul id="aiBriefDeptsList" style={{ listStyle: 'none', padding: 0, margin: 0, fontSize: '0.83rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                      {(briefData.departmentHighlights || []).map((d, idx) => (
                        <li key={idx} style={{ marginBottom: '6px', display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                          <span style={{ color: 'var(--accent)', fontWeight: 'bold' }}>•</span>
                          <span>{d}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div style={{ background: 'var(--bg-card)', padding: '14px', borderRadius: '8px', border: '1px solid rgba(16,185,129,0.25)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                      <span style={{ color: 'var(--success)', fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase' }}>
                        👥 Workforce &amp; Leadership
                      </span>
                    </div>
                    <p id="aiBriefStaffingText" style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>
                      {briefData.staffingSummary || 'Workforce attendance stable.'}
                    </p>
                  </div>
                </div>

                <div style={{ background: 'rgba(245,158,11,0.07)', border: '1px solid rgba(245,158,11,0.25)', borderRadius: '8px', padding: '12px 16px' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.3px', display: 'block', marginBottom: '6px' }}>
                    Recommended Administrator Actions:
                  </span>
                  <ul id="aiBriefActionsList" style={{ margin: 0, paddingLeft: '18px', fontSize: '0.83rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                    {(briefData.recommendedActions || []).map((act, idx) => (
                      <li key={idx} style={{ marginBottom: '4px' }}>
                        {act}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>

          <div className="filter-row" style={{ marginBottom: '16px', justifyContent: 'flex-end' }}>
            <select
              id="overviewFiltDept"
              value={overviewFiltDept}
              onChange={(e) => {
                const v = e.target.value;
                overviewFiltDeptRef.current = v;
                setOverviewFiltDept(v);
                loadStats(v);
              }}
            >
              <option value="">All Departments</option>
              {allDepts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="stats-grid">
            <StatCard
              title="Global Total"
              value={overviewStats.total}
              valueId="aStatTotal"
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
              value={overviewStats.pending}
              valueId="aStatPending"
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
              value={overviewStats.inProgress}
              valueId="aStatInProgress"
              iconColor="blue"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                </svg>
              }
            />
            <StatCard
              title="Resolved"
              value={overviewStats.resolved}
              valueId="aStatResolved"
              iconColor="green"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              }
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px' }}>
            <div className="table-container">
              <div className="table-header">
                <span className="table-header-title">Complaints by Department</span>
              </div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Department</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody id="deptStatsBody">
                  {deptStatsRows.map(([name, count]) => (
                    <tr key={name}>
                      <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{name}</td>
                      <td style={{ fontWeight: 700, color: 'var(--accent)' }}>{count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="table-container">
              <div className="table-header">
                <span className="table-header-title">Hotspots by Block</span>
              </div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Block</th>
                    <th>Issues</th>
                  </tr>
                </thead>
                <tbody id="blockStatsBody">
                  {blockStatsRows.map(([name, count]) => (
                    <tr key={name}>
                      <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{name}</td>
                      <td style={{ fontWeight: 700, color: 'var(--accent)' }}>{count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* TAB: COMPLAINTS */}
      {activeTab === 'complaints' && (
        <section id="tab-complaints" className="tab-pane active">
          <div className="filter-row">
            <select id="filtDept" value={filtDept} onChange={(e) => setFiltDept(e.target.value)}>
              <option value="">All Departments</option>
              {allDepts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <select id="filtStatus" value={filtStatus} onChange={(e) => setFiltStatus(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Closed">Closed</option>
            </select>
            <button
              className="btn-ghost"
              type="button"
              onClick={loadComplaintTriageAdmin}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', padding: '8px 14px' }}
            >
              <span className="ai-sparkle-icon">✨</span> AI Safety Triage
            </button>
          </div>

          {radarInfo.visible && (
            <div
              id="aiSafetyRadarCard"
              style={{
                marginBottom: '18px',
                padding: '12px 16px',
                borderRadius: '8px',
                background: 'rgba(239,68,68,0.08)',
                border: '1px solid rgba(239,68,68,0.25)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '10px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '1.15rem' }}>🚨</span>
                <div>
                  <span style={{ fontWeight: 700, color: 'var(--danger)', fontSize: '0.86rem' }} id="aiRadarTitle">
                    🚨 {radarInfo.hazardCount} Safety Hazard Ticket{radarInfo.hazardCount > 1 ? 's' : ''} Flagged
                  </span>
                  <p style={{ margin: '2px 0 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }} id="aiRadarSubtitle">
                    {radarInfo.escalationCount} ticket(s) contain potential safety hazards (sparks, smoke, or water risks).
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  className="btn-ghost"
                  id="btnFilterHazards"
                  type="button"
                  onClick={() => setFilterOnlyHazardsMode(true)}
                  style={{ padding: '6px 12px', fontSize: '0.8rem', borderColor: 'rgba(239,68,68,0.3)', color: 'var(--danger)' }}
                >
                  Show Flagged Only
                </button>
                <button
                  className="btn-ghost"
                  type="button"
                  onClick={() => setFilterOnlyHazardsMode(false)}
                  style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                >
                  Show All
                </button>
              </div>
            </div>
          )}

          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Title &amp; Location</th>
                  <th>Dept</th>
                  <th>Status</th>
                  <th>Urgency &amp; AI Triage</th>
                  <th>Submitted</th>
                </tr>
              </thead>
              <tbody id="globalComplaintsBody">
                {visibleComplaints.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '32px' }}>
                      No complaints found.
                    </td>
                  </tr>
                ) : (
                  visibleComplaints.map((c) => {
                    const locText = c.location_desc || `Loc ID: ${c.location_id}`;
                    const tr = triageMap[String(c.id || c._id)];
                    return (
                      <tr key={c.id}>
                        <td style={{ fontWeight: 600, color: 'var(--accent)' }}>#CF-{c.id}</td>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>
                            {c.title}
                            {c.upvote_count > 0 && (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '3px',
                                  fontSize: '0.72rem',
                                  background: 'var(--accent-light)',
                                  color: 'var(--accent)',
                                  padding: '2px 8px',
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
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{locText}</div>
                        </td>
                        <td style={{ color: 'var(--text-secondary)' }}>{c.category || 'Unassigned'}</td>
                        <td>
                          <StatusBadge status={c.status} />
                        </td>
                        <td>
                          {tr && tr.isSafetyHazard ? (
                            <div>
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  padding: '2px 8px',
                                  borderRadius: '4px',
                                  background: 'rgba(239,68,68,0.18)',
                                  color: 'var(--danger)',
                                  fontWeight: 700,
                                  fontSize: '0.75rem'
                                }}
                              >
                                ⚡ {tr.hazardType || 'Safety Hazard'}
                              </span>
                              {tr.requiresEscalation && (
                                <div style={{ marginTop: '4px' }}>
                                  <button
                                    className="action-btn danger"
                                    type="button"
                                    style={{ padding: '2px 6px', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                                    onClick={() => escalateComplaintUrgency(c.id, tr.hazardType)}
                                  >
                                    ⚡ Escalate to High
                                  </button>
                                </div>
                              )}
                            </div>
                          ) : (
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                              {c.urgency || 'Medium'}
                            </span>
                          )}
                        </td>
                        <td style={{ color: 'var(--text-secondary)' }}>{formatDate(c.created_at || c.createdAt)}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB: DEPARTMENTS */}
      {activeTab === 'departments' && (
        <section id="tab-departments" className="tab-pane active">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>Manage Departments</h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '2px' }}>Add departments and assign heads.</p>
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                className="btn-ghost"
                type="button"
                onClick={() => {
                  setDeptFormErrors({});
                  setAddDeptOpen(true);
                }}
              >
                + Add Dept
              </button>
              <button
                className="btn-primary"
                type="button"
                onClick={() => {
                  setHeadFormErrors({});
                  setAddHeadOpen(true);
                }}
              >
                + Assign Head
              </button>
            </div>
          </div>
          <div id="deptsGrid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px' }}>
            {allDepts.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', padding: '24px', textAlign: 'center' }}>No departments yet.</p>
            ) : (
              allDepts.map((d) => {
                const head = deptHeads.find((u) => u.department_id == d.id);
                const totalComplaints = deptRawComplaints.filter(
                  (c) => c.category && c.category.toLowerCase() === d.category_tag.toLowerCase()
                ).length;
                const ini = d.name
                  .split(' ')
                  .map((w) => w[0])
                  .join('')
                  .substring(0, 2)
                  .toUpperCase();
                return (
                  <div
                    key={d.id}
                    style={{
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-light)',
                      borderRadius: '16px',
                      padding: '28px 22px',
                      display: 'flex',
                      flexDirection: 'column',
                      boxShadow: '0 8px 24px rgba(0,0,0,.15)',
                      transition: 'transform .2s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '20px' }}>
                      <div
                        style={{
                          width: '52px',
                          height: '52px',
                          borderRadius: '14px',
                          background: 'rgba(108,99,255,.12)',
                          border: '1px solid rgba(108,99,255,.25)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: '1.1rem',
                          color: 'var(--purple)',
                          flexShrink: 0
                        }}
                      >
                        {ini}
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '1rem', marginBottom: '5px' }}>
                          {d.name}
                        </div>
                        <span
                          style={{
                            background: 'rgba(255,255,255,.06)',
                            padding: '2px 10px',
                            borderRadius: '20px',
                            fontSize: '.7rem',
                            color: 'var(--text-secondary)',
                            fontWeight: 600,
                            letterSpacing: '.5px'
                          }}
                        >
                          {d.category_tag}
                        </span>
                      </div>
                    </div>
                    <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: '14px', marginBottom: '16px' }}>
                      <div style={{ fontSize: '.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '.5px', marginBottom: '6px' }}>
                        Department Head
                      </div>
                      {head ? (
                        <>
                          <span style={{ color: 'var(--green)', fontSize: '0.82rem', fontWeight: 600 }}>{head.name}</span>
                          <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '2px' }}>{head.email || ''}</div>
                        </>
                      ) : (
                        <span style={{ color: 'var(--yellow)', fontSize: '0.82rem', fontWeight: 600 }}>No Head Assigned</span>
                      )}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
                      <div style={{ fontSize: '.78rem', color: 'var(--text-muted)' }}>
                        <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>{totalComplaints}</span> issue
                        {totalComplaints !== 1 ? 's' : ''}
                      </div>
                      {!head ? (
                        <button
                          type="button"
                          onClick={() => {
                            setHeadFormErrors({});
                            setAddHeadOpen(true);
                          }}
                          style={{
                            background: 'rgba(108,99,255,.12)',
                            border: '1px solid rgba(108,99,255,.3)',
                            color: 'var(--purple-light)',
                            padding: '6px 14px',
                            borderRadius: '8px',
                            fontSize: '.78rem',
                            fontWeight: 600,
                            cursor: 'pointer'
                          }}
                        >
                          + Assign Head
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditHeadErrors({});
                            setEditHeadForm({
                              id: head.id,
                              name: head.name || '',
                              email: head.email || '',
                              phone: head.phone || '',
                              pass: ''
                            });
                            setEditHeadOpen(true);
                          }}
                          style={{
                            background: 'transparent',
                            border: '1px solid rgba(255,255,255,0.1)',
                            color: 'var(--text-secondary)',
                            padding: '6px 14px',
                            borderRadius: '8px',
                            fontSize: '.78rem',
                            fontWeight: 600,
                            cursor: 'pointer'
                          }}
                        >
                          Edit Head
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* TAB: LOCATIONS */}
      {activeTab === 'locations' && (
        <section id="tab-locations" className="tab-pane active">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>Manage Locations</h3>
            <button
              className="btn-primary"
              type="button"
              onClick={() => {
                setLocErrors({});
                setAddLocOpen(true);
              }}
            >
              + Add Location
            </button>
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Campus</th>
                  <th>Block</th>
                  <th>Floor</th>
                  <th>Room / Area</th>
                </tr>
              </thead>
              <tbody id="locationsBody">
                {locations.map((l, idx) => (
                  <tr key={l.id || idx}>
                    <td>{l.campus}</td>
                    <td>{l.block}</td>
                    <td>{l.floor}</td>
                    <td>{l.room_area}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ marginTop: '28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>Predictive Maintenance &amp; Infrastructure Risk Radar</span>
                  <span className="ai-pill-badge" style={{ margin: 0, fontSize: '0.7rem', padding: '3px 8px' }}>
                    ✨ Predictive AI
                  </span>
                </h3>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                  Identifies recurring failure patterns across blocks and recommends preventive servicing before major breakdowns occur.
                </p>
              </div>
              <button
                className="btn-ghost"
                type="button"
                onClick={loadInfrastructureRisksAdmin}
                style={{ fontSize: '0.82rem', padding: '6px 12px', cursor: 'pointer' }}
              >
                Refresh Risk Audit
              </button>
            </div>

            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Campus Location</th>
                    <th>Infrastructure Category</th>
                    <th>Incident Density</th>
                    <th>Empirical Risk Level</th>
                    <th>Evidence (Past Incidents)</th>
                    <th>Recommended Preventive Action</th>
                  </tr>
                </thead>
                <tbody id="adminInfraRisksBody">
                  {infraStatus === 'loading' ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px' }}>
                        Analyzing infrastructure risk clusters...
                      </td>
                    </tr>
                  ) : infraStatus === 'error' ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', color: 'var(--danger)', padding: '24px' }}>
                        Failed to load infrastructure risk assessment.
                      </td>
                    </tr>
                  ) : infraRisks.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px' }}>
                        No recurring infrastructure breakdown clusters detected across campus.
                      </td>
                    </tr>
                  ) : (
                    infraRisks.map((r, idx) => {
                      const riskClass =
                        r.riskLevel === 'High' ? 'status-reopened' : r.riskLevel === 'Medium' ? 'status-pending' : 'status-progress';
                      return (
                        <tr key={idx}>
                          <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{r.block}</td>
                          <td>
                            <span style={{ color: 'var(--accent)', fontWeight: 600 }}>{r.category}</span>
                          </td>
                          <td>
                            <strong>{r.incidentCount} tickets</strong>{' '}
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>({r.highUrgencyCount} high urgency)</span>
                          </td>
                          <td>
                            <StatusBadge status={`${r.riskLevel} (${r.estimatedRiskPct}% recurrence)`} classNameOverride={riskClass} />
                          </td>
                          <td style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', maxWidth: '240px', lineHeight: 1.4 }}>
                            {(r.evidence || []).map((e, i) => (
                              <React.Fragment key={i}>
                                • {e.title} ({e.date})
                                {i < r.evidence.length - 1 && <br />}
                              </React.Fragment>
                            ))}
                          </td>
                          <td style={{ fontSize: '0.82rem', color: 'var(--text-primary)' }}>{r.recommendedAction}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '8px', fontStyle: 'italic' }}>
              * Note: Risk indicators are empirical estimates derived from historical ticket clusters and recurrence patterns. They do not constitute guaranteed mechanical failures.
            </p>
          </div>
        </section>
      )}

      {/* TAB: USERS */}
      {activeTab === 'users' && (
        <section id="tab-users" className="tab-pane active">
          <div className="filter-row" style={{ marginBottom: '20px' }}>
            <select
              id="userFiltRole"
              value={userFiltRole}
              onChange={(e) => {
                const v = e.target.value;
                userFiltRoleRef.current = v;
                setUserFiltRole(v);
                loadUsers(v);
              }}
            >
              <option value="">All Roles</option>
              <option value="student">Students</option>
              <option value="dept_head">Dept Heads</option>
              <option value="admin">Admins</option>
            </select>
          </div>
          <div id="usersGrid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '16px' }}>
            {users.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', padding: '24px', textAlign: 'center' }}>No users found.</p>
            ) : (
              users.map((u) => {
                const d = u.department_id ? allDepts.find((x) => x.id == u.department_id) : null;
                const deptName = d ? d.name : '';
                const ini = (u.name || 'US')
                  .split(' ')
                  .map((w) => w[0])
                  .join('')
                  .substring(0, 2)
                  .toUpperCase();
                const isActive = u.is_active;
                const roleColor =
                  u.role === 'admin' ? '#00d4ff' : u.role === 'dept_head' ? 'var(--yellow)' : 'var(--purple-light)';
                const roleLabel = u.role === 'dept_head' ? 'Dept Head' : u.role.charAt(0).toUpperCase() + u.role.slice(1);

                return (
                  <div
                    key={u.id}
                    style={{
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-light)',
                      borderRadius: '16px',
                      padding: '28px 22px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      textAlign: 'center',
                      boxShadow: '0 8px 24px rgba(0,0,0,.15)',
                      position: 'relative',
                      transition: 'transform .2s ease'
                    }}
                  >
                    <div style={{ position: 'absolute', top: '14px', right: '14px' }}>
                      <span
                        style={{
                          background: isActive ? 'rgba(0,229,160,.1)' : 'rgba(255,92,122,.1)',
                          color: isActive ? 'var(--green)' : 'var(--red)',
                          padding: '3px 10px',
                          borderRadius: '20px',
                          fontSize: '.68rem',
                          fontWeight: 700,
                          letterSpacing: '.5px'
                        }}
                      >
                        {isActive ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </div>
                    <div
                      style={{
                        width: '78px',
                        height: '78px',
                        borderRadius: '50%',
                        background: 'rgba(108,99,255,.1)',
                        border: '2px solid rgba(108,99,255,.2)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700,
                        fontSize: '1.7rem',
                        color: 'var(--purple)',
                        marginTop: '10px',
                        marginBottom: '16px'
                      }}
                    >
                      {ini}
                    </div>
                    <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '1.05rem', marginBottom: '4px' }}>
                      {u.name}
                    </div>
                    <div style={{ fontSize: '.78rem', color: 'var(--text-muted)', marginBottom: '12px' }}>{u.email}</div>
                    <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap', justifyContent: 'center' }}>
                      <span
                        style={{
                          background: 'rgba(255,255,255,.05)',
                          color: roleColor,
                          padding: '3px 12px',
                          borderRadius: '20px',
                          fontSize: '.72rem',
                          fontWeight: 700,
                          letterSpacing: '.5px'
                        }}
                      >
                        {roleLabel}
                      </span>
                      {deptName && (
                        <span
                          style={{
                            background: 'rgba(255,255,255,.05)',
                            color: 'var(--text-secondary)',
                            padding: '3px 12px',
                            borderRadius: '20px',
                            fontSize: '.72rem'
                          }}
                        >
                          {deptName}
                        </span>
                      )}
                    </div>
                    {u.role !== 'admin' ? (
                      <div style={{ display: 'flex', width: '100%', gap: '8px' }}>
                        {isActive ? (
                          <button
                            type="button"
                            onClick={() => toggleUserStatus(u.id, false)}
                            style={{
                              flex: 1,
                              padding: '9px',
                              fontSize: '.8rem',
                              background: 'rgba(255,92,122,.08)',
                              border: '1px solid rgba(255,92,122,.2)',
                              color: 'var(--red)',
                              borderRadius: '8px',
                              cursor: 'pointer',
                              fontWeight: 600,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px'
                            }}
                          >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                              <circle cx="12" cy="12" r="10" />
                              <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
                            </svg>
                            Deactivate
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => toggleUserStatus(u.id, true)}
                            style={{
                              flex: 1,
                              padding: '9px',
                              fontSize: '.8rem',
                              background: 'rgba(0,229,160,.08)',
                              border: '1px solid rgba(0,229,160,.2)',
                              color: 'var(--green)',
                              borderRadius: '8px',
                              cursor: 'pointer',
                              fontWeight: 600,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px'
                            }}
                          >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                              <polyline points="22 4 12 14.01 9 11.01" />
                            </svg>
                            Activate
                          </button>
                        )}
                      </div>
                    ) : (
                      <div
                        style={{
                          fontSize: '.78rem',
                          color: 'var(--text-muted)',
                          background: 'rgba(255,255,255,.03)',
                          padding: '8px 16px',
                          borderRadius: '8px',
                          width: '100%'
                        }}
                      >
                        System Administrator
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* TAB: HEAD ATTENDANCE */}
      {activeTab === 'head-attendance' && (
        <section id="tab-head-attendance" className="tab-pane active">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                Department Head Attendance Analytics
              </h3>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: '3px' }}>
                Monitor, analyze, and audit daily attendance, shift punctuality, and geofence compliance of Department Heads.
              </p>
            </div>
            <div>
              <button className="btn-primary" type="button" onClick={exportHeadAttendanceReport} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                Export Report
              </button>
            </div>
          </div>

          <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', marginBottom: '24px' }}>
            <StatCard
              title="Total Dept Heads"
              value={headAttendanceComputed.totalHeads}
              valueId="adminHeadTotalHeads"
              iconColor="indigo"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              }
            />
            <StatCard
              title="Present Today"
              value={`${headAttendanceComputed.presentCount} / ${headAttendanceComputed.totalHeads}`}
              valueId="adminHeadPresentToday"
              iconColor="green"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              }
            />
            <StatCard
              title="On-Time Rate"
              value={`${headAttendanceComputed.rate}%`}
              valueId="adminHeadOnTimeRate"
              iconColor="blue"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              }
            />
            <StatCard
              title="Late / Absent Today"
              value={`${headAttendanceComputed.lateCount} Late · ${headAttendanceComputed.absentCount} Absent`}
              valueId="adminHeadLateCount"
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

          <div className="filter-row" style={{ marginBottom: '18px', flexWrap: 'wrap', gap: '12px' }}>
            <select
              id="adminHeadDeptFilter"
              value={adminHeadDeptFilter}
              onChange={(e) => setAdminHeadDeptFilter(e.target.value)}
              style={{ minWidth: '180px' }}
            >
              <option value="">All Departments</option>
              {allDepts.map((d) => (
                <option key={d.id || d._id} value={d.id || d._id}>
                  {d.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              id="adminHeadDateFilter"
              value={adminHeadDateFilter}
              onChange={(e) => setAdminHeadDateFilter(e.target.value)}
              style={{ maxWidth: '180px' }}
            />
            <select
              id="adminHeadStatusFilter"
              value={adminHeadStatusFilter}
              onChange={(e) => setAdminHeadStatusFilter(e.target.value)}
              style={{ minWidth: '150px' }}
            >
              <option value="">All Statuses</option>
              <option value="Present">Present (On Time)</option>
              <option value="Late">Late Arrival</option>
              <option value="Early Departure">Early Departure</option>
              <option value="Absent">Not Clocked In (Absent)</option>
            </select>
            <input
              type="text"
              id="adminHeadSearchInput"
              placeholder="Search head by name or email..."
              value={adminHeadSearchInput}
              onChange={(e) => setAdminHeadSearchInput(e.target.value)}
              style={{
                flex: 1,
                minWidth: '200px',
                background: '#1a1a2e',
                border: '1px solid rgba(99,102,241,0.25)',
                color: '#f1f5f9',
                borderRadius: '8px',
                padding: '8px 14px',
                fontSize: '0.85rem',
                outline: 'none'
              }}
            />
            <button
              className="btn-ghost"
              type="button"
              onClick={() => {
                setAdminHeadDeptFilter('');
                setAdminHeadDateFilter(new Date().toISOString().split('T')[0]);
                setAdminHeadStatusFilter('');
                setAdminHeadSearchInput('');
              }}
              style={{ padding: '8px 14px', fontSize: '0.82rem' }}
            >
              Reset
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="16" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12.01" y2="8" />
            </svg>
            <span>Attendance logs verify campus coordinates against Chitkara University (30.5094° N, 76.6566° E, 500m geofence radius).</span>
          </div>

          <div id="adminAttAnomalyContainer" style={{ marginBottom: '20px', background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '1.1rem' }}>📍</span>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                  AI Geofence &amp; Attendance Anomaly Radar
                </h4>
                {attAnomalies.count > 0 && (
                  <span id="adminAttAnomalyBadge" className="nav-badge" style={{ position: 'static', margin: 0, background: '#f59e0b', color: '#0f172a', display: 'inline-flex' }}>
                    {attAnomalies.count}
                  </span>
                )}
              </div>
              <button
                id="btnReauditAttendance"
                type="button"
                className={`btn-reaudit-logs btn-reaudit-vouchers${
                  attAuditBtnState === 'auditing' ? ' is-auditing' : attAuditBtnState === 'audited' ? ' is-audited' : ''
                }`}
                onClick={loadAttendanceAnomaliesAdmin}
              >
                {attAuditBtnState === 'audited' ? (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                ) : (
                  <svg className="reaudit-spin-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
                  </svg>
                )}
                <span>{attAuditBtnState === 'auditing' ? 'Auditing...' : attAuditBtnState === 'audited' ? 'Audited' : 'Re-audit Logs'}</span>
              </button>
            </div>
            <div
              id="adminAttAnomalyList"
              style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', opacity: attAuditBtnState === 'auditing' ? 0.6 : 1 }}
            >
              {attAnomalies.status === 'loading' ? (
                'Loading attendance verification scans...'
              ) : attAnomalies.status === 'error' ? (
                <span style={{ color: 'var(--text-muted)' }}>Attendance scans currently unavailable.</span>
              ) : attAnomalies.status === 'clean' ? (
                <span style={{ color: 'var(--success)' }}>
                  ✓ All recent clock-in records are verified within campus geofence (500m) with standard shift durations.
                </span>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {attAnomalies.items.map((a, idx) => (
                    <div
                      key={idx}
                      style={{
                        background: 'rgba(255,255,255,0.03)',
                        border: '1px solid var(--border-color)',
                        borderLeft: `3px solid ${a.severity === 'High' ? 'var(--danger)' : '#f59e0b'}`,
                        padding: '10px 12px',
                        borderRadius: '6px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: '10px'
                      }}
                    >
                      <div>
                        <strong style={{ color: 'var(--text-primary)' }}>{a.name}</strong>{' '}
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          ({a.dept} • {a.date})
                        </span>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '3px' }}>{a.details}</div>
                      </div>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          color: a.severity === 'High' ? 'var(--danger)' : '#f59e0b',
                          textTransform: 'uppercase'
                        }}
                      >
                        {a.anomalyType}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Department Head</th>
                  <th>Department</th>
                  <th>Date</th>
                  <th>Punch In</th>
                  <th>Punch Out</th>
                  <th>Hours Worked</th>
                  <th>Punctuality / Status</th>
                  <th>Geofence Audit</th>
                </tr>
              </thead>
              <tbody id="adminHeadAttendanceTableBody" ref={headAttTableBodyRef}>
                {headAttError ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', color: 'var(--danger)', padding: '32px' }}>
                      Failed to load Department Head attendance analytics.
                    </td>
                  </tr>
                ) : headAttendanceComputed.rows.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '32px' }}>
                      No attendance records found matching filters.
                    </td>
                  </tr>
                ) : (
                  headAttendanceComputed.rows.map((r, idx) => {
                    let badgeClass = 'status-closed';
                    let displayStatus = 'Present';
                    if (r.isAbsent || r.status === 'Absent') {
                      badgeClass = 'status-reopened';
                      displayStatus = 'Absent';
                    } else if (r.status === 'Late_1') {
                      badgeClass = 'status-pending';
                      displayStatus = 'Slightly Late';
                    } else if (r.status === 'Late_2' || r.status === 'Late') {
                      badgeClass = 'status-reopened';
                      displayStatus = 'Late Arrival';
                    } else if (r.status === 'Early Departure') {
                      badgeClass = 'status-pending';
                      displayStatus = 'Early Departure';
                    }
                    return (
                      <tr key={idx}>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{r.headName}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{r.headEmail}</div>
                        </td>
                        <td>
                          <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{r.deptName}</span>
                        </td>
                        <td>{r.date}</td>
                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{r.clock_in}</td>
                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{r.clock_out}</td>
                        <td>{r.working_hours}</td>
                        <td>
                          <StatusBadge status={displayStatus} classNameOverride={badgeClass} />
                        </td>
                        <td>
                          {r.lat && r.lng ? (
                            <span
                              style={{ fontSize: '0.78rem', color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '4px' }}
                              title={`Geofence verified at ${r.lat}, ${r.lng}`}
                            >
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                                <polyline points="22 4 12 14.01 9 11.01" />
                              </svg>
                              Campus Ground
                            </span>
                          ) : (
                            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>—</span>
                          )}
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

      {/* TAB: HEAD LEAVES */}
      {activeTab === 'head-leaves' && (
        <section id="tab-head-leaves" className="tab-pane active">
          <div style={{ marginBottom: '20px' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              Department Head Leave Management
            </h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: '3px' }}>
              Review, approve, or reject leave requests submitted by Department Heads across all campus divisions.
            </p>
          </div>

          <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', marginBottom: '24px' }}>
            <StatCard
              title="Total Requests"
              value={headLeavesStats.total}
              valueId="adminLeaveTotal"
              iconColor="indigo"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
              }
            />
            <StatCard
              title="Pending Approval"
              value={headLeavesStats.pending}
              valueId="adminLeavePending"
              iconColor="yellow"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              }
            />
            <StatCard
              title="Approved"
              value={headLeavesStats.approved}
              valueId="adminLeaveApproved"
              iconColor="green"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              }
            />
            <StatCard
              title="Rejected"
              value={headLeavesStats.rejected}
              valueId="adminLeaveRejected"
              iconColor=""
              iconBoxStyle={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="15" y1="9" x2="9" y2="15" />
                  <line x1="9" y1="9" x2="15" y2="15" />
                </svg>
              }
            />
          </div>

          <div className="filter-row" style={{ marginBottom: '18px', flexWrap: 'wrap', gap: '12px' }}>
            <select
              id="adminLeaveDeptFilter"
              value={adminLeaveDeptFilter}
              onChange={(e) => setAdminLeaveDeptFilter(e.target.value)}
              style={{ minWidth: '180px' }}
            >
              <option value="">All Departments</option>
              {allDepts.map((d) => (
                <option key={d.id || d._id} value={d.id || d._id}>
                  {d.name}
                </option>
              ))}
            </select>
            <select
              id="adminLeaveStatusFilter"
              value={adminLeaveStatusFilter}
              onChange={(e) => setAdminLeaveStatusFilter(e.target.value)}
              style={{ minWidth: '150px' }}
            >
              <option value="">All Statuses</option>
              <option value="Pending">Pending Review</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>
            <input
              type="text"
              id="adminLeaveSearchInput"
              placeholder="Search by head name, email or reason..."
              value={adminLeaveSearchInput}
              onChange={(e) => setAdminLeaveSearchInput(e.target.value)}
              style={{
                flex: 1,
                minWidth: '200px',
                background: '#1a1a2e',
                border: '1px solid rgba(99,102,241,0.25)',
                color: '#f1f5f9',
                borderRadius: '8px',
                padding: '8px 14px',
                fontSize: '0.85rem',
                outline: 'none'
              }}
            />
            <button
              className="btn-ghost"
              type="button"
              onClick={() => {
                setAdminLeaveDeptFilter('');
                setAdminLeaveStatusFilter('');
                setAdminLeaveSearchInput('');
              }}
              style={{ padding: '8px 14px', fontSize: '0.82rem' }}
            >
              Reset
            </button>
          </div>

          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Department Head</th>
                  <th>Department</th>
                  <th>Leave Type</th>
                  <th>Dates &amp; Duration</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>AI Staffing Risk</th>
                  <th>Review Info</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody id="adminHeadLeavesBody">
                {headLeavesError ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: 'center', color: 'var(--danger)', padding: '32px' }}>
                      Failed to load Department Head leave requests.
                    </td>
                  </tr>
                ) : filteredHeadLeaves.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '32px' }}>
                      No Department Head leave requests found.
                    </td>
                  </tr>
                ) : (
                  filteredHeadLeaves.map((l, idx) => {
                    const headName = l.employee_name || l.employee_id?.name || 'Dept Head';
                    const headEmail = l.employee_id?.email || '';
                    let deptName = '—';
                    if (l.department_id && typeof l.department_id === 'object') {
                      deptName = l.department_id.name;
                    } else {
                      const d = allDepts.find((dep) => String(dep.id || dep._id) === String(l.department_id));
                      if (d) deptName = d.name;
                    }
                    let daysCount = null;
                    if (l.from_date && l.to_date) {
                      const from = new Date(l.from_date);
                      const to = new Date(l.to_date);
                      daysCount = Math.round(Math.abs((to - from) / (24 * 60 * 60 * 1000))) + 1;
                    }
                    const statusClass =
                      l.status === 'Approved' ? 'status-closed' : l.status === 'Rejected' ? 'status-reopened' : 'status-pending';

                    return (
                      <tr key={l.id || idx}>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{headName}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{headEmail}</div>
                        </td>
                        <td>
                          <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{deptName}</span>
                        </td>
                        <td>
                          <span style={{ fontWeight: 600, color: 'var(--accent)' }}>{l.leave_type}</span>
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          {l.from_date} → {l.to_date}
                          {daysCount !== null && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                              {' '}
                              ({daysCount} day{daysCount > 1 ? 's' : ''})
                            </span>
                          )}
                        </td>
                        <td style={{ maxWidth: '200px', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>{l.reason}</td>
                        <td>
                          <StatusBadge status={l.status} classNameOverride={statusClass} />
                        </td>
                        <td>
                          {l.status === 'Pending' ? (
                            <button
                              className="ai-pill-btn"
                              type="button"
                              onClick={() => openLeaveAdvisorModal(l.id)}
                              style={{ fontSize: '0.72rem', padding: '3px 8px', borderColor: 'rgba(99,102,241,0.4)', color: 'var(--accent)', cursor: 'pointer' }}
                            >
                              ✨ Check Risk
                            </button>
                          ) : (
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>—</span>
                          )}
                        </td>
                        <td>
                          {l.reviewed_by ? (
                            <>
                              <div>
                                <strong style={{ color: 'var(--text-primary)' }}>{l.reviewed_by}</strong>
                              </div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                {l.reviewed_at ? new Date(l.reviewed_at).toLocaleDateString() : ''}
                              </div>
                            </>
                          ) : l.status === 'Pending' ? (
                            <span style={{ fontSize: '0.78rem', color: 'var(--warning)', fontWeight: 500 }}>Action Required</span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>
                          {l.status === 'Pending' ? (
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <button
                                className="action-btn"
                                type="button"
                                style={{ color: 'var(--success)', borderColor: 'rgba(16,185,129,0.3)', fontWeight: 600 }}
                                onClick={() => reviewHeadLeaveAdmin(l.id, 'Approved')}
                              >
                                Approve
                              </button>
                              <button
                                className="action-btn danger"
                                type="button"
                                style={{ fontWeight: 600 }}
                                onClick={() => reviewHeadLeaveAdmin(l.id, 'Rejected')}
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{l.status}</span>
                          )}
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

      {/* TAB: HEAD PAYSLIPS */}
      {activeTab === 'head-payslips' && (
        <section id="tab-head-payslips" className="tab-pane active">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                Department Head Payslip Management
              </h3>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: '3px' }}>
                Issue, manage, and audit monthly salary payslips for all Department Heads.
              </p>
            </div>
            <div>
              <button className="btn-primary" type="button" onClick={openAdminHeadPayslipModal} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                + Issue Head Payslip
              </button>
            </div>
          </div>

          <div
            id="adminPayrollAnomalyContainer"
            style={{
              marginBottom: '24px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-lg)',
              padding: '20px 24px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: 'var(--radius)',
                    background: 'var(--accent-light)',
                    color: 'var(--accent)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                </div>
                <div>
                  <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 2px' }}>
                    Payroll &amp; Voucher Integrity Audit
                  </h4>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>AI-verified compensation baseline check</span>
                </div>
                {payrollAudit.count > 0 && (
                  <span id="adminPayrollAnomalyBadge" className="nav-badge" style={{ position: 'static', margin: 0, background: 'var(--accent)', color: '#fff', display: 'inline-flex' }}>
                    {payrollAudit.count}
                  </span>
                )}
              </div>
              <button
                id="btnReauditPayroll"
                type="button"
                className={`btn-reaudit-vouchers${
                  payrollBtnState === 'auditing' ? ' is-auditing' : payrollBtnState === 'audited' ? ' is-audited' : ''
                }`}
                onClick={loadPayrollAnomaliesAdmin}
              >
                {payrollBtnState === 'audited' ? (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                ) : (
                  <svg className="reaudit-spin-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
                  </svg>
                )}
                <span>{payrollBtnState === 'auditing' ? 'Auditing...' : payrollBtnState === 'audited' ? 'Audited' : 'Re-audit Vouchers'}</span>
              </button>
            </div>
            <div
              id="adminPayrollAnomalyList"
              style={{
                fontSize: '0.83rem',
                color: 'var(--text-secondary)',
                padding: '10px 14px',
                background: 'var(--bg-surface-2)',
                borderRadius: 'var(--radius)',
                border: '1px solid var(--border)',
                opacity: payrollBtnState === 'auditing' ? 0.6 : 1
              }}
            >
              {payrollAudit.status === 'loading' ? (
                'Scanning payslip structures for anomalies and duplicate vouchers...'
              ) : payrollAudit.status === 'error' ? (
                <span style={{ color: 'var(--text-muted)' }}>Payroll integrity scan currently unavailable.</span>
              ) : payrollAudit.status === 'clean' ? (
                <span style={{ color: 'var(--success)' }}>
                  ✓ All {payrollAudit.totalVouchersAudited} Head payroll voucher(s) match approved compensation baselines with zero duplicate entries. Projected quarterly disbursements: ₹{Number(payrollAudit.projectedQuarterExpenditure).toLocaleString()}.
                </span>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {payrollAudit.anomalies.map((a, idx) => (
                    <div
                      key={idx}
                      style={{
                        background: 'rgba(255,255,255,0.03)',
                        border: '1px solid var(--border-color)',
                        borderLeft: `3px solid ${a.severity === 'High' ? 'var(--danger)' : '#f59e0b'}`,
                        padding: '10px 12px',
                        borderRadius: '6px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: '10px'
                      }}
                    >
                      <div>
                        <strong style={{ color: 'var(--text-primary)' }}>{a.name}</strong>{' '}
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>({a.period})</span>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '3px' }}>{a.explanation}</div>
                      </div>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          color: a.severity === 'High' ? 'var(--danger)' : '#f59e0b',
                          textTransform: 'uppercase'
                        }}
                      >
                        {a.type}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', marginBottom: '24px' }}>
            <StatCard
              title="Total Head Payslips"
              value={headPayslipsKpis.totalCount}
              valueId="adminHeadTotalPayslips"
              iconColor="indigo"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="12" y1="1" x2="12" y2="23" />
                  <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                </svg>
              }
            />
            <StatCard
              title="Total Disbursed"
              value={`₹${headPayslipsKpis.totalDisbursed.toLocaleString()}`}
              valueId="adminHeadTotalDisbursed"
              valueStyle={{ fontSize: '1.15rem' }}
              iconColor="green"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                </svg>
              }
            />
            <StatCard
              title="This Month Issued"
              value={`${headPayslipsKpis.thisMonthCount} Issued`}
              valueId="adminHeadMonthGenerated"
              iconColor="blue"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              }
            />
            <StatCard
              title="Avg. Net Salary"
              value={`₹${headPayslipsKpis.avgSalary.toLocaleString()}`}
              valueId="adminHeadAvgSalary"
              valueStyle={{ fontSize: '1.15rem' }}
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

          <div className="filter-row" style={{ marginBottom: '18px', flexWrap: 'wrap', gap: '12px' }}>
            <select
              id="adminHeadPsDeptFilter"
              value={adminHeadPsDeptFilter}
              onChange={(e) => setAdminHeadPsDeptFilter(e.target.value)}
              style={{ minWidth: '180px' }}
            >
              <option value="">All Departments</option>
              {allDepts.map((d) => (
                <option key={d.id || d._id} value={d.id || d._id}>
                  {d.name}
                </option>
              ))}
            </select>
            <select
              id="adminHeadPsMonthFilter"
              value={adminHeadPsMonthFilter}
              onChange={(e) => setAdminHeadPsMonthFilter(e.target.value)}
              style={{ minWidth: '130px' }}
            >
              <option value="">All Months</option>
              <option value="1">Jan</option>
              <option value="2">Feb</option>
              <option value="3">Mar</option>
              <option value="4">Apr</option>
              <option value="5">May</option>
              <option value="6">Jun</option>
              <option value="7">Jul</option>
              <option value="8">Aug</option>
              <option value="9">Sep</option>
              <option value="10">Oct</option>
              <option value="11">Nov</option>
              <option value="12">Dec</option>
            </select>
            <select
              id="adminHeadPsYearFilter"
              value={adminHeadPsYearFilter}
              onChange={(e) => setAdminHeadPsYearFilter(e.target.value)}
              style={{ minWidth: '120px' }}
            >
              <option value="">All Years</option>
              <option value="2026">2026</option>
              <option value="2025">2025</option>
            </select>
            <input
              type="text"
              id="adminHeadPsSearchInput"
              placeholder="Search by head name, email..."
              value={adminHeadPsSearchInput}
              onChange={(e) => setAdminHeadPsSearchInput(e.target.value)}
              style={{
                flex: 1,
                minWidth: '200px',
                background: '#1a1a2e',
                border: '1px solid rgba(99,102,241,0.25)',
                color: '#f1f5f9',
                borderRadius: '8px',
                padding: '8px 14px',
                fontSize: '0.85rem',
                outline: 'none'
              }}
            />
            <button
              className="btn-ghost"
              type="button"
              onClick={() => {
                setAdminHeadPsDeptFilter('');
                setAdminHeadPsMonthFilter('');
                setAdminHeadPsYearFilter('2026');
                setAdminHeadPsSearchInput('');
              }}
              style={{ padding: '8px 14px', fontSize: '0.82rem' }}
            >
              Reset
            </button>
          </div>

          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Department Head</th>
                  <th>Department</th>
                  <th>Period</th>
                  <th>Basic Salary</th>
                  <th>Allowances</th>
                  <th>Deductions</th>
                  <th>Net Salary</th>
                  <th>Issued By</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody id="adminHeadPayslipsTableBody">
                {headPayslipsError ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: 'center', color: 'var(--danger)', padding: '32px' }}>
                      Failed to load Department Head payslips.
                    </td>
                  </tr>
                ) : filteredHeadPayslips.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '32px' }}>
                      No Department Head payslips found matching filters.
                    </td>
                  </tr>
                ) : (
                  filteredHeadPayslips.map((s, idx) => {
                    const headName = s.employee_name || s.employee_id?.name || 'Dept Head';
                    const headEmail = s.employee_id?.email || '';
                    let deptName = '—';
                    if (s.department_id && typeof s.department_id === 'object') {
                      deptName = s.department_id.name;
                    } else {
                      const d = allDepts.find((dep) => String(dep.id || dep._id) === String(s.department_id));
                      if (d) deptName = d.name;
                    }
                    const period = `${MONTHS[s.month - 1] || s.month} ${s.year}`;

                    return (
                      <tr key={s.id || idx}>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{headName}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{headEmail}</div>
                        </td>
                        <td>
                          <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{deptName}</span>
                        </td>
                        <td>
                          <span style={{ fontWeight: 600, color: 'var(--accent)' }}>{period}</span>
                        </td>
                        <td>₹{Number(s.basic_salary).toLocaleString()}</td>
                        <td style={{ color: 'var(--success)' }}>+₹{Number(s.allowances || 0).toLocaleString()}</td>
                        <td style={{ color: 'var(--danger)' }}>-₹{Number(s.deductions || 0).toLocaleString()}</td>
                        <td style={{ fontWeight: 700, color: 'var(--accent)', fontSize: '0.95rem' }}>
                          ₹{Number(s.net_salary).toLocaleString()}
                        </td>
                        <td>
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{s.generated_by || 'Super Admin'}</span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button className="action-btn" type="button" onClick={() => printHeadPayslip(s)}>
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polyline points="8 17 12 21 16 17" />
                                <line x1="12" y1="12" x2="12" y2="21" />
                                <path d="M20.88 18.09A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.29" />
                              </svg>{' '}
                              Print
                            </button>
                            <button className="action-btn danger" type="button" onClick={() => deleteHeadPayslipAdmin(s.id)}>
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polyline points="3 6 5 6 21 6" />
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                              </svg>
                            </button>
                          </div>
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
    </DashboardLayout>
  );
}
