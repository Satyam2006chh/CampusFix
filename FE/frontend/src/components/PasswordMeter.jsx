import React from 'react';
import { PW_RULES } from '../utils/helpers.js';

export default function PasswordMeter({ password = '' }) {
  const results = PW_RULES.map((r) => ({ ...r, ok: r.re.test(password) }));
  const passed = results.filter((r) => r.ok).length;
  const pct = (passed / PW_RULES.length) * 100;

  let barClass = 'cf-bar-weak';
  if (passed <= 1) barClass = 'cf-bar-weak';
  else if (passed <= 3) barClass = 'cf-bar-fair';
  else if (passed === 4) barClass = 'cf-bar-good';
  else barClass = 'cf-bar-strong';

  return (
    <div className="cf-pw-meter">
      <div className="cf-pw-bar-track">
        <div className={`cf-pw-bar ${barClass}`} style={{ width: `${pct}%` }} />
      </div>
      <ul className="cf-pw-rules">
        {results.map((r) => (
          <li key={r.id} className={`cf-rule${r.ok ? ' cf-rule-pass' : ''}`}>
            <span className="cf-rule-icon">{r.ok ? '✓' : '✕'}</span> {r.text}
          </li>
        ))}
      </ul>
    </div>
  );
}
