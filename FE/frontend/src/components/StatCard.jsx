import React from 'react';

export default function StatCard({
  title,
  value,
  icon,
  iconColor = 'indigo',
  cardStyle,
  titleStyle,
  valueStyle,
  iconBoxStyle,
  valueId
}) {
  return (
    <div className="stat-card" style={cardStyle}>
      <div className="sc-left">
        <div className="sc-header">
          <span className="sc-title" style={titleStyle}>
            {title}
          </span>
        </div>
        <span className="sc-value" id={valueId} style={valueStyle}>
          {value}
        </span>
      </div>
      <div className={`sc-icon-box${iconColor ? ` ${iconColor}` : ''}`} style={iconBoxStyle}>
        {icon}
      </div>
    </div>
  );
}
