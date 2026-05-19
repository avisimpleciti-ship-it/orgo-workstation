import React, { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import './AgentCardKanban.css';

export default function AgentCardKanban({ agent, onDelete }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: agent.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return 'unknown';
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const statusColor = {
    connected: '#3fb950',
    idle: '#79c0ff',
    busy: '#d4a574',
    done: '#56d364',
    error: '#f85149',
    offline: '#6e7681',
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="agent-card-kanban"
      {...attributes}
      {...listeners}
    >
      <div className="agent-card-header">
        <div className="agent-card-title">
          <div
            className="status-indicator"
            style={{ backgroundColor: statusColor[agent.status] || '#6e7681' }}
          />
          <h3>{agent.name}</h3>
        </div>
        <button
          className="expand-btn"
          onClick={() => setIsExpanded(!isExpanded)}
          title={isExpanded ? 'Collapse' : 'Expand'}
        >
          {isExpanded ? '−' : '+'}
        </button>
      </div>

      <div className="agent-card-role">
        <span className="role-badge">{agent.role}</span>
      </div>

      {isExpanded && (
        <div className="agent-card-details">
          <div className="detail-row">
            <span className="detail-label">ID:</span>
            <code className="detail-value">{agent.id}</code>
          </div>
          <div className="detail-row">
            <span className="detail-label">Created:</span>
            <span className="detail-value">{formatDate(agent.created_at)}</span>
          </div>
          <div className="detail-actions">
            <button className="action-btn view-logs">View Logs</button>
            <button className="action-btn delete-btn" onClick={() => onDelete?.(agent.id)}>
              Delete
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
