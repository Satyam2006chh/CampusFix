import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BASE_URL } from '../api/client.js';
import AuthLeftPanel from '../components/AuthLeftPanel.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import PasswordMeter from '../components/PasswordMeter.jsx';
import OtpInputs from '../components/OtpInputs.jsx';
import { checkPasswordStrength, isValidEmail, isValidPhone } from '../utils/helpers.js';

export default function StudentRegisterPage() {
  const navigate = useNavigate();

  const [step, setStep] = useState('form'); // 'form' | 'otp'
  const [name, setName] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState({});
  const [regError, setRegError] = useState('');
  const [domainBlocked, setDomainBlocked] = useState(false);
  const [regLoading, setRegLoading] = useState(false);

  const [pendingData, setPendingData] = useState(null);
  const [otpValues, setOtpValues] = useState(['', '', '', '', '', '']);
  const [otpShake, setOtpShake] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyBtnText, setVerifyBtnText] = useState('Verify & Complete Registration →');
  const [verifyBtnSuccess, setVerifyBtnSuccess] = useState(false);

  const [countdownText, setCountdownText] = useState('10:00');
  const [resendDisabled, setResendDisabled] = useState(true);
  const [resendText, setResendText] = useState('Resend Code');
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const startCountdown = (secondsRemaining) => {
    if (timerRef.current) clearInterval(timerRef.current);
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
        clearInterval(timerRef.current);
        setCountdownText('Expired');
        setOtpError('Verification code has expired. Please click "Resend Code".');
      }
      totalSecs -= 1;
    };

    update();
    timerRef.current = setInterval(update, 1000);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setRegError('');
    setDomainBlocked(false);

    const errs = {};
    if (!name.trim()) errs.regName = 'Full name is required.';
    if (!rollNo.trim()) errs.regRollNo = 'Roll number is required.';
    if (!email.trim()) errs.regEmail = 'Email address is required.';
    else if (!isValidEmail(email)) errs.regEmail = 'Please enter a valid email address.';

    if (!phone.trim()) errs.regPhone = 'Phone number is required.';
    else if (!isValidPhone(phone)) errs.regPhone = 'Phone must be a 10-digit number.';

    if (!password) errs.regPassword = 'Password is required.';
    else {
      const pwCheck = checkPasswordStrength(password);
      if (!pwCheck.valid) errs.regPassword = `Password needs: ${pwCheck.missing[0]}.`;
    }

    if (!confirmPassword) errs.regConfirmPassword = 'Please confirm your password.';
    else if (password !== confirmPassword) errs.regConfirmPassword = 'Passwords do not match.';

    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const trimmedData = {
      name: name.trim(),
      roll_no: rollNo.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      password
    };
    setPendingData(trimmedData);
    setRegLoading(true);

    try {
      const res = await fetch(`${BASE_URL}/auth/send-registration-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmedData.email, name: trimmedData.name, phone: trimmedData.phone })
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setStep('otp');
        setOtpError('');
        setOtpValues(['', '', '', '', '', '']);
        startCountdown(10 * 60);
      } else if (data.code === 'DOMAIN_BLOCKED') {
        setDomainBlocked(true);
      } else {
        setRegError(data.message || 'Failed to send verification code. Please try again.');
      }
    } catch {
      setRegError('Cannot connect to server. Please check your connection or server status.');
    } finally {
      setRegLoading(false);
    }
  };

  const backToRegisterForm = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setStep('form');
  };

  const submitOtpAndRegister = async (overrideOtp) => {
    const otp = (typeof overrideOtp === 'string' ? overrideOtp : otpValues.join('')).trim();
    setOtpError('');

    if (otp.length < 6) {
      setOtpError('Please enter the complete 6-digit verification code.');
      return;
    }
    if (!pendingData) {
      setOtpError('Registration session expired. Please refill the form.');
      return;
    }

    setVerifyLoading(true);
    setVerifyBtnText('Verifying & Registering...');

    try {
      const res = await fetch(`${BASE_URL}/auth/verify-and-register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...pendingData, otp })
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setVerifyBtnText('✓ Verified! Redirecting to login...');
        setVerifyBtnSuccess(true);
        if (timerRef.current) clearInterval(timerRef.current);

        setTimeout(() => {
          navigate(`/login?portal=student&email=${encodeURIComponent(pendingData.email)}&registered=true`);
        }, 1200);
      } else {
        setOtpError(data.message || 'Invalid or expired verification code.');
        setOtpShake(true);
        setTimeout(() => setOtpShake(false), 400);
        setVerifyBtnText('Verify & Complete Registration →');
      }
    } catch {
      setOtpError('Network error while verifying OTP.');
      setVerifyBtnText('Verify & Complete Registration →');
    } finally {
      setVerifyLoading(false);
    }
  };

  const resendRegistrationOtp = async () => {
    if (!pendingData) return;
    setResendDisabled(true);
    setResendText('Sending...');
    setOtpError('');

    try {
      const res = await fetch(`${BASE_URL}/auth/send-registration-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: pendingData.email,
          name: pendingData.name
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setResendText('Code Sent!');
        startCountdown(10 * 60);
        setOtpValues(['', '', '', '', '', '']);
        setTimeout(() => setResendText('Resend Code'), 3000);
      } else {
        setOtpError(data.message || 'Failed to resend code.');
        setResendText('Resend Code');
        setResendDisabled(false);
      }
    } catch {
      setOtpError('Network error while resending code.');
      setResendText('Resend Code');
      setResendDisabled(false);
    }
  };

  const otpTargetDisplay =
    pendingData && pendingData.phone
      ? `+91${pendingData.phone.replace(/\D/g, '')}`
      : pendingData?.email || '+91XXXXXXXXXX';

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
          titleLine1="Join Your Campus."
          titleAccent="Make an Impact."
          subtitle="Create your student account to start reporting issues and improving the campus environment for everyone."
          features={[
            {
              icon: (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              ),
              text: 'Submit complaints in seconds'
            },
            {
              icon: (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              ),
              text: 'Track resolution in real-time'
            },
            {
              icon: (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#a5b4fc" strokeWidth="2">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              ),
              text: 'Hold departments accountable'
            }
          ]}
        />

        <div className="auth-right">
          {step === 'form' && (
            <div className="auth-panel" id="registerFormPanel">
              <div className="login-role-badge">Student Account</div>
              <h2 className="auth-panel-title">Create Account</h2>
              <p className="auth-panel-sub">Fill in your details to register as a student.</p>

              <div
                className="college-notice-badge"
                style={{
                  background: 'rgba(99, 102, 241, 0.1)',
                  border: '1px solid rgba(99, 102, 241, 0.25)',
                  borderRadius: '8px',
                  padding: '12px 14px',
                  margin: '16px 0 20px',
                  fontSize: '0.85rem',
                  color: 'var(--text-primary)',
                  lineHeight: 1.5
                }}
              >
                <span style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    style={{ color: 'var(--accent)', flexShrink: 0, marginTop: '2px' }}
                  >
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="16" x2="12" y2="12" />
                    <line x1="12" y1="8" x2="12.01" y2="8" />
                  </svg>
                  <span>
                    <strong>• The official college email ID is permitted for accessing this application.</strong>
                  </span>
                </span>
              </div>

              {domainBlocked && (
                <div id="domainBlockedCard" className="domain-blocked-card">
                  <div className="domain-blocked-icon">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
                    </svg>
                  </div>
                  <div className="domain-blocked-title">Official College Email Required</div>
                  <p className="domain-blocked-text">
                    Registration is strictly restricted to official college email IDs. Personal email accounts (like Gmail, Yahoo, Outlook) cannot be used to create an account.
                  </p>
                </div>
              )}

              <form id="registerForm" onSubmit={handleRegister}>
                <div className="register-grid">
                  <div className="form-group">
                    <label htmlFor="regName">Full Name</label>
                    <input
                      type="text"
                      id="regName"
                      className={fieldErrors.regName ? 'cf-input-error' : undefined}
                      placeholder="e.g. John Doe"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                    {fieldErrors.regName && (
                      <span className="cf-field-error" style={{ display: 'block' }}>
                        {fieldErrors.regName}
                      </span>
                    )}
                  </div>
                  <div className="form-group">
                    <label htmlFor="regRollNo">Roll Number</label>
                    <input
                      type="text"
                      id="regRollNo"
                      className={fieldErrors.regRollNo ? 'cf-input-error' : undefined}
                      placeholder="e.g. 2026CS123"
                      required
                      value={rollNo}
                      onChange={(e) => setRollNo(e.target.value)}
                    />
                    {fieldErrors.regRollNo && (
                      <span className="cf-field-error" style={{ display: 'block' }}>
                        {fieldErrors.regRollNo}
                      </span>
                    )}
                  </div>
                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label htmlFor="regEmail">Email Address</label>
                    <input
                      type="email"
                      id="regEmail"
                      className={fieldErrors.regEmail ? 'cf-input-error' : undefined}
                      placeholder="e.g. yourname.roll@college.edu.in"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                    {fieldErrors.regEmail && (
                      <span className="cf-field-error" style={{ display: 'block' }}>
                        {fieldErrors.regEmail}
                      </span>
                    )}
                  </div>
                  <div className="form-group">
                    <label htmlFor="regPhone">
                      Phone Number <span style={{ color: 'var(--danger)' }}>*</span>
                    </label>
                    <input
                      type="tel"
                      id="regPhone"
                      className={fieldErrors.regPhone ? 'cf-input-error' : undefined}
                      placeholder="9876543210"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                    {fieldErrors.regPhone && (
                      <span className="cf-field-error" style={{ display: 'block' }}>
                        {fieldErrors.regPhone}
                      </span>
                    )}
                  </div>
                  <div className="form-group">
                    <label htmlFor="regPassword">Password</label>
                    <div className="password-wrapper">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        id="regPassword"
                        className={fieldErrors.regPassword ? 'cf-input-error' : undefined}
                        placeholder="Create a strong password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        className="eye-btn"
                        onClick={() => setShowPassword((prev) => !prev)}
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      </button>
                    </div>
                    <PasswordMeter password={password} />
                    {fieldErrors.regPassword && (
                      <span className="cf-field-error" style={{ display: 'block' }}>
                        {fieldErrors.regPassword}
                      </span>
                    )}
                  </div>
                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label htmlFor="regConfirmPassword">Confirm Password</label>
                    <div className="password-wrapper">
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        id="regConfirmPassword"
                        className={fieldErrors.regConfirmPassword ? 'cf-input-error' : undefined}
                        placeholder="Re-enter your password"
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        className="eye-btn"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      </button>
                    </div>
                    {fieldErrors.regConfirmPassword && (
                      <span className="cf-field-error" style={{ display: 'block' }}>
                        {fieldErrors.regConfirmPassword}
                      </span>
                    )}
                  </div>
                </div>

                {regError && (
                  <div id="regError" className="form-error" style={{ marginTop: '16px' }}>
                    {regError}
                  </div>
                )}

                <button
                  type="submit"
                  className="btn-primary btn-full"
                  id="regSubmitBtn"
                  disabled={regLoading}
                  style={{ marginTop: '20px' }}
                >
                  <span id="regBtnText">
                    {regLoading ? 'Sending Verification Code...' : 'Verify Email & Create Account →'}
                  </span>
                </button>
              </form>

              <div className="signup-link">
                <p>
                  Already have an account? <Link to="/login">Sign in instead →</Link>
                </p>
              </div>

              <p className="auth-footer-note">© 2026 CampusFix. All rights reserved.</p>
            </div>
          )}

          {step === 'otp' && (
            <div className="auth-panel" id="otpRegisterPanel">
              <button className="back-btn" type="button" onClick={backToRegisterForm}>
                ← Back to Edit Details
              </button>

              <div className="otp-card">
                <div className="otp-header-icon">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.69 3.43a2 2 0 0 1 1.79-2.18h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                </div>
                <h2 className="auth-panel-title">Verify Your Phone Number</h2>
                <p className="auth-panel-sub" style={{ marginBottom: '8px' }}>
                  We have sent a 6-digit verification code via SMS to:
                </p>
                <div id="otpTargetEmail" className="otp-email-target">
                  {otpTargetDisplay}
                </div>

                <OtpInputs
                  values={otpValues}
                  onChange={setOtpValues}
                  onComplete={(code) => submitOtpAndRegister(code)}
                  shake={otpShake}
                />

                <div className="otp-timer-box">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                  <span>
                    Expires in{' '}
                    <strong id="otpCountdown" className="otp-timer-highlight">
                      {countdownText}
                    </strong>
                  </span>
                </div>

                {otpError && (
                  <div id="otpError" className="form-error" style={{ marginBottom: '16px' }}>
                    {otpError}
                  </div>
                )}

                <button
                  type="button"
                  className="btn-primary btn-full"
                  id="verifyOtpBtn"
                  disabled={verifyLoading}
                  style={verifyBtnSuccess ? { background: '#10b981' } : undefined}
                  onClick={() => submitOtpAndRegister()}
                >
                  <span id="verifyOtpBtnText">{verifyBtnText}</span>
                </button>

                <div style={{ marginTop: '18px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  Didn&apos;t receive the email?{' '}
                  <button
                    type="button"
                    className="otp-resend-link"
                    id="resendOtpBtn"
                    disabled={resendDisabled}
                    style={{ opacity: resendDisabled ? 0.5 : 1 }}
                    onClick={resendRegistrationOtp}
                  >
                    {resendText}
                  </button>
                </div>
              </div>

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
