import React, { createContext, useContext, useState, useCallback, useRef } from 'react';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const [alertState, setAlertState] = useState({
    open: false,
    title: 'Notification',
    message: '',
    isHtml: false
  });
  const [confirmState, setConfirmState] = useState({
    open: false,
    title: 'Confirm Action',
    message: ''
  });
  const confirmCbRef = useRef(null);
  const [toasts, setToasts] = useState([]);

  const showAlert = useCallback((titleOrMsg, msg, options = {}) => {
    const hasTwo = msg !== undefined;
    setAlertState({
      open: true,
      title: hasTwo ? titleOrMsg : 'Notification',
      message: hasTwo ? msg : titleOrMsg,
      isHtml: Boolean(options.isHtml)
    });
  }, []);

  const closeAlert = useCallback(() => {
    setAlertState((prev) => ({ ...prev, open: false }));
  }, []);

  const showConfirm = useCallback((titleOrMsg, msgOrCallback, callbackArg) => {
    let title = 'Confirm Action';
    let message = '';
    let callback = null;
    if (typeof msgOrCallback === 'function') {
      message = titleOrMsg;
      callback = msgOrCallback;
    } else {
      title = titleOrMsg;
      message = msgOrCallback;
      callback = callbackArg;
    }
    confirmCbRef.current = callback;
    setConfirmState({ open: true, title, message });
  }, []);

  const handleConfirmResult = useCallback((confirmed) => {
    setConfirmState((prev) => ({ ...prev, open: false }));
    const cb = confirmCbRef.current;
    confirmCbRef.current = null;
    if (confirmed && typeof cb === 'function') {
      cb();
    }
  }, []);

  const showToast = useCallback((htmlText, type = 'info', duration = 4500) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, htmlText, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <NotificationContext.Provider
      value={{
        showAlert,
        closeAlert,
        showConfirm,
        showToast
      }}
    >
      {children}

      {/* Global Alert Modal */}
      <div
        id="globalAlertModal"
        className={`modal${alertState.open ? '' : ' hidden'}`}
        style={{ zIndex: 9999 }}
      >
        <div className="modal-content" style={{ maxWidth: '380px' }}>
          <div className="modal-header" style={{ marginBottom: '12px' }}>
            <h3 className="modal-title" id="globalAlertTitle">
              {alertState.title}
            </h3>
            <button className="modal-close-btn" onClick={closeAlert}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
          {alertState.isHtml ? (
            <div
              id="globalAlertMsg"
              style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '24px', lineHeight: 1.6 }}
              dangerouslySetInnerHTML={{ __html: alertState.message }}
            />
          ) : (
            <p
              id="globalAlertMsg"
              style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '24px', lineHeight: 1.6, whiteSpace: 'pre-line' }}
            >
              {alertState.message}
            </p>
          )}
          <button className="btn-primary btn-full" onClick={closeAlert}>
            OK
          </button>
        </div>
      </div>

      {/* Global Confirm Modal */}
      <div
        id="globalConfirmModal"
        className={`modal${confirmState.open ? '' : ' hidden'}`}
        style={{ zIndex: 9999 }}
      >
        <div className="modal-content" style={{ maxWidth: '380px' }}>
          <div className="modal-header" style={{ marginBottom: '12px' }}>
            <h3 className="modal-title" id="globalConfirmTitle">
              {confirmState.title}
            </h3>
          </div>
          <p
            id="globalConfirmMsg"
            style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '24px', lineHeight: 1.6 }}
          >
            {confirmState.message}
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button className="btn-ghost" onClick={() => handleConfirmResult(false)}>
              Cancel
            </button>
            <button
              id="globalConfirmYesBtn"
              className="btn-primary"
              onClick={() => handleConfirmResult(true)}
              style={{ background: 'var(--danger)' }}
            >
              Yes, Proceed
            </button>
          </div>
        </div>
      </div>

      {/* Toast Container */}
      {toasts.length > 0 && (
        <div
          id="cfToastContainer"
          style={{
            position: 'fixed',
            top: '24px',
            right: '24px',
            zIndex: 99999,
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            pointerEvents: 'none'
          }}
        >
          {toasts.map((t) => {
            const borderColor =
              t.type === 'danger'
                ? 'var(--danger, #ef4444)'
                : t.type === 'warning'
                ? '#f59e0b'
                : 'var(--accent, #6366f1)';
            return (
              <div
                key={t.id}
                className="cf-toast-item"
                style={{
                  pointerEvents: 'auto',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  background: 'var(--bg-card, #1e293b)',
                  color: 'var(--text-primary, #ffffff)',
                  border: '1px solid var(--border-color, rgba(255,255,255,0.12))',
                  borderLeft: `4px solid ${borderColor}`,
                  borderRadius: '8px',
                  padding: '12px 18px',
                  fontSize: '0.86rem',
                  boxShadow: '0 10px 25px -5px rgba(0,0,0,0.5), 0 0 15px rgba(245, 158, 11, 0.25)',
                  maxWidth: '380px'
                }}
              >
                <div style={{ flex: 1, lineHeight: 1.4 }} dangerouslySetInnerHTML={{ __html: t.htmlText }} />
                <button
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    fontSize: '16px',
                    padding: '2px 6px'
                  }}
                  onClick={() => removeToast(t.id)}
                >
                  ✕
                </button>
              </div>
            );
          })}
        </div>
      )}
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotification must be used inside NotificationProvider');
  return ctx;
}
