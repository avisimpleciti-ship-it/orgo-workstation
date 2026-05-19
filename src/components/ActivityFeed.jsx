import React from 'react';
import { useStore } from '../store';
import './ActivityFeed.css';

export default function ActivityFeed({ style }) {
  const { ui } = useStore();
  const events = ui.activity_events || [];

  const getEventIcon = (event) => {
    switch (event.type) {
      case 'vps-state':
        return '🔗';
      case 'agent-discovered':
        return '🤖';
      case 'error':
        return '⚠️';
      case 'sync':
        return '🔄';
      default:
        return '📝';
    }
  };

  const formatTime = (timestamp) => {
    if (!timestamp) return '';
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
    <div className="activity-feed" style={style}>
      <h3>Activity Feed</h3>
      {events.length === 0 ? (
        <div className="activity-empty">
          <p>No events yet</p>
        </div>
      ) : (
        <ul className="activity-list">
          {events.map((event) => (
            <li key={event.id} className={`activity-item activity-${event.type}`}>
              <div className="activity-icon">{getEventIcon(event)}</div>
              <div className="activity-content">
                <p className="activity-message">{event.message}</p>
                <p className="activity-time">{formatTime(event.timestamp)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
