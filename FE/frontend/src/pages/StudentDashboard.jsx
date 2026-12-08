import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import StatCard from '../components/StatCard.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import Modal from '../components/Modal.jsx';
import { BASE_URL, apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useNotification } from '../context/NotificationContext.jsx';
import { formatDate } from '../utils/helpers.js';

const TAB_TITLES = {
  overview: 'Dashboard Overview',
  'new-complaint': 'Report an Issue',
  'my-complaints': 'My Complaints'
};

export default function StudentDashboard() {
  const navigate = useNavigate();
  const { currentUser, token, clearSession } = useAuth();
  const { showAlert } = useNotification();

  const [activeTab, setActiveTab] = useState('overview');
  const [locations, setLocations] = useState([]);
  const [myComplaints, setMyComplaints] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, inProgress: 0, resolved: 0 });

  // Report issue state
  const [reportStep, setReportStep] = useState('ai'); // 'ai' | 'form'
  const [aiInitialDesc, setAiInitialDesc] = useState('');
  const [aiIntakeError, setAiIntakeError] = useState('');
  const [aiIntakeLoading, setAiIntakeLoading] = useState(false);
  const [aiAutoFilled, setAiAutoFilled] = useState(false);

  const [cTitle, setCTitle] = useState('');
  const [cCategory, setCCategory] = useState('');
  const [cLocation, setCLocation] = useState('');
  const [cUrgency, setCUrgency] = useState('Medium');
  const [cDesc, setCDesc] = useState('');
  const [cPhoto, setCPhoto] = useState(null);
  const [rawOriginalDesc, setRawOriginalDesc] = useState('');
  const [showUndoAi, setShowUndoAi] = useState(false);

  const [formErrors, setFormErrors] = useState({});
  const [cError, setCError] = useState('');
  const [cSuccess, setCSuccess] = useState('');
  const [cSubmitText, setCSubmitText] = useState('Submit Complaint');
  const [cSubmitDisabled, setCSubmitDisabled] = useState(false);
  const [polishBtnText, setPolishBtnText] = useState('AI Polish & Structure');
  const [polishDisabled, setPolishDisabled] = useState(false);

  const locationSelectRef = useRef(null);
  const titleInputRef = useRef(null);
  const initialDescRef = useRef(null);
  const photoInputRef = useRef(null);

  // Quick-fix modal
  const [quickFixModal, setQuickFixModal] = useState({ open: false, title: '', steps: [] });
  const [pendingComplaintData, setPendingComplaintData] = useState(null);

  // Duplicate modal
  const [duplicateModal, setDuplicateModal] = useState({ open: false, complaint: null });

  // Confirm resolution modal
  const [confirmModal, setConfirmModal] = useState({ open: false, complaintId: null, showReopenReason: false, reason: '' });

  const loadLocations = useCallback(async () => {
    try {
      const locs = await apiFetch('/locations');
      setLocations(locs || []);
    } catch (err) {
      console.error('Failed to load locations', err);
    }
  }, []);

  const loadComplaintsAndStats = useCallback(async () => {
    if (!currentUser) return;
    try {
      const allComplaints = await apiFetch('/complaints');
      if (!allComplaints) return;

      const myRaw = allComplaints.filter((c) => String(c.user_id) === String(currentUser.id));

      let pending = 0;
      let inProgress = 0;
      let resolved = 0;
      myRaw.forEach((c) => {
        if (c.status === 'Pending') pending += 1;
        else if (c.status === 'In Progress') inProgress += 1;
        else if (c.status === 'Resolved' || c.status === 'Waiting Confirmation' || c.status === 'Closed') {
          resolved += 1;
        }
      });
      setStats({ total: myRaw.length, pending, inProgress, resolved });

      const resolvedList = myRaw.map((c) => {
        if (c.source === 'upvoted' && c.original_complaint_id) {
          const orig = allComplaints.find((oc) => String(oc.id) === String(c.original_complaint_id));
          if (orig) {
            return { ...orig, _is_upvoted_copy: true, created_at: c.created_at };
          }
        }
        return c;
      });
      resolvedList.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      setMyComplaints(resolvedList);
    } catch (err) {
      console.error('Failed to load complaints', err);
    }
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser || currentUser.role !== 'student') {
      navigate('/login', { replace: true });
      return;
    }
    loadLocations();
    loadComplaintsAndStats();
  }, [currentUser, navigate, loadLocations, loadComplaintsAndStats]);

  const handleLogout = () => {
    fetch(`${BASE_URL}/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    }).catch(() => {});
    clearSession();
    navigate('/login');
  };

  const resetReportIssueSteps = () => {
    setCTitle('');
    setCCategory('');
    setCLocation('');
    setCUrgency('Medium');
    setCDesc('');
    setCPhoto(null);
    if (photoInputRef.current) photoInputRef.current.value = '';
    setAiInitialDesc('');
    setAiIntakeError('');
    setAiAutoFilled(false);
    setShowUndoAi(false);
    setRawOriginalDesc('');
    setFormErrors({});
    setCError('');
    setReportStep('ai');
  };

  const handleAiIntakeSubmit = async () => {
    const text = aiInitialDesc.trim();
    if (text.length < 3) {
      setAiIntakeError('Please write a brief description of what is broken or malfunctioning.');
      initialDescRef.current?.focus();
      return;
    }
    setAiIntakeError('');
    setAiIntakeLoading(true);

    try {
      const res = await fetch(`${BASE_URL}/ai/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: text })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.title) setCTitle(data.title);
        if (data.category) {
          const validCats = ['Electrical', 'Water', 'Civil', 'IT', 'Cleaning', 'Security', 'Hostel'];
          const matched = validCats.find((c) => c.toLowerCase() === data.category.toLowerCase());
          if (matched) setCCategory(matched);
        }
        if (data.urgency) {
          const validUrgs = ['Low', 'Medium', 'High'];
          const matched = validUrgs.find((u) => u.toLowerCase() === data.urgency.toLowerCase());
          if (matched) setCUrgency(matched);
        }
        if (data.polishedDescription) {
          setCDesc(data.polishedDescription);
          setRawOriginalDesc(text);
          setShowUndoAi(true);
        }
        setCLocation('');
        setAiAutoFilled(true);
        setReportStep('form');
        setTimeout(() => locationSelectRef.current?.focus(), 150);
      } else {
        setAiIntakeError(data.message || 'Failed to analyze description. Try manual entry.');
      }
    } catch (err) {
      console.error('AI intake error:', err);
      setAiIntakeError('AI service temporarily unavailable. You can skip and fill manually.');
    } finally {
      setAiIntakeLoading(false);
    }
  };

  const skipToFullForm = () => {
    if (aiInitialDesc.trim()) setCDesc(aiInitialDesc.trim());
    setAiAutoFilled(false);
    setReportStep('form');
    setTimeout(() => titleInputRef.current?.focus(), 50);
  };

  const backToAiStarter = () => {
    setReportStep('ai');
    setTimeout(() => initialDescRef.current?.focus(), 50);
  };

  const polishComplaintDescription = async () => {
    const text = cDesc.trim();
    if (text.length < 3) {
      setCError('Please write a brief description or rough notes first before polishing.');
      return;
    }
    setCError('');
    setRawOriginalDesc(cDesc);
    setPolishDisabled(true);
    setPolishBtnText('Polishing with AI...');

    const locObj = locations.find((l) => String(l.id) === String(cLocation));
    const locationText = locObj
      ? `${locObj.campus} — ${locObj.block}, ${locObj.floor} (${locObj.room_area})`
      : '';

    try {
      const res = await fetch(`${BASE_URL}/ai/polish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: cTitle.trim(),
          description: text,
          category: cCategory,
          location: locationText
        })
      });
      const data = await res.json();
      if (res.ok && data.success && data.polishedText) {
        setCDesc(data.polishedText);
        setPolishBtnText('✓ Polished!');
        setShowUndoAi(true);
        setTimeout(() => {
          setPolishBtnText('AI Polish & Structure');
          setPolishDisabled(false);
        }, 2500);
      } else {
        setCError(data.message || 'Failed to polish description.');
        setPolishBtnText('AI Polish & Structure');
        setPolishDisabled(false);
      }
    } catch {
      setCError('AI service temporarily unavailable. You can still submit your manual description.');
      setPolishBtnText('AI Polish & Structure');
      setPolishDisabled(false);
    }
  };

  const undoAiPolish = () => {
    if (rawOriginalDesc) {
      setCDesc(rawOriginalDesc);
      setShowUndoAi(false);
    }
  };

  const executeComplaintSubmission = async (data) => {
    setCSubmitDisabled(true);
    setCSubmitText('Submitting...');
    try {
      const existing = await apiFetch(
        `/complaints?location_id=${data.location_id}&category=${encodeURIComponent(data.category)}`
      );
      const duplicate = (existing || []).find((c) => c.status !== 'Closed' && c.status !== 'Resolved');

      if (duplicate) {
        setDuplicateModal({ open: true, complaint: duplicate });
      } else {
        await apiFetch('/complaints', { method: 'POST', body: JSON.stringify(data) });
        setCSuccess('Complaint submitted! Redirecting...');
        resetReportIssueSteps();
        loadComplaintsAndStats();
        setTimeout(() => {
          setCSuccess('');
          setActiveTab('my-complaints');
        }, 1500);
      }
    } catch (err) {
      setCError(err.message);
    } finally {
      setCSubmitDisabled(false);
      setCSubmitText('Submit Complaint');
    }
  };

  const submitComplaint = async (e) => {
    e.preventDefault();
    setCError('');
    setCSuccess('');

    const errs = {};
    if (!cTitle.trim()) errs.cTitle = 'Complaint title is required.';
    if (!cCategory) errs.cCategory = 'Please select a category.';
    if (!cLocation) errs.cLocation = 'Please select a location.';
    if (!cDesc.trim()) errs.cDesc = 'Description is required.';
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setCSubmitDisabled(true);
    let locDesc = '';
    try {
      const loc = await apiFetch(`/locations/${cLocation}`);
      if (loc) locDesc = `${loc.block}, ${loc.room_area}`;
    } catch {
      // ignore
    }

    const data = {
      title: cTitle,
      category: cCategory,
      location_id: parseInt(cLocation, 10),
      location_desc: locDesc,
      urgency: cUrgency,
      description: cDesc,
      user_id: currentUser.id,
      user_name: currentUser.name,
      status: 'Pending',
      upvote_count: 0,
      created_at: new Date().toISOString()
    };

    setPendingComplaintData(data);
    setCSubmitText('Analyzing issue...');

    try {
      const qfRes = await fetch(`${BASE_URL}/ai/quick-fix`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: data.title,
          description: data.description,
          category: data.category
        })
      });
      const qfData = await qfRes.json();
      if (qfData.success && qfData.hasQuickFix && qfData.steps?.length > 0) {
        setQuickFixModal({
          open: true,
          title: qfData.title || 'Quick 30-Second Fix Available',
          steps: qfData.steps
        });
        setCSubmitDisabled(false);
        setCSubmitText('Submit Complaint');
        return;
      }
    } catch (qfErr) {
      console.warn('Quick-fix check skipped:', qfErr);
    }

    await executeComplaintSubmission(data);
  };

  const resolveSelfHelpSuccess = () => {
    setQuickFixModal({ open: false, title: '', steps: [] });
    resetReportIssueSteps();
    setReportStep('form');
    setCSuccess('🎉 Great job! You resolved the issue yourself and saved maintenance resources.');
    setTimeout(() => {
      setCSuccess('');
      resetReportIssueSteps();
    }, 4000);
  };

  const proceedWithTicketSubmission = async () => {
    setQuickFixModal({ open: false, title: '', steps: [] });
    if (pendingComplaintData) {
      await executeComplaintSubmission(pendingComplaintData);
    }
  };

  const handleUpvoteInstead = async () => {
    const dup = duplicateModal.complaint;
    if (!dup) return;
    try {
      const comp = await apiFetch(`/complaints/${dup.id}`);
      await apiFetch(`/complaints/${dup.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ upvote_count: (comp.upvote_count || 0) + 1 })
      });

      const upvotedData = { ...comp };
      delete upvotedData.id;
      upvotedData.original_complaint_id = comp.id;
      upvotedData.user_id = currentUser.id;
      upvotedData.source = 'upvoted';

      await apiFetch('/complaints', { method: 'POST', body: JSON.stringify(upvotedData) });

      setDuplicateModal({ open: false, complaint: null });
      resetReportIssueSteps();
      showAlert('Upvoted', 'Your upvote has been counted on the existing complaint. You can track it under My Complaints.');
      loadComplaintsAndStats();
      setActiveTab('my-complaints');
    } catch (err) {
      showAlert('Error', err.message);
    }
  };

  const submitConfirmation = async (isConfirmed) => {
    const { complaintId, reason } = confirmModal;
    if (!complaintId) return;
    if (!isConfirmed && !reason.trim()) {
      showAlert('Required', 'Please provide a reason for reopening the complaint.');
      return;
    }

    try {
      await apiFetch(`/complaints/${complaintId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: isConfirmed ? 'Closed' : 'Reopened',
          reopen_reason: isConfirmed ? null : reason
        })
      });
      setConfirmModal({ open: false, complaintId: null, showReopenReason: false, reason: '' });
      loadComplaintsAndStats();

      if (isConfirmed) {
        showAlert('Closed', 'Complaint closed successfully. Thank you for confirming!');
      } else {
        showAlert('Reopened', 'Complaint has been reopened. The department will be notified.');
      }
    } catch (err) {
      showAlert('Error', err.message);
    }
  };

  if (!currentUser || currentUser.role !== 'student') return null;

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
      id: 'new-complaint',
      label: 'Report Issue',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="16" />
          <line x1="8" y1="12" x2="16" y2="12" />
        </svg>
      )
    },
    {
      id: 'my-complaints',
      label: 'My Complaints',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
      )
    }
  ];

  const recentComplaints = myComplaints.slice(0, 5);

  return (
    <DashboardLayout
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      pageTitle={TAB_TITLES[activeTab] || 'Dashboard Overview'}
      userRoleLabel="Student"
      onLogout={handleLogout}
      topbarActions={
        <button className="btn-primary" type="button" onClick={() => setActiveTab('new-complaint')}>
          + New Complaint
        </button>
      }
      afterMain={
        <Modal
          open={confirmModal.open}
          title="Verify Resolution"
          subtitle="The maintenance team marked this issue as resolved. Is the problem fixed?"
          titleStyle={{ color: 'var(--success)' }}
          footer={
            <>
              {!confirmModal.showReopenReason ? (
                <>
                  <button
                    className="btn-ghost"
                    id="btnConfirmNo"
                    type="button"
                    onClick={() => setConfirmModal((prev) => ({ ...prev, showReopenReason: true }))}
                  >
                    No, reopen it
                  </button>
                  <button
                    className="btn-primary"
                    id="btnConfirmYes"
                    type="button"
                    style={{ background: 'var(--success)' }}
                    onClick={() => submitConfirmation(true)}
                  >
                    Yes, it&apos;s fixed ✓
                  </button>
                </>
              ) : (
                <button
                  className="btn-primary"
                  id="btnSubmitReopen"
                  type="button"
                  onClick={() => submitConfirmation(false)}
                >
                  Submit Feedback
                </button>
              )}
            </>
          }
        >
          {confirmModal.showReopenReason && (
            <div id="confirmReasonGroup" className="form-group" style={{ marginBottom: '20px' }}>
              <label htmlFor="confirmReason">Reason for reopening:</label>
              <textarea
                id="confirmReason"
                rows={3}
                placeholder="Explain why it's not fixed..."
                value={confirmModal.reason}
                onChange={(e) => setConfirmModal((prev) => ({ ...prev, reason: e.target.value }))}
              />
            </div>
          )}
        </Modal>
      }
    >
      {/* TAB: OVERVIEW */}
      {activeTab === 'overview' && (
        <section id="tab-overview" className="tab-pane active">
          <div className="stats-grid">
            <StatCard
              title="Total Reported"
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
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
              }
            />
            <StatCard
              title="Resolved"
              value={stats.resolved}
              valueId="statResolved"
              iconColor="green"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              }
            />
          </div>

          <div className="recent-section">
            <div className="section-header-row">
              <h3>Recent Complaints</h3>
              <a
                href="#"
                className="view-all"
                onClick={(e) => {
                  e.preventDefault();
                  setActiveTab('my-complaints');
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
                    <th>Title</th>
                    <th>Category</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody id="recentComplaintsBody">
                  {recentComplaints.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px' }}>
                        No complaints reported yet.
                      </td>
                    </tr>
                  ) : (
                    recentComplaints.map((c, idx) => (
                      <tr key={`${c.id}-${idx}`}>
                        <td>#CF-{c.id}</td>
                        <td style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{c.title}</td>
                        <td>{c.category}</td>
                        <td>
                          <StatusBadge status={c.status} />
                        </td>
                        <td>{formatDate(c.created_at)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* TAB: NEW COMPLAINT */}
      {activeTab === 'new-complaint' && (
        <section id="tab-new-complaint" className="tab-pane active">
          <div style={{ maxWidth: '720px', margin: '0 auto' }}>
            {reportStep === 'ai' && (
              <div id="aiPromptStep" className="ai-starter-card">
                <div className="ai-pill-badge">
                  <span className="ai-sparkle-icon">✨</span> AI-Powered Issue Reporter
                </div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px' }}>
                  Describe What&apos;s Broken
                </h3>
                <p className="form-desc" style={{ marginBottom: '18px' }}>
                  Explain the issue in simple words (Hindi, English, or rough notes). Our AI will automatically determine the title, category, urgency level, and prepare technician specifications.
                </p>

                <div className="form-group" style={{ marginBottom: '18px' }}>
                  <label htmlFor="aiInitialDesc" style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                    Detailed Description
                  </label>
                  <textarea
                    ref={initialDescRef}
                    id="aiInitialDesc"
                    rows={5}
                    placeholder="e.g. 'pc2 ke monitor me se smell burning ki aa rahi h and display nahi chalri' or 'projector blue screen in Lab 301'"
                    value={aiInitialDesc}
                    onChange={(e) => setAiInitialDesc(e.target.value)}
                  />
                </div>

                {aiIntakeError && (
                  <div id="aiIntakeError" className="form-error" style={{ marginBottom: '16px' }}>
                    {aiIntakeError}
                  </div>
                )}

                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-primary"
                    id="btnRunAiIntake"
                    disabled={aiIntakeLoading}
                    onClick={handleAiIntakeSubmit}
                    style={{ padding: '11px 24px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                  >
                    {aiIntakeLoading && (
                      <span id="aiIntakeSpinner" className="ai-spin-icon">
                        ⚡
                      </span>
                    )}
                    <span id="aiIntakeBtnText">
                      {aiIntakeLoading ? 'AI Analyzing Issue & Structuring Specs...' : '✨ Analyze & Auto-Fill Form'}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={skipToFullForm}
                    style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}
                  >
                    or Fill manually without AI →
                  </button>
                </div>
              </div>
            )}

            {reportStep === 'form' && (
              <div id="complaintFormCard" className="form-card">
                {aiAutoFilled && (
                  <div id="aiAutoFillNotice" className="ai-autofill-banner">
                    <span>
                      ✨ <strong>Form Auto-Filled by AI:</strong> Title, category, urgency &amp; tech specs prepared. Please select your <strong>Location</strong> below.
                    </span>
                    <button
                      type="button"
                      onClick={backToAiStarter}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#a5b4fc',
                        textDecoration: 'underline',
                        cursor: 'pointer',
                        fontSize: '0.82rem',
                        marginLeft: '10px'
                      }}
                    >
                      ← Re-describe with AI
                    </button>
                  </div>
                )}

                <h3>Report a New Issue</h3>
                <p className="form-desc">Provide details about the issue to help the maintenance team locate and fix it faster.</p>

                <form id="complaintForm" onSubmit={submitComplaint}>
                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="cTitle">Issue Title</label>
                      <input
                        ref={titleInputRef}
                        type="text"
                        id="cTitle"
                        className={formErrors.cTitle ? 'cf-input-error' : undefined}
                        placeholder="e.g. Fan not working in Lab 1"
                        required
                        value={cTitle}
                        onChange={(e) => setCTitle(e.target.value)}
                      />
                      {formErrors.cTitle && (
                        <span className="cf-field-error" style={{ display: 'block' }}>
                          {formErrors.cTitle}
                        </span>
                      )}
                    </div>
                    <div className="form-group">
                      <label htmlFor="cCategory">Category</label>
                      <select
                        id="cCategory"
                        className={formErrors.cCategory ? 'cf-input-error' : undefined}
                        required
                        value={cCategory}
                        onChange={(e) => setCCategory(e.target.value)}
                      >
                        <option value="" disabled>
                          Select a category
                        </option>
                        <option value="Electrical">Electrical</option>
                        <option value="Water">Plumbing &amp; Water</option>
                        <option value="Civil">Civil &amp; Infrastructure</option>
                        <option value="IT">IT &amp; Networking</option>
                        <option value="Cleaning">Cleaning &amp; Sanitation</option>
                        <option value="Security">Security &amp; Safety</option>
                        <option value="Hostel">Hostel Maintenance</option>
                      </select>
                      {formErrors.cCategory && (
                        <span className="cf-field-error" style={{ display: 'block' }}>
                          {formErrors.cCategory}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="cLocation">Location</label>
                      <select
                        ref={locationSelectRef}
                        id="cLocation"
                        className={formErrors.cLocation ? 'cf-input-error' : undefined}
                        required
                        value={cLocation}
                        onChange={(e) => setCLocation(e.target.value)}
                      >
                        <option value="" disabled>
                          Select specific location
                        </option>
                        {locations.map((loc) => (
                          <option key={loc.id} value={loc.id}>
                            {loc.campus} — {loc.block}, {loc.floor} ({loc.room_area})
                          </option>
                        ))}
                      </select>
                      {formErrors.cLocation && (
                        <span className="cf-field-error" style={{ display: 'block' }}>
                          {formErrors.cLocation}
                        </span>
                      )}
                    </div>
                    <div className="form-group">
                      <label htmlFor="cUrgency">Urgency</label>
                      <select id="cUrgency" value={cUrgency} onChange={(e) => setCUrgency(e.target.value)}>
                        <option value="Low">Low — Can wait a few days</option>
                        <option value="Medium">Medium — Needs attention soon</option>
                        <option value="High">High — Immediate hazard</option>
                      </select>
                    </div>
                  </div>

                  <div className="form-group" style={{ marginBottom: '18px' }}>
                    <label>Upload Picture (Optional)</label>
                    <input
                      ref={photoInputRef}
                      type="file"
                      id="cPhoto"
                      accept="image/*"
                      style={{ padding: '10px', cursor: 'pointer' }}
                      onChange={(e) => setCPhoto(e.target.files?.[0] || null)}
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: '18px' }}>
                    <div className="desc-header-row">
                      <label htmlFor="cDesc" style={{ marginBottom: 0 }}>
                        Detailed Description
                      </label>
                      <button
                        type="button"
                        className="btn-ai-magic"
                        id="btnPolishAi"
                        disabled={polishDisabled}
                        onClick={polishComplaintDescription}
                      >
                        <span className="ai-sparkle-icon">✨</span>
                        <span id="btnPolishText">{polishBtnText}</span>
                      </button>
                    </div>
                    <textarea
                      id="cDesc"
                      rows={5}
                      className={formErrors.cDesc ? 'cf-input-error' : undefined}
                      placeholder="Write the issue in your own words (e.g. 'pc 12 monitor flickering with burning smell' or 'projector no signal in Lab 301'). Click '✨ AI Polish' to format into technical specs."
                      required
                      value={cDesc}
                      onChange={(e) => setCDesc(e.target.value)}
                    />
                    {formErrors.cDesc && (
                      <span className="cf-field-error" style={{ display: 'block' }}>
                        {formErrors.cDesc}
                      </span>
                    )}
                    <div
                      id="aiPolishNote"
                      style={{
                        fontSize: '0.75rem',
                        color: 'var(--text-muted)',
                        marginTop: '5px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}
                    >
                      <span>
                        💡 Tip: Write rough notes, then click <strong>✨ AI Polish</strong> to structure with symptoms &amp; safety impact.
                      </span>
                      <span id="aiUndoContainer">
                        {showUndoAi && (
                          <button
                            type="button"
                            className="ai-undo-link"
                            style={{ background: 'none', border: 'none', padding: 0 }}
                            onClick={undoAiPolish}
                          >
                            (↺ Revert to raw notes)
                          </button>
                        )}
                      </span>
                    </div>
                  </div>

                  {cError && (
                    <div id="cError" className="form-error" style={{ marginBottom: '16px' }}>
                      {cError}
                    </div>
                  )}
                  {cSuccess && (
                    <div id="cSuccess" className="form-success" style={{ marginBottom: '16px' }}>
                      {cSuccess}
                    </div>
                  )}

                  <button type="submit" className="btn-primary" id="cSubmitBtn" disabled={cSubmitDisabled}>
                    {cSubmitText}
                  </button>
                </form>
              </div>
            )}

            {/* Quick-Fix Modal */}
            <Modal
              open={quickFixModal.open}
              maxWidth="520px"
              headerExtra={
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
                  <div
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '12px',
                      background: 'rgba(99, 102, 241, 0.15)',
                      color: '#818cf8',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      fontSize: '22px'
                    }}
                  >
                    💡
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      <span
                        style={{
                          background: 'rgba(99, 102, 241, 0.2)',
                          color: '#a5b4fc',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          letterSpacing: '0.05em',
                          padding: '2px 8px',
                          borderRadius: '99px'
                        }}
                      >
                        AI Self-Help Assistant
                      </span>
                    </div>
                    <h3 className="modal-title" id="qfTitle" style={{ color: 'var(--text-primary)', fontSize: '1.15rem', margin: '0 0 4px' }}>
                      {quickFixModal.title}
                    </h3>
                    <p className="modal-subtitle" style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: 0 }}>
                      This issue can often be resolved immediately without waiting for a technician. Try these quick steps first:
                    </p>
                  </div>
                </div>
              }
            >
              <div
                id="qfStepsContainer"
                style={{
                  background: 'var(--bg-surface-2, rgba(15, 23, 42, 0.6))',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-md, 10px)',
                  padding: '16px 18px',
                  margin: '18px 0'
                }}
              >
                {quickFixModal.steps.map((s, idx) => (
                  <div className="qf-step-item" key={idx}>
                    <span className="qf-step-num" style={{ alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      {idx + 1}
                    </span>
                    <span>{s}</span>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', alignItems: 'center', flexWrap: 'wrap' }}>
                <button type="button" className="btn-ghost" onClick={proceedWithTicketSubmission} style={{ fontSize: '0.85rem' }}>
                  Still Broken, Submit Ticket →
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={resolveSelfHelpSuccess}
                  style={{
                    background: '#10b981',
                    borderColor: '#10b981',
                    fontSize: '0.88rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <span>✓ That Fixed It!</span>
                </button>
              </div>
            </Modal>
          </div>

          {/* Duplicate modal */}
          <Modal
            open={duplicateModal.open}
            title="Similar Issue Found"
            subtitle="A complaint of this category already exists for this location."
            titleStyle={{ color: 'var(--warning)' }}
            footer={
              <>
                <button
                  className="btn-ghost"
                  type="button"
                  onClick={() => setDuplicateModal({ open: false, complaint: null })}
                >
                  Cancel
                </button>
                <button className="btn-primary" id="btnUpvoteInstead" type="button" onClick={handleUpvoteInstead}>
                  Upvote Existing Issue
                </button>
              </>
            }
          >
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: '16px' }}>
              Do you want to upvote the existing complaint instead of filing a new one?
            </p>
            {duplicateModal.complaint && (
              <div
                className="duplicate-details"
                id="duplicateDetails"
                style={{
                  background: 'var(--bg-surface-2)',
                  padding: '14px',
                  borderRadius: 'var(--radius)',
                  marginBottom: '20px',
                  fontSize: '0.84rem',
                  border: '1px solid var(--border)'
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ fontSize: '0.85rem' }}>
                    <strong>Issue:</strong> {duplicateModal.complaint.title}
                  </div>
                  <div style={{ fontSize: '0.85rem' }}>
                    <strong>Status:</strong> {duplicateModal.complaint.status}
                  </div>
                  <div style={{ fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <strong>Current Upvotes:</strong>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '3px',
                        fontSize: '0.8rem',
                        background: 'var(--accent-light)',
                        color: 'var(--accent)',
                        padding: '2px 8px',
                        borderRadius: '20px',
                        fontWeight: 600
                      }}
                    >
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <polyline points="18 15 12 9 6 15" />
                      </svg>
                      {duplicateModal.complaint.upvote_count || 0}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </Modal>
        </section>
      )}

      {/* TAB: MY COMPLAINTS */}
      {activeTab === 'my-complaints' && (
        <section id="tab-my-complaints" className="tab-pane active">
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Title &amp; Location</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody id="allComplaintsBody">
                {myComplaints.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '40px' }}>
                      No complaints reported yet.
                    </td>
                  </tr>
                ) : (
                  myComplaints.map((c, idx) => {
                    const isUpvoted = c._is_upvoted_copy || c.source === 'upvoted';
                    const locText = c.location_desc || `Location ID: ${c.location_id}`;
                    return (
                      <tr
                        key={`${c.id}-${idx}`}
                        style={isUpvoted ? { background: 'rgba(245,158,11,0.03)' } : undefined}
                      >
                        <td>#CF-{c.id}</td>
                        <td>
                          <strong>{c.title}</strong>
                          {isUpvoted && (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                                fontSize: '0.68rem',
                                background: 'var(--warning-bg)',
                                color: 'var(--warning)',
                                padding: '2px 7px',
                                borderRadius: '20px',
                                marginLeft: '6px',
                                fontWeight: 600
                              }}
                            >
                              Upvoted
                            </span>
                          )}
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
                              {c.upvote_count} upvote{c.upvote_count !== 1 ? 's' : ''}
                            </span>
                          )}
                          <small>{locText}</small>
                          {c.assigned_to_name && (
                            <small style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '3px' }}>
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                                <circle cx="12" cy="7" r="4" />
                              </svg>
                              Assigned to: {c.assigned_to_name}
                            </small>
                          )}
                        </td>
                        <td>{c.category}</td>
                        <td>
                          <StatusBadge status={c.status} />
                        </td>
                        <td>{formatDate(c.created_at)}</td>
                        <td>
                          {!isUpvoted && c.status === 'Waiting Confirmation' ? (
                            <button
                              className="action-btn"
                              type="button"
                              onClick={() =>
                                setConfirmModal({
                                  open: true,
                                  complaintId: c.id,
                                  showReopenReason: false,
                                  reason: ''
                                })
                              }
                            >
                              Verify Fix
                            </button>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>—</span>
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
    </DashboardLayout>
  );
}
