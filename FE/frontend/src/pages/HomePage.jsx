import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import Footer from '../components/Footer.jsx';

export default function HomePage() {
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSending, setContactSending] = useState(false);
  const [contactSuccess, setContactSuccess] = useState(false);

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.style.opacity = '1';
            e.target.style.transform = 'translateY(0)';
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
    );

    const els = document.querySelectorAll(
      '.prob-card,.feat-card,.role-new-card,.process-step,.bento-card,.sb-item'
    );
    els.forEach((el) => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(20px)';
      el.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
      obs.observe(el);
    });

    return () => obs.disconnect();
  }, []);

  const handleContactSubmit = (e) => {
    e.preventDefault();
    setContactSending(true);
    setTimeout(() => {
      setContactSending(false);
      setContactSuccess(true);
      setContactName('');
      setContactEmail('');
      setContactSubject('');
      setContactMessage('');
      setTimeout(() => setContactSuccess(false), 5000);
    }, 1200);
  };

  return (
    <>
      <Navbar />

      {/* HERO */}
      <section className="hero" id="home" style={{ minHeight: '100vh', padding: '110px 24px 72px', display: 'flex', alignItems: 'center' }}>
        <div className="hero-noise" />

        <div
          className="hero-inner"
          style={{
            maxWidth: '1200px',
            margin: '0 auto',
            width: '100%',
            display: 'grid',
            gridTemplateColumns: '1fr 1.05fr',
            gap: '56px',
            alignItems: 'center',
            position: 'relative',
            zIndex: 2
          }}
        >
          <div>
            <div className="hero-badge">
              <span
                style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  background: '#6366f1',
                  boxShadow: '0 0 8px #6366f1',
                  animation: 'pulse 2s infinite',
                  flexShrink: 0
                }}
              />
              Campus Issue Management System
            </div>

            <h1 className="hero-title">
              Stop chasing
              <br />
              <span className="ht-accent">maintenance staff.</span>
              <br />
              <span className="line-muted">Let the system do it.</span>
            </h1>

            <p className="hero-sub">
              CampusFix turns untracked verbal complaints into accountable, routed, deadline-bound tasks — with real-time status visible to everyone.
            </p>

            <div className="hero-cta">
              <Link to="/login" className="btn-primary">
                Get Started →
              </Link>
              <a href="#how" className="btn-ghost">
                See how it works
              </a>
            </div>

            <div className="hero-pills">
              <div className="hero-pill">
                <span className="hero-pill-dot hp-indigo" />4 user roles
              </div>
              <div className="hero-pill">
                <span className="hero-pill-dot hp-green" />Smart duplicate detection
              </div>
              <div className="hero-pill">
                <span className="hero-pill-dot hp-amber" />GPS-verified attendance
              </div>
            </div>
          </div>

          <div className="hero-bento">
            <div className="bento-card bento-main">
              <div className="bento-label">Live Campus Overview</div>
              <div className="bento-stat-row">
                <div className="bento-stat">
                  <div className="bento-stat-num" style={{ color: '#818cf8' }}>
                    1,284
                  </div>
                  <div className="bento-stat-lbl">Total Issues</div>
                </div>
                <div className="bento-stat">
                  <div className="bento-stat-num" style={{ color: '#10b981' }}>
                    1,021
                  </div>
                  <div className="bento-stat-lbl">Resolved</div>
                </div>
                <div className="bento-stat">
                  <div className="bento-stat-num" style={{ color: '#f59e0b' }}>
                    163
                  </div>
                  <div className="bento-stat-lbl">Pending</div>
                </div>
                <div className="bento-stat">
                  <div className="bento-stat-num" style={{ color: '#f43f5e' }}>
                    22
                  </div>
                  <div className="bento-stat-lbl">Overdue</div>
                </div>
              </div>
            </div>

            <div className="bento-card" style={{ minHeight: '220px' }}>
              <div className="bento-label">By Department</div>
              <div className="bento-bar-list">
                <div className="bento-bar-item">
                  <span className="bento-bar-name">Electrical</span>
                  <div className="bento-track">
                    <div className="bento-fill" style={{ width: '82%' }} />
                  </div>
                  <span className="bento-bar-pct">82%</span>
                </div>
                <div className="bento-bar-item">
                  <span className="bento-bar-name">IT</span>
                  <div className="bento-track">
                    <div className="bento-fill" style={{ width: '67%' }} />
                  </div>
                  <span className="bento-bar-pct">67%</span>
                </div>
                <div className="bento-bar-item">
                  <span className="bento-bar-name">Plumbing</span>
                  <div className="bento-track">
                    <div className="bento-fill g" style={{ width: '48%' }} />
                  </div>
                  <span className="bento-bar-pct">48%</span>
                </div>
                <div className="bento-bar-item">
                  <span className="bento-bar-name">Civil</span>
                  <div className="bento-track">
                    <div className="bento-fill a" style={{ width: '31%' }} />
                  </div>
                  <span className="bento-bar-pct">31%</span>
                </div>
              </div>
            </div>

            <div className="bento-card" style={{ minHeight: '220px' }}>
              <div className="bento-label">Recent Activity</div>
              <div className="bento-activity">
                <div className="bento-activity-item">
                  <span className="ba-dot" style={{ background: '#10b981' }} />
                  <span className="ba-text">Fan fixed in Lab 2</span>
                  <span className="bento-badge bb-green">Closed</span>
                </div>
                <div className="bento-activity-item">
                  <span className="ba-dot" style={{ background: '#f59e0b' }} />
                  <span className="ba-text">Water supply Block B</span>
                  <span className="bento-badge bb-orange">In Progress</span>
                </div>
                <div className="bento-activity-item">
                  <span className="ba-dot" style={{ background: '#f43f5e' }} />
                  <span className="ba-text">Wi-Fi corridor offline</span>
                  <span className="bento-badge bb-red">Overdue</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* STATS BAND */}
      <div className="stats-band">
        <div className="stats-band-inner">
          <div className="sb-item">
            <div className="sb-num">4</div>
            <div className="sb-label">User Roles</div>
          </div>
          <div className="sb-item">
            <div className="sb-num">7</div>
            <div className="sb-label">Departments</div>
          </div>
          <div className="sb-item">
            <div className="sb-num">80%</div>
            <div className="sb-label">Faster Resolution</div>
          </div>
          <div className="sb-item">
            <div className="sb-num">0</div>
            <div className="sb-label">Forgotten Complaints</div>
          </div>
        </div>
      </div>

      {/* HOW IT WORKS */}
      <section style={{ padding: '100px 0', background: 'var(--bg-page)' }} id="how">
        <div className="container">
          <div className="section-header">
            <span className="section-tag">The Process</span>
            <h2 className="section-title">From complaint to closed — in 4 steps.</h2>
            <p className="section-subtitle">Every issue follows the same accountable loop. Nothing falls through the cracks.</p>
          </div>

          <div className="process-grid">
            <div className="process-step">
              <div className="ps-number">1</div>
              <h3 className="ps-title">Student Files Report</h3>
              <p className="ps-desc">Choose category, location, urgency. Duplicate check happens instantly — upvote instead of filing again.</p>
            </div>
            <div className="process-step">
              <div className="ps-number">2</div>
              <h3 className="ps-title">Auto-Routed to Dept</h3>
              <p className="ps-desc">Complaint lands directly in the right department&apos;s queue. No manual forwarding, no lost emails.</p>
            </div>
            <div className="process-step">
              <div className="ps-number">3</div>
              <h3 className="ps-title">Staff Assigned &amp; Working</h3>
              <p className="ps-desc">Dept Head assigns to an employee with a deadline. Employee marks it done from their portal.</p>
            </div>
            <div className="process-step">
              <div className="ps-number">4</div>
              <h3 className="ps-title">Student Confirms Fix</h3>
              <p className="ps-desc">Only the original student can truly close the issue. If unsatisfied, they reopen with a reason.</p>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section style={{ padding: '100px 0', background: 'var(--bg-surface)' }} id="features">
        <div className="container">
          <div className="section-header">
            <span className="section-tag">Features</span>
            <h2 className="section-title">Everything you need to run a campus.</h2>
            <p className="section-subtitle">Not just a complaint box. A full infrastructure management system.</p>
          </div>

          <div className="features-bento">
            <div className="feat-card featured">
              <div className="feat-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <h3>Geo-Verified Attendance</h3>
              <p>
                Employees clock in and out only when physically on campus. GPS verifies presence at Chitkara University in real time. Off-campus departures during shift are auto-detected.
              </p>
              <div className="feat-big-num">500m</div>
              <div className="feat-big-label">Geofence radius around campus</div>
            </div>

            <div className="feat-card">
              <div className="feat-icon" style={{ background: 'rgba(16,185,129,0.1)', color: '#10b981' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="1 4 1 10 7 10" />
                  <polyline points="23 20 23 14 17 14" />
                  <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4-4.64 4.36A9 9 0 0 1 3.51 15" />
                </svg>
              </div>
              <h3>Duplicate Detection</h3>
              <p>Same location + same category = duplicate. Students upvote the existing complaint instead, reducing noise and increasing signal.</p>
            </div>

            <div className="feat-card">
              <div className="feat-icon" style={{ background: 'rgba(245,158,11,0.1)', color: '#f59e0b' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              </div>
              <h3>Deadline Tracking</h3>
              <p>Dept Heads set deadlines when assigning. Overdue tasks are auto-flagged in red across all dashboards.</p>
            </div>

            <div className="feat-card">
              <div className="feat-icon" style={{ background: 'rgba(56,189,248,0.1)', color: '#38bdf8' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="20" x2="18" y2="10" />
                  <line x1="12" y1="20" x2="12" y2="4" />
                  <line x1="6" y1="20" x2="6" y2="14" />
                </svg>
              </div>
              <h3>Real Analytics</h3>
              <p>Complaint volume by department, location, and time period. Spot patterns before they become crises.</p>
            </div>

            <div className="feat-card">
              <div className="feat-icon" style={{ background: 'rgba(244,63,94,0.1)', color: '#f43f5e' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="12" y1="1" x2="12" y2="23" />
                  <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                </svg>
              </div>
              <h3>Payslip Generation</h3>
              <p>Dept Heads generate payslips with basic salary, allowances, and deductions. Employees download their own printable invoices.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ROLES */}
      <section style={{ padding: '100px 0', background: 'var(--bg-page)' }} id="roles">
        <div className="container">
          <div className="section-header">
            <span className="section-tag">Who Uses It</span>
            <h2 className="section-title">Built for every person on campus.</h2>
            <p className="section-subtitle">Four distinct portals. Each role sees exactly what they need — nothing more, nothing less.</p>
          </div>

          <div className="roles-new-grid" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
            <div className="role-new-card rnc-student">
              <div className="rnc-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </div>
              <div className="rnc-title">Student</div>
              <div className="rnc-sub">The Reporter</div>
              <ul className="rnc-list">
                <li>File &amp; track complaints</li>
                <li>Upvote duplicate issues</li>
                <li>See assigned staff live</li>
                <li>Confirm or reopen fixes</li>
              </ul>
            </div>

            <div className="role-new-card rnc-dept">
              <div className="rnc-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2" y="7" width="20" height="14" rx="2" />
                  <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                </svg>
              </div>
              <div className="rnc-title">Dept Head</div>
              <div className="rnc-sub">The Manager</div>
              <ul className="rnc-list">
                <li>Assign to employees</li>
                <li>Set deadlines</li>
                <li>Manage attendance &amp; leaves</li>
                <li>Generate payslips</li>
              </ul>
            </div>

            <div className="role-new-card rnc-employee">
              <div className="rnc-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14.5 10c-.83 0-1.5-.67-1.5-1.5v-5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5v5c0 .83-.67 1.5-1.5 1.5z" />
                  <path d="M20.5 10H19V8.5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z" />
                  <path d="M9.5 14c.83 0 1.5.67 1.5 1.5v5c0 .83-.67 1.5-1.5 1.5S8 21.33 8 20.5v-5c0-.83.67-1.5 1.5-1.5z" />
                  <path d="M3.5 14H5v1.5c0 .83-.67 1.5-1.5 1.5S2 16.33 2 15.5 2.67 14 3.5 14z" />
                </svg>
              </div>
              <div className="rnc-title">Employee</div>
              <div className="rnc-sub">The Doer</div>
              <ul className="rnc-list">
                <li>See assigned tasks</li>
                <li>GPS clock in/out</li>
                <li>Apply for leave</li>
                <li>View payslips</li>
              </ul>
            </div>

            <div className="role-new-card rnc-admin">
              <div className="rnc-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                </svg>
              </div>
              <div className="rnc-title">Admin</div>
              <div className="rnc-sub">Full Control</div>
              <ul className="rnc-list">
                <li>Campus-wide analytics</li>
                <li>Manage departments</li>
                <li>Create &amp; deactivate users</li>
                <li>Manage locations</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* PROBLEMS */}
      <section style={{ padding: '100px 0', background: 'var(--bg-surface)' }}>
        <div className="container">
          <div className="section-header">
            <span className="section-tag">The Problem Space</span>
            <h2 className="section-title">Campus infrastructure is broken.</h2>
            <p className="section-subtitle">Here&apos;s exactly what CampusFix replaces.</p>
          </div>

          <div className="problems-new-grid">
            <div className="prob-card">
              <div className="prob-num">01</div>
              <h3>Verbal complaints evaporate</h3>
              <p>Telling the warden in passing means the issue exists nowhere in writing. It gets forgotten in 48 hours.</p>
            </div>
            <div className="prob-card">
              <div className="prob-num">02</div>
              <h3>No tracking after reporting</h3>
              <p>Was it registered? Who has it? When will it be fixed? The student has zero visibility after submitting.</p>
            </div>
            <div className="prob-card">
              <div className="prob-num">03</div>
              <h3>No one knows who to contact</h3>
              <p>Warden? Maintenance? IT? Electrical? The hierarchy is unclear and varies by department.</p>
            </div>
            <div className="prob-card">
              <div className="prob-num">04</div>
              <h3>10 students, 10 duplicate reports</h3>
              <p>One broken cooler generates 10 separate complaints. Without detection, all 10 get routed independently.</p>
            </div>
            <div className="prob-card">
              <div className="prob-num">05</div>
              <h3>Zero accountability on deadlines</h3>
              <p>Complaints stay open indefinitely. No SLA, no escalation, no pressure. The staff feels no urgency.</p>
            </div>
            <div className="prob-card prob-solution" style={{ gridColumn: '1/-1' }}>
              <div className="prob-num">→</div>
              <h3>CampusFix solves all of this</h3>
              <p>
                Structured reporting → auto routing → staff assignment with deadlines → GPS-verified work → student confirmation. Every step is tracked, every person is accountable.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CONTACT */}
      <section style={{ padding: '100px 0', background: 'var(--bg-page)' }} id="contact">
        <div className="container">
          <div className="contact-new-grid">
            <div className="contact-left">
              <span className="section-tag">Get In Touch</span>
              <h2>Talk to us.</h2>
              <p>Have feedback on CampusFix, found a bug, or want to know more about the project? Drop a message and we&apos;ll get back to you.</p>
              <div className="contact-detail">
                <div className="cd-icon">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                    <polyline points="22,6 12,13 2,6" />
                  </svg>
                </div>
                campusfix@college.edu
              </div>
              <div className="contact-detail">
                <div className="cd-icon">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                </div>
                Dept. of Computer Science, Chitkara University
              </div>
            </div>

            <form className="contact-form-new" id="contactForm" onSubmit={handleContactSubmit}>
              <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <div className="form-group">
                  <label htmlFor="contactName">Your Name</label>
                  <input
                    type="text"
                    id="contactName"
                    placeholder="Satyam Chhabra"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="contactEmail">Email</label>
                  <input
                    type="email"
                    id="contactEmail"
                    placeholder="you@chitkara.edu.in"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-group" style={{ marginBottom: '16px' }}>
                <label htmlFor="contactSubject">Subject</label>
                <input
                  type="text"
                  id="contactSubject"
                  placeholder="What's this about?"
                  required
                  value={contactSubject}
                  onChange={(e) => setContactSubject(e.target.value)}
                />
              </div>
              <div className="form-group" style={{ marginBottom: '20px' }}>
                <label htmlFor="contactMessage">Message</label>
                <textarea
                  id="contactMessage"
                  rows={4}
                  placeholder="Describe your feedback or question..."
                  required
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                />
              </div>
              <button type="submit" className="btn-primary btn-full" disabled={contactSending}>
                {contactSending ? 'Sending...' : 'Send Message →'}
              </button>
              {contactSuccess && (
                <div id="contactSuccess" className="form-success" style={{ marginTop: '12px', display: 'block' }}>
                  Message sent! We&apos;ll get back to you soon.
                </div>
              )}
            </form>
          </div>
        </div>
      </section>

      <Footer />
    </>
  );
}
