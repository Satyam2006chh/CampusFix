import React, { useRef } from 'react';

export default function OtpInputs({ values, onChange, onComplete, shake = false, autoFocusFirst = true }) {
  const inputRefs = useRef([]);

  const handleKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !values[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  const handleChange = (idx, e) => {
    const val = e.target.value.replace(/[^0-9]/g, '');
    const next = [...values];
    next[idx] = val ? val[0] : '';
    onChange(next);
    if (next[idx] && idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }
    const full = next.join('');
    if (full.length === 6 && onComplete) {
      onComplete(full);
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const paste = (e.clipboardData || window.clipboardData).getData('text').replace(/[^0-9]/g, '');
    if (paste.length > 0) {
      const next = Array.from({ length: 6 }, (_, i) => paste[i] || '');
      onChange(next);
      const lastIdx = Math.min(paste.length - 1, 5);
      inputRefs.current[lastIdx]?.focus();
      if (paste.length >= 6 && onComplete) {
        onComplete(next.join(''));
      }
    }
  };

  return (
    <div className="otp-inputs-row">
      {values.map((val, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputRefs.current[idx] = el;
          }}
          type="text"
          maxLength={1}
          className={`otp-box${shake ? ' shake' : ''}`}
          inputMode="numeric"
          pattern="[0-9]*"
          autoFocus={autoFocusFirst && idx === 0}
          value={val}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onChange={(e) => handleChange(idx, e)}
          onPaste={handlePaste}
        />
      ))}
    </div>
  );
}
