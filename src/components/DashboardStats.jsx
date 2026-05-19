import React from 'react';
import './DashboardStats.css';

export default function DashboardStats({ agents, lastSync }) {
  const statsByStatus = {
    online: agents.filter(a => a.status === 'connected').length,
    idle: agents.filter(a => a.status === 'idle').length,
    busy: agents.filter(a => a.status === 'busy').length,
    done: agents.filter(a => a.status === 'done').length,
    error: agents.filter(a => a.status === 'error').length,
    offline: agents.filter(a => a.status === 'offline').length,
  };

  const stats = [
    { label: 'Total', value: agents.length, color: '#e2e8f0' },
    { label: 'Online', value: statsByStatus.online, color: '#3fb950' },
    { label: 'Busy', value: statsByStatus.busy, color: '#d4a574' },
    { label: 'Done', value: statsByStatus.done, color: '#56d364' },
    { label: 'Error', value: statsByStatus.error, color: '#f85149' },
  ];

  const formatTime = (timestamp) => {
    if (!timestamp) return 'never';
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (seconds < 60) return 'just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="dashboard-stats">
      <div className="stats-grid">
        {stats.map((stat, idx) => (
          <div key={idx} className="stat-card">
            <div className="stat-label">{stat.label}</div>
            <div className="stat-value" style={{ color: stat.color }}>
              {stat.value}
            </div>
          </div>
        ))}
      </div>
      <div className="sync-info">
        Last sync: {formatTime(lastSync)}
      </div>
    </div>
  );
}
