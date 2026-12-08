import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BASE_URL } from '../api/client.js';
import { ROLE_ROUTES, useAuth } from '../context/AuthContext.jsx';
import AuthLeftPanel from '../components/AuthLeftPanel.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import OtpInputs from '../components/OtpInputs.jsx';
import { isValidEmail } from '../utils/helpers.js';

const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  '909661334727-r6l3hh81129d8l9jfra856f7ok4pc7qs.apps.googleusercontent.com';

const ROLE_CONFIG = {
  admin: {
    label: 'Admin',
    title: 'Admin Portal',
    subtitle: 'Sign in to manage the entire campus',
    redirect: ROLE_ROUTES.admin,
    showSignup: false
  },
  dept_head: {
    label: 'Department Head',
    title: 'Department Head Portal',
    subtitle: 'Sign in to manage your department',
    redirect: ROLE_ROUTES.dept_head,
    showSignup: false
  },
  student: {
    label: 'Student',
    title: 'Student Portal',
    subtitle: 'Sign in to report and track campus issues',
    redirect: ROLE_ROUTES.student,
    showSignup: true
  },
  employee: {
    label: 'Employee',
    title: 'Employee Portal',
    subtitle: 'Sign in to view your tasks and attendance',
    redirect: ROLE_ROUTES.employee,
    showSignup: false
  }
};

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { token, role: sessionRole, saveSession } = useAuth();

  const [panel, setPanel] = useState('portal'); // 'portal' | 'login' | 'student-google' | 'forgot'
  const [selectedRole, setSelectedRole] = useState('');

  // Standard login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [loginError, setLoginError] = useState('');
  const [loginSuccessBanner, setLoginSuccessBanner] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Google sign-in state
  const gsiContainerRef = useRef(null);
  const [googleError, setGoogleError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);

  // Forgot password state
  const [forgotStep, setForgotStep] = useState(1); // 1 | 2 | 3
  const [forgotPhone, setForgotPhone] = useState('');
  const [forgotOtp, setForgotOtp] = useState(['', '', '', '', '', '']);
  const [forgotOtpShake, setForgotOtpShake] = useState(false);
  const [forgotError1, setForgotError1] = useState('');
  const [forgotError2, setForgotError2] = useState('');
  const [forgotError3, setForgotError3] = useState('');
  const [forgotLoading1, setForgotLoading1] = useState(false);
  const [forgotLoading2, setForgotLoading2] = useState(false);
  const [forgotLoading3, setForgotLoading3] = useState(false);
  const [forgotBtnText3, setForgotBtnText3] = useState('Update Password & Sign In →');
  const [forgotBtnSuccess3, setForgotBtnSuccess3] = useState(false);
  const [countdownText, setCountdownText] = useState('10:00');
  const [resendDisabled, setResendDisabled] = useState(true);
  const [resendText, setResendText] = useState('Resend Code');
  const [newPass, setNewPass] = useState('');
  const [confirmNewPass, setConfirmNewPass] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmNewPass, setShowConfirmNewPass] = useState(false);

  const forgotTimerRef = useRef(null);

  // Redirect if already authenticated
  useEffect(() => {
    if (token && sessionRole && ROLE_ROUTES[sessionRole]) {
      navigate(ROLE_ROUTES[sessionRole], { replace: true });
    }
  }, [token, sessionRole, navigate]);

  // Query param handling (?portal=...&email=...&registered=true)
  useEffect(() => {
    const portal = searchParams.get('portal');
    const qEmail = searchParams.get('email');
    const registered = searchParams.get('registered');

    if (portal && ROLE_CONFIG[portal]) {
      setSelectedRole(portal);
      if (portal === 'student') {
        setPanel('student-google');
      } else {
        setPanel('login');
      }
      if (qEmail) {
        setEmail(decodeURIComponent(qEmail));
      }
      if (registered === 'true') {
        setLoginSuccessBanner('✓ Account registered successfully! Please enter your password to sign in.');
      }
    }
  }, [searchParams]);

  useEffect(() => {
    return () => {
      if (forgotTimerRef.current) clearInterval(forgotTimerRef.current);
    };
  }, []);

  const handleGoogleCredential = async (response) => {
    setGoogleError('');
    setGoogleLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential: response.credential })
      });
      const data = await res.json();
      setGoogleLoading(false);

      if (!res.ok) {
        setGoogleError(data.message || 'Google sign-in failed. Use your @chitkara.edu.in account.');
        return;
      }

      saveSession(data.token, data.user, 'student');
      navigate(ROLE_CONFIG.student.redirect);
    } catch {
      setGoogleLoading(false);
      setGoogleError('Connection error. Please try again.');
    }
  };

  // Initialize Google Sign-In button when student-google panel is shown
  useEffect(() => {
    if (panel !== 'student-google') return;

    let attempts = 0;
    let timerId = null;

    const tryInit = () => {
      const container = gsiContainerRef.current;
      if (!container) return;
      if (window.google?.accounts?.id) {
        container.innerHTML = '';
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: handleGoogleCredential,
          auto_select: false,
          cancel_on_tap_outside: true
        });
        window.google.accounts.id.renderButton(container, {
          theme: 'outline',
          size: 'large',
          width: container.offsetWidth || 360,
          text: 'continue_with',
          shape: 'rectangular',
          logo_alignment: 'left'
        });
      } else if (attempts < 25) {
        attempts += 1;
        timerId = setTimeout(tryInit, 150);
      }
    };

    const initialTimer = setTimeout(tryInit, 100);
    return () => {
      clearTimeout(initialTimer);
      if (timerId) clearTimeout(timerId);
    };
  }, [panel]);

  const showLogin = (role) => {
    const r = role || 'student';
    setSelectedRole(r);
    if (r === 'student') {
      setGoogleError('');
      setPanel('student-google');
      return;
    }
    setPassword('');
    setLoginError('');
    setFieldErrors({});
    setPanel('login');
  };

  const showPortalSelect = () => {
    if (forgotTimerRef.current) clearInterval(forgotTimerRef.current);
    setSelectedRole('');
    setPanel('portal');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    const errs = {};
    if (!email.trim()) errs.loginEmail = 'Email address is required.';
    else if (!isValidEmail(email)) errs.loginEmail = 'Please enter a valid email address.';
    if (!password.trim()) errs.loginPassword = 'Password is required.';
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setLoginLoading(true);
    try {
      const roleToSend = selectedRole || 'student';
      const response = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password, role: roleToSend })
      });
      const data = await response.json();

      if (response.ok && data.token) {
        const user = data.user;
        if (user.is_active === 0) {
          setLoginError('Account disabled by Admin.');
          return;
        }
        saveSession(data.token, user, user.role);
        navigate(ROLE_CONFIG[user.role]?.redirect || '/');
      } else {
        setLoginError(data.message || 'Invalid email or password.');
      }
    } catch {
      setLoginError('Cannot connect to the server. Please check your network or server status.');
    } finally {
      setLoginLoading(false);
    }
  };

  const startForgotOtpCountdown = (secondsRemaining) => {
    if (forgotTimerRef.current) clearInterval(forgotTimerRef.current);
    setResendDisabled(true);
    let totalSecs = secondsRemaining;
    let elapsed = 0;

    const update = () => {
      const mins = Math.floor(totalSecs / 60);
      const secs = totalSecs % 60;
      setCountdownText(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`);

      elapsed += 1;
      if (elapsed >= 30) {
        setResendDisabled(false);
      }
      if (totalSecs <= 0) {
        clearInterval(forgotTimerRef.current);
        setCountdownText('Expired');
        setForgotError2('Verification code has expired. Please request a new one.');
      }
      totalSecs -= 1;
    };

    update();
    forgotTimerRef.current = setInterval(update, 1000);
  };

  const openForgotPassword = () => {
    setPanel('forgot');
    setForgotStep(1);
    setForgotError1('');
    if (email.trim()) setForgotPhone(email.trim());
  };

  const backToLoginFromForgot = () => {
    if (forgotTimerRef.current) clearInterval(forgotTimerRef.current);
    setPanel('login');
  };

  const handleSendForgotOtp = async (e) => {
    e.preventDefault();
    const cleaned = forgotPhone.trim().replace(/\D/g, '');
    setForgotError1('');
    if (!cleaned || cleaned.length < 10) {
      setForgotError1('Please enter a valid 10-digit phone number.');
      return;
    }

    setForgotPhone(cleaned);
    setForgotLoading1(true);
    try {
      const res = await fetch(`${BASE_URL}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleaned })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setForgotStep(2);
        setForgotError2('');
        setForgotOtp(['', '', '', '', '', '']);
        startForgotOtpCountdown(10 * 60);
      } else {
        setForgotError1(data.message || 'Failed to send reset code.');
      }
    } catch {
      setForgotError1('Network error. Could not connect to the backend server.');
    } finally {
      setForgotLoading1(false);
    }
  };

  const handleVerifyForgotOtp = async (overrideOtp) => {
    const otp = (typeof overrideOtp === 'string' ? overrideOtp : forgotOtp.join('')).trim();
    setForgotError2('');
    if (otp.length < 6) {
      setForgotError2('Please enter the complete 6-digit verification code.');
      return;
    }

    setForgotLoading2(true);
    try {
      const res = await fetch(`${BASE_URL}/auth/verify-reset-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: forgotPhone, otp })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (forgotTimerRef.current) clearInterval(forgotTimerRef.current);
        setForgotStep(3);
        setNewPass('');
        setConfirmNewPass('');
        setForgotError3('');
      } else {
        setForgotError2(data.message || 'Invalid or expired verification code.');
        setForgotOtpShake(true);
        setTimeout(() => setForgotOtpShake(false), 400);
      }
    } catch {
      setForgotError2('Network error while verifying code.');
    } finally {
      setForgotLoading2(false);
    }
  };

  const resendForgotOtp = async () => {
    setResendDisabled(true);
    setResendText('Sending...');
    setForgotError2('');
    try {
      const res = await fetch(`${BASE_URL}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: forgotPhone })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setResendText('Code Sent!');
        startForgotOtpCountdown(10 * 60);
        setForgotOtp(['', '', '', '', '', '']);
        setTimeout(() => setResendText('Resend Code'), 3000);
      } else {
        setForgotError2(data.message || 'Failed to resend code.');
        setResendText('Resend Code');
        setResendDisabled(false);
      }
    } catch {
      setForgotError2('Network error while resending code.');
      setResendText('Resend Code');
      setResendDisabled(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setForgotError3('');
    if (newPass.length < 6) {
      setForgotError3('Password must be at least 6 characters long.');
      return;
    }
    if (newPass !== confirmNewPass) {
      setForgotError3('Passwords do not match. Please re-enter.');
      return;
    }

    setForgotLoading3(true);
    setForgotBtnText3('Updating Password...');
    try {
      const res = await fetch(`${BASE_URL}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: forgotPhone, newPassword: newPass })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setForgotBtnText3('✓ Updated! Returning to Sign In...');
        setForgotBtnSuccess3(true);
        setTimeout(() => {
          showLogin(selectedRole || 'student');
          setEmail(forgotPhone);
          setLoginSuccessBanner('✓ Password updated successfully! Please sign in with your new password.');
          setForgotLoading3(false);
          setForgotBtnText3('Update Password & Sign In →');
          setForgotBtnSuccess3(false);
        }, 1000);
      } else {
        setForgotError3(data.message || 'Failed to reset password. Please try again.');
        setForgotLoading3(false);
        setForgotBtnText3('Update Password & Sign In →');
      }
    } catch {
      setForgotError3('Network error while resetting password.');
      setForgotLoading3(false);
      setForgotBtnText3('Update Password & Sign In →');
    }
  };

  const roleCfg = ROLE_CONFIG[selectedRole] || ROLE_CONFIG.admin;

  return (
    <div className="auth-body">
      <div className="auth-bg-grid" />
      <div className="auth-orb auth-orb-1" />
      <div className="auth-orb auth-orb-2" />

      <Link to="/" className="back-home">
        ← Back to Home
      </Link>

      <ThemeToggle style={{ position: 'fixed', top: '20px', right: '20px', zIndex: 200 }} />

      <div className="auth-wrapper">
        <AuthLeftPanel
          titleLine1="Fix your campus."
          titleAccent="Fast & transparent."
          subtitle="The unified campus maintenance and operations platform for students, faculty, and administration."
          features={[
            {
              icon: (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              ),
              text: 'Real-time complaint tracking & resolution'
            },
            {
              icon: (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              ),
              text: 'Role-based secure authentication'
            },
            {
              icon: (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#a5b4fc" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              ),
              text: 'Transparent SLA timelines & escalation'
            }
          ]}
        />

        <div className="auth-right">
          {/* Portal selector (step 1) */}
          {panel === 'portal' && (
            <div className="auth-panel" id="portalSelect">
              <h2 className="auth-panel-title">Welcome back</h2>
              <p className="auth-panel-sub">Select your portal to continue</p>

              <div className="portal-grid">
                <button className="portal-btn" type="button" onClick={() => showLogin('admin')}>
                  <div className="portal-btn-left">
                    <span className="portal-icon">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      </svg>
                    </span>
                    <div>
                      <span className="portal-name">Admin Portal</span>
                      <span className="portal-desc">Manage system &amp; campus ops</span>
                    </div>
                  </div>
                  <span className="portal-arrow">→</span>
                </button>

                <button className="portal-btn" type="button" onClick={() => showLogin('dept_head')}>
                  <div className="portal-btn-left">
                    <span className="portal-icon">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                      </svg>
                    </span>
                    <div>
                      <span className="portal-name">Department Head</span>
                      <span className="portal-desc">Assign tasks &amp; oversee dept</span>
                    </div>
                  </div>
                  <span className="portal-arrow">→</span>
                </button>

                <button className="portal-btn" type="button" onClick={() => showLogin('student')}>
                  <div className="portal-btn-left">
                    <span className="portal-icon">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                      </svg>
                    </span>
                    <div>
                      <span className="portal-name">Student Portal</span>
                      <span className="portal-desc">Report &amp; track issues</span>
                    </div>
                  </div>
                  <span className="portal-arrow">→</span>
                </button>

                <button className="portal-btn" type="button" onClick={() => showLogin('employee')}>
                  <div className="portal-btn-left">
                    <span className="portal-icon">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M14.5 10c-.83 0-1.5-.67-1.5-1.5v-5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5v5c0 .83-.67 1.5-1.5 1.5z" />
                        <path d="M20.5 10H19V8.5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z" />
                        <path d="M9.5 14c.83 0 1.5.67 1.5 1.5v5c0 .83-.67 1.5-1.5 1.5S8 21.33 8 20.5v-5c0-.83.67-1.5 1.5-1.5z" />
                        <path d="M3.5 14H5v1.5c0 .83-.67 1.5-1.5 1.5S2 16.33 2 15.5 2.67 14 3.5 14z" />
                        <path d="M14 14.5c0-.83.67-1.5 1.5-1.5h5c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5h-5c-.83 0-1.5-.67-1.5-1.5z" />
                        <path d="M15.5 19H14v1.5c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5-.67-1.5-1.5-1.5z" />
                        <path d="M10 9.5C10 8.67 9.33 8 8.5 8h-5C2.67 8 2 8.67 2 9.5S2.67 11 3.5 11h5c.83 0 1.5-.67 1.5-1.5z" />
                        <path d="M8.5 5H10V3.5C10 2.67 9.33 2 8.5 2S7 2.67 7 3.5 7.67 5 8.5 5z" />
                      </svg>
                    </span>
                    <div>
                      <span className="portal-name">Employee Portal</span>
                      <span className="portal-desc">Track your work &amp; attendance</span>
                    </div>
                  </div>
                  <span className="portal-arrow">→</span>
                </button>
              </div>

              <p className="auth-footer-note">© 2026 CampusFix. All rights reserved.</p>
            </div>
          )}

          {/* Standard login form */}
          {panel === 'login' && (
            <div className="auth-panel" id="loginPanel">
              <button className="back-btn" type="button" onClick={showPortalSelect}>
                ← Back to portals
              </button>

              <div className="login-role-badge" id="loginRoleBadge">
                {roleCfg.label}
              </div>
              <h2 className="auth-panel-title" id="loginTitle">
                {roleCfg.title}
              </h2>
              <p className="auth-panel-sub" id="loginSubtitle">
                {roleCfg.subtitle}
              </p>

              {loginSuccessBanner && (
                <div
                  id="loginSuccessBanner"
                  style={{
                    background: 'rgba(16,185,129,0.12)',
                    border: '1px solid rgba(16,185,129,0.3)',
                    borderRadius: '10px',
                    padding: '12px 14px',
                    marginBottom: '18px',
                    color: '#34d399',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    lineHeight: 1.4
                  }}
                >
                  {loginSuccessBanner}
                </div>
              )}

              <form id="loginForm" onSubmit={handleLogin}>
                <div className="form-group">
                  <label htmlFor="loginEmail">Email address</label>
                  <input
                    type="email"
                    id="loginEmail"
                    className={fieldErrors.loginEmail ? 'cf-input-error' : undefined}
                    placeholder="Enter your email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  {fieldErrors.loginEmail && (
                    <span className="cf-field-error" style={{ display: 'block' }}>
                      {fieldErrors.loginEmail}
                    </span>
                  )}
                </div>
                <div className="form-group">
                  <label htmlFor="loginPassword">Password</label>
                  <div className="password-wrapper">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      id="loginPassword"
                      className={fieldErrors.loginPassword ? 'cf-input-error' : undefined}
                      placeholder="Enter your password"
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="eye-btn"
                      id="eyeBtn"
                      onClick={() => setShowPassword((prev) => !prev)}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    </button>
                  </div>
                  {fieldErrors.loginPassword && (
                    <span className="cf-field-error" style={{ display: 'block' }}>
                      {fieldErrors.loginPassword}
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '-6px', marginBottom: '16px' }}>
                  <button
                    type="button"
                    onClick={openForgotPassword}
                    className="forgot-link"
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      fontSize: '0.82rem',
                      color: 'var(--accent)',
                      textDecoration: 'none',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    Forgot Password?
                  </button>
                </div>

                {loginError && (
                  <div id="loginError" className="form-error">
                    {loginError}
                  </div>
                )}

                <button type="submit" className="btn-primary btn-full" id="loginSubmitBtn" disabled={loginLoading}>
                  <span id="loginBtnText">{loginLoading ? 'Signing in...' : 'Sign In →'}</span>
                </button>
              </form>

              <p className="auth-footer-note">© 2026 CampusFix. All rights reserved.</p>
            </div>
          )}

          {/* Student Google Sign-In panel */}
          {panel === 'student-google' && (
            <div className="auth-panel" id="studentGooglePanel">
              <button className="back-btn" type="button" onClick={showPortalSelect}>
                ← Back to portals
              </button>

              <div className="login-role-badge">Student Portal</div>
              <h2 className="auth-panel-title">Student Sign In</h2>

              <div
                style={{
                  background: 'var(--accent-light)',
                  border: '1px solid rgba(99,102,241,0.25)',
                  borderRadius: 'var(--radius-lg)',
                  padding: '18px 20px',
                  marginBottom: '24px'
                }}
              >
                <div
                  style={{
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    color: 'var(--accent)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    marginBottom: '10px'
                  }}
                >
                  How to sign in
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    <span
                      style={{
                        width: '20px',
                        height: '20px',
                        borderRadius: '50%',
                        background: 'var(--accent)',
                        color: '#fff',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        marginTop: '1px'
                      }}
                    >
                      1
                    </span>
                    <span>
                      Click <strong style={{ color: 'var(--text-primary)' }}>"Continue with Google"</strong> below
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    <span
                      style={{
                        width: '20px',
                        height: '20px',
                        borderRadius: '50%',
                        background: 'var(--accent)',
                        color: '#fff',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        marginTop: '1px'
                      }}
                    >
                      2
                    </span>
                    <span>
                      Select your <strong style={{ color: 'var(--text-primary)' }}>@chitkara.edu.in</strong> college email
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    <span
                      style={{
                        width: '20px',
                        height: '20px',
                        borderRadius: '50%',
                        background: 'var(--accent)',
                        color: '#fff',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        marginTop: '1px'
                      }}
                    >
                      3
                    </span>
                    <span>
                      First time? Fill your <strong style={{ color: 'var(--text-primary)' }}>Roll No &amp; Department</strong> once
                    </span>
                  </div>
                </div>
                <div
                  style={{
                    marginTop: '12px',
                    paddingTop: '12px',
                    borderTop: '1px solid rgba(99,102,241,0.15)',
                    fontSize: '0.78rem',
                    color: 'var(--text-muted)'
                  }}
                >
                  Only <strong>@chitkara.edu.in</strong> email addresses are permitted. Personal Gmail accounts will be rejected.
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px', marginBottom: '24px', flexWrap: 'wrap' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    background: 'var(--bg-surface-2)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-full)',
                    padding: '4px 12px',
                    fontSize: '0.76rem',
                    color: 'var(--text-secondary)'
                  }}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                  Chitkara University Students
                </span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    background: 'var(--success-bg)',
                    border: '1px solid rgba(16,185,129,0.2)',
                    borderRadius: 'var(--radius-full)',
                    padding: '4px 12px',
                    fontSize: '0.76rem',
                    color: 'var(--success)'
                  }}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                  Google verified identity
                </span>
              </div>

              {googleError && (
                <div id="googleSignInError" className="form-error" style={{ marginBottom: '14px' }}>
                  {googleError}
                </div>
              )}

              <div id="gsiButtonContainer" ref={gsiContainerRef} style={{ width: '100%', display: 'flex', justifyContent: 'center' }} />

              <div style={{ marginTop: '16px', textAlign: 'center' }}>
                {googleLoading && (
                  <div id="googleSignInLoading" style={{ fontSize: '0.84rem', color: 'var(--text-muted)', padding: '12px' }}>
                    Verifying your Google account...
                  </div>
                )}
              </div>

              <p className="auth-footer-note" style={{ marginTop: '24px' }}>
                © 2026 CampusFix. All rights reserved.
              </p>
            </div>
          )}

          {/* Forgot password flow */}
          {panel === 'forgot' && (
            <div className="auth-panel" id="forgotPasswordPanel">
              <button className="back-btn" type="button" onClick={backToLoginFromForgot}>
                ← Back to Sign In
              </button>

              {forgotStep === 1 && (
                <div id="forgotStep1">
                  <div className="login-role-badge">Account Recovery</div>
                  <h2 className="auth-panel-title">Reset Password</h2>
                  <p className="auth-panel-sub">Enter your registered phone number to receive a verification code via SMS.</p>

                  <form onSubmit={handleSendForgotOtp} id="forgotEmailForm">
                    <div className="form-group">
                      <label htmlFor="forgotEmail">Phone Number</label>
                      <input
                        type="tel"
                        id="forgotEmail"
                        placeholder="e.g. 9876543210"
                        required
                        autoComplete="tel"
                        value={forgotPhone}
                        onChange={(e) => setForgotPhone(e.target.value)}
                        autoFocus
                      />
                    </div>
                    {forgotError1 && (
                      <div id="forgotError1" className="form-error" style={{ marginBottom: '14px' }}>
                        {forgotError1}
                      </div>
                    )}
                    <button type="submit" className="btn-primary btn-full" id="forgotSubmitBtn1" disabled={forgotLoading1}>
                      <span id="forgotSubmitBtnText1">
                        {forgotLoading1 ? 'Sending Verification Code...' : 'Send Verification Code →'}
                      </span>
                    </button>
                  </form>
                </div>
              )}

              {forgotStep === 2 && (
                <div id="forgotStep2">
                  <div className="otp-card">
                    <div className="otp-header-icon">
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                        <polyline points="22,6 12,13 2,6" />
                      </svg>
                    </div>
                    <h2 className="auth-panel-title">Verify Reset Code</h2>
                    <p className="auth-panel-sub" style={{ marginBottom: '8px' }}>
                      We have sent a 6-digit security code via SMS to:
                    </p>
                    <div id="forgotTargetEmail" className="otp-email-target">
                      +91{forgotPhone}
                    </div>

                    <OtpInputs
                      values={forgotOtp}
                      onChange={setForgotOtp}
                      onComplete={(code) => handleVerifyForgotOtp(code)}
                      shake={forgotOtpShake}
                    />

                    <div className="otp-timer-box">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                      </svg>
                      <span>
                        Expires in{' '}
                        <strong id="forgotOtpCountdown" className="otp-timer-highlight">
                          {countdownText}
                        </strong>
                      </span>
                    </div>

                    {forgotError2 && (
                      <div id="forgotError2" className="form-error" style={{ marginBottom: '16px' }}>
                        {forgotError2}
                      </div>
                    )}

                    <button
                      type="button"
                      className="btn-primary btn-full"
                      id="forgotVerifyBtn"
                      disabled={forgotLoading2}
                      onClick={() => handleVerifyForgotOtp()}
                    >
                      <span id="forgotVerifyBtnText">
                        {forgotLoading2 ? 'Verifying Code...' : 'Verify Code & Continue →'}
                      </span>
                    </button>

                    <div style={{ marginTop: '18px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                      Didn&apos;t receive the SMS?{' '}
                      <button
                        type="button"
                        className="otp-resend-link"
                        id="forgotResendBtn"
                        disabled={resendDisabled}
                        style={{ opacity: resendDisabled ? 0.5 : 1 }}
                        onClick={resendForgotOtp}
                      >
                        {resendText}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {forgotStep === 3 && (
                <div id="forgotStep3">
                  <div className="login-role-badge">New Password</div>
                  <h2 className="auth-panel-title">Set New Password</h2>
                  <p className="auth-panel-sub">Create a new secure password for your account.</p>

                  <form onSubmit={handleResetPassword} id="newPasswordForm">
                    <div className="form-group">
                      <label htmlFor="newPasswordInput">New Password</label>
                      <div className="password-wrapper">
                        <input
                          type={showNewPass ? 'text' : 'password'}
                          id="newPasswordInput"
                          placeholder="Enter new strong password"
                          required
                          autoFocus
                          value={newPass}
                          onChange={(e) => setNewPass(e.target.value)}
                        />
                        <button
                          type="button"
                          className="eye-btn"
                          onClick={() => setShowNewPass((prev) => !prev)}
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        </button>
                      </div>
                    </div>
                    <div className="form-group">
                      <label htmlFor="confirmNewPasswordInput">Confirm New Password</label>
                      <div className="password-wrapper">
                        <input
                          type={showConfirmNewPass ? 'text' : 'password'}
                          id="confirmNewPasswordInput"
                          placeholder="Re-enter new password"
                          required
                          value={confirmNewPass}
                          onChange={(e) => setConfirmNewPass(e.target.value)}
                        />
                        <button
                          type="button"
                          className="eye-btn"
                          onClick={() => setShowConfirmNewPass((prev) => !prev)}
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        </button>
                      </div>
                    </div>
                    {forgotError3 && (
                      <div id="forgotError3" className="form-error" style={{ marginBottom: '16px' }}>
                        {forgotError3}
                      </div>
                    )}
                    <button
                      type="submit"
                      className="btn-primary btn-full"
                      id="resetPasswordSubmitBtn"
                      disabled={forgotLoading3}
                      style={forgotBtnSuccess3 ? { background: '#10b981' } : undefined}
                    >
                      <span id="resetPasswordSubmitBtnText">{forgotBtnText3}</span>
                    </button>
                  </form>
                </div>
              )}

              <p className="auth-footer-note" style={{ marginTop: '28px' }}>
                © 2026 CampusFix. All rights reserved.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
