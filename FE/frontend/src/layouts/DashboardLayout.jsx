import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';

export default function DashboardLayout({
  navItems = [],
  activeTab,
  onTabChange,
  pageTitle,
  topbarActions,
  sidebarUserBlock,
  userName,
  userRoleLabel,
  userInitial,
  onLogout,
  children,
  afterMain
}) {
  const navigate = useNavigate();
  const { currentUser, clearSession } = useAuth();
  const { toggleTheme } = useTheme();

  const displayName = userName || currentUser?.name || 'User';
  const avatarChar = userInitial || displayName.charAt(0).toUpperCase();

  const handleLogout = () => {
    if (onLogout) {
      onLogout();
    } else {
      clearSession();
      navigate('/login');
    }
  };

  return (
    <div className="dash-body">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <svg width="28" height="28" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="40" height="40" rx="9" fill="#4f46e5" />
            <path
              d="M20 9L11 13V19C11 24.2 15 29.1 20 30.3C25 29.1 29 24.2 29 19V13L20 9Z"
              fill="white"
              fillOpacity="0.12"
              stroke="white"
              strokeWidth="1"
              strokeOpacity="0.25"
            />
            <path
              d="M23.5 14.5C22.1 13.1 20.1 12.7 18.3 13.5L20.8 16L19.5 17.3L17 14.8C16.2 16.6 16.6 18.6 18 20C19.2 21.2 20.9 21.6 22.5 21.1L25.5 24.1C25.9 24.5 26.5 24.5 26.9 24.1C27.3 23.7 27.3 23.1 26.9 22.7L23.9 19.7C24.4 18.1 24 16.4 23.5 14.5Z"
              fill="white"
            />
          </svg>
          <span className="logo-text">
            Campus<span>Fix</span>
          </span>
        </div>

        {sidebarUserBlock}

        <span className="sidebar-nav-label">Navigation</span>

        <ul className="sidebar-nav">
          {navItems.map((item) => (
            <li key={item.id}>
              <a
                href="#"
                className={`nav-item${activeTab === item.id ? ' active' : ''}`}
                data-tab={item.id}
                onClick={(e) => {
                  e.preventDefault();
                  onTabChange(item.id);
                }}
              >
                <span className="nav-icon">{item.icon}</span>
                <span>{item.label}</span>
                {item.badge > 0 && (
                  <span
                    className="nav-badge"
                    id={item.badgeId}
                    title={item.badgeTitle}
                    style={{ display: 'inline-flex' }}
                  >
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </a>
            </li>
          ))}
        </ul>

        <div className="sidebar-bottom">
          <div className="user-info">
            <div className="user-avatar" id="userAvatar">
              {avatarChar}
            </div>
            <div className="user-details">
              <span className="user-name" id="userNameDisplay">
                {displayName}
              </span>
              <span className="user-role">{userRoleLabel}</span>
            </div>
          </div>
          <button className="btn-logout" onClick={handleLogout}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            Log out
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <h2 className="topbar-title" id="pageTitle">
            {pageTitle}
          </h2>
          <div className="topbar-actions" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {topbarActions}
            <button className="dash-theme-btn" onClick={toggleTheme} aria-label="Toggle theme">
              <svg className="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
              <svg className="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="5" />
                <line x1="12" y1="1" x2="12" y2="3" />
                <line x1="12" y1="21" x2="12" y2="23" />
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                <line x1="1" y1="12" x2="3" y2="12" />
                <line x1="21" y1="12" x2="23" y2="12" />
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
              </svg>
            </button>
          </div>
        </header>

        <div className="content-wrapper">{children}</div>
      </main>

      {afterMain}
    </div>
  );
}
