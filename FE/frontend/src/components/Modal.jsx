import React from 'react';

export default function Modal({ open, onClose, title, subtitle, titleStyle, maxWidth, children, footer, headerExtra }) {
  if (!open) return null;
  return (
    <div className="modal">
      <div className="modal-content" style={maxWidth ? { maxWidth } : undefined}>
        {(title || onClose) && (
          <div className="modal-header">
            {headerExtra || (
              <div>
                {title && (
                  <h3 className="modal-title" style={titleStyle}>
                    {title}
                  </h3>
                )}
                {subtitle && <p className="modal-subtitle">{subtitle}</p>}
              </div>
            )}
            {onClose && (
              <button className="modal-close-btn" onClick={onClose} type="button">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
          </div>
        )}
        {children}
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}
