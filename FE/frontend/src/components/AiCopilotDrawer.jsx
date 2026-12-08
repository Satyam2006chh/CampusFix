import React, { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../api/client.js';
import { formatAiResponse } from '../utils/helpers.js';

const SUGGESTED_QUERIES = [
  { label: 'Overdue Complaints', query: 'Which department has the most overdue complaints this week?' },
  { label: 'Late Dept Heads', query: 'How many department heads arrived late today?' },
  { label: 'Hotspot Block', query: 'Which campus block has the highest number of complaints?' },
  { label: 'Avg Resolution Time', query: 'What is the average complaint resolution time this month?' },
  { label: 'Pending Leaves', query: 'How many leave requests are pending approval?' }
];

export default function AiCopilotDrawer({ open, onClose }) {
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [sending, setSending] = useState(false);

  const inputRef = useRef(null);
  const chatBodyRef = useRef(null);

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => inputRef.current?.focus(), 150);
      return () => clearTimeout(t);
    }
  }, [open]);

  useEffect(() => {
    if (chatBodyRef.current) {
      chatBodyRef.current.scrollTop = chatBodyRef.current.scrollHeight;
    }
  }, [messages]);

  const sendQuery = async (questionText) => {
    const question = (questionText ?? inputValue).trim();
    if (!question || sending) return;

    const userId = `u-${Date.now()}`;
    const botId = `b-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: userId, role: 'user', text: question },
      { id: botId, role: 'assistant', loading: true }
    ]);
    setInputValue('');
    setSending(true);

    try {
      const res = await apiFetch('/ai/admin/copilot-query', {
        method: 'POST',
        body: JSON.stringify({ question })
      });
      if (!res || !res.success) throw new Error(res?.message || 'Failed to query copilot');

      setMessages((prev) =>
        prev.map((m) =>
          m.id === botId
            ? {
                ...m,
                loading: false,
                answer: res.answer,
                queryType: res.queryType,
                supportingData: res.supportingData,
                timestamp: res.timestamp || new Date().toLocaleTimeString()
              }
            : m
        )
      );
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === botId
            ? {
                ...m,
                loading: false,
                error: err.message || 'Unable to process query.'
              }
            : m
        )
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <div
        id="aiCopilotOverlay"
        className={open ? 'active' : 'hidden'}
        onClick={onClose}
        style={
          open
            ? { display: 'block', opacity: 1, visibility: 'visible', pointerEvents: 'auto' }
            : { display: 'none', opacity: 0, visibility: 'hidden', pointerEvents: 'none' }
        }
      />

      <aside
        id="aiCopilotDrawer"
        className={open ? 'open' : ''}
        style={{ right: open ? '0px' : '-520px', display: 'flex' }}
      >
        <div className="copilot-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, #6366f1, #a855f7)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontSize: '16px'
              }}
            >
              ✨
            </span>
            <div>
              <h3 style={{ fontSize: '1.02rem', fontWeight: 700, color: '#f8fafc', margin: 0 }}>Ask CampusFix AI</h3>
              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Real-time MongoDB Intelligence Copilot</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '18px', padding: '4px 8px' }}
          >
            ✕
          </button>
        </div>

        <div className="copilot-suggestions">
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              color: '#94a3b8',
              letterSpacing: '0.4px',
              display: 'block',
              marginBottom: '8px'
            }}
          >
            Suggested Inquiries
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {SUGGESTED_QUERIES.map((sq) => (
              <button key={sq.label} type="button" className="ai-pill-btn" onClick={() => sendQuery(sq.query)}>
                {sq.label}
              </button>
            ))}
          </div>
        </div>

        <div id="aiCopilotChatBody" ref={chatBodyRef} className="copilot-chat-body">
          <div className="ai-chat-bubble assistant">
            <p style={{ margin: '0 0 6px 0', fontWeight: 600, color: '#f8fafc' }}>Hello Administrator 👋</p>
            <p style={{ margin: 0, fontSize: '0.85rem', color: '#cbd5e1', lineHeight: 1.5 }}>
              I analyze verified campus data on complaints, department resolution velocity, geofence compliance, and staffing in real time. Select a quick query above or ask any operational question below.
            </p>
          </div>

          {messages.map((m) => {
            if (m.role === 'user') {
              return (
                <div key={m.id} className="ai-chat-bubble user">
                  {m.text}
                </div>
              );
            }
            if (m.loading) {
              return (
                <div key={m.id} className="ai-chat-bubble assistant">
                  <span className="ai-spin-icon">⚡</span> Analyzing live campus records...
                </div>
              );
            }
            if (m.error) {
              return (
                <div key={m.id} className="ai-chat-bubble assistant">
                  <span style={{ color: 'var(--danger)' }}>Error: {m.error}</span>
                </div>
              );
            }
            return (
              <div key={m.id} className="ai-chat-bubble assistant">
                <div
                  className="ai-response-formatted"
                  dangerouslySetInnerHTML={{ __html: formatAiResponse(m.answer) }}
                />
                {m.queryType === 'overdue' && m.supportingData?.tickets?.length > 0 && (
                  <div style={{ marginTop: '10px' }}>
                    <div
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: 'var(--text-muted)',
                        textTransform: 'uppercase',
                        marginBottom: '4px'
                      }}
                    >
                      Supporting Overdue Tickets:
                    </div>
                    <table>
                      <thead>
                        <tr>
                          <th>Title</th>
                          <th>Dept</th>
                          <th>Deadline</th>
                        </tr>
                      </thead>
                      <tbody>
                        {m.supportingData.tickets.slice(0, 5).map((t, idx) => (
                          <tr key={idx}>
                            <td>{t.title}</td>
                            <td>{t.dept}</td>
                            <td style={{ color: 'var(--danger)' }}>{t.deadline || 'N/A'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {m.queryType === 'attendance' && m.supportingData?.lateHeads?.length > 0 && (
                  <div style={{ marginTop: '10px' }}>
                    <div
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: 'var(--text-muted)',
                        textTransform: 'uppercase',
                        marginBottom: '4px'
                      }}
                    >
                      Late Department Heads Today:
                    </div>
                    <table>
                      <thead>
                        <tr>
                          <th>Head</th>
                          <th>Punch In</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {m.supportingData.lateHeads.map((h, idx) => (
                          <tr key={idx}>
                            <td>{h.name}</td>
                            <td>{h.clockIn}</td>
                            <td style={{ color: '#f59e0b' }}>{h.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '8px', textAlign: 'right' }}>
                  Verified via MongoDB at {m.timestamp}
                </div>
              </div>
            );
          })}
        </div>

        <div className="copilot-footer">
          <form
            id="aiCopilotForm"
            onSubmit={(e) => {
              e.preventDefault();
              sendQuery();
            }}
            style={{ display: 'flex', gap: '8px' }}
          >
            <input
              ref={inputRef}
              type="text"
              id="aiCopilotInput"
              placeholder="Ask about complaints, attendance, leaves..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              style={{
                flex: 1,
                padding: '10px 14px',
                fontSize: '0.86rem',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.18)',
                background: '#0b0d14',
                color: '#f8fafc'
              }}
            />
            <button
              type="submit"
              id="btnAiCopilotSend"
              className="btn-primary"
              disabled={sending}
              style={{
                padding: '0 16px',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}
