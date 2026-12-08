import React from 'react';

export default function AuthLeftPanel({ titleLine1, titleAccent, subtitle, features = [] }) {
  return (
    <div className="auth-left">
      <div className="auth-brand">
        <svg width="36" height="36" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect width="40" height="40" rx="10" fill="#4f46e5" />
          <path
            d="M20 9L11 13V19C11 24.2 15 29.1 20 30.3C25 29.1 29 24.2 29 19V13L20 9Z"
            fill="white"
            fillOpacity="0.1"
            stroke="white"
            strokeWidth="1"
            strokeOpacity="0.3"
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

      <h1 className="auth-left-title">
        {titleLine1}
        <br />
        <span className="gradient-text">{titleAccent}</span>
      </h1>
      <p className="auth-left-sub">{subtitle}</p>

      <div className="auth-left-features">
        {features.map((feat, idx) => (
          <div className="auth-feat" key={idx}>
            <span className="af-icon">{feat.icon}</span>
            {feat.text}
          </div>
        ))}
      </div>
    </div>
  );
}
