import React from 'react';

const STATUS_MAP = {
  Pending: 'status-pending',
  'In Progress': 'status-progress',
  'Waiting Confirmation': 'status-waiting',
  Closed: 'status-closed',
  Reopened: 'status-reopened',
  Overdue: 'status-overdue'
};

export function StatusBadge({ status, classNameOverride }) {
  const cls = classNameOverride || STATUS_MAP[status] || 'status-pending';
  return <span className={`status-badge ${cls}`}>{status}</span>;
}

export function DeadlineBadge({ deadline, status, compact = false }) {
  if (!deadline) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dDay = new Date(`${deadline}T00:00:00`);
  const diff = Math.round((dDay - today) / (1000 * 60 * 60 * 24));

  if (status === 'Closed' || status === 'Resolved' || (compact && status === 'Waiting Confirmation')) {
    return diff < 0 ? <span className="deadline-badge overdue">Deadline crossed</span> : null;
  }

  if (status === 'Overdue' || diff < 0) {
    const n = Math.abs(diff);
    return (
      <span className="deadline-badge overdue">
        {compact ? `${n}d overdue` : `${n} day${n !== 1 ? 's' : ''} overdue`}
      </span>
    );
  }
  if (diff === 0) return <span className="deadline-badge due-today">Due today</span>;
  if (diff <= 2) {
    return (
      <span className="deadline-badge soon">
        {compact ? `${diff}d left` : `${diff} day${diff !== 1 ? 's' : ''} left`}
      </span>
    );
  }
  return (
    <span className="deadline-badge normal">
      {compact ? `${diff}d left` : `${diff} days left`}
    </span>
  );
}
