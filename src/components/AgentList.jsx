import React from 'react';
import './AgentList.css';

export default function AgentList({ vps, agents, isDiscovering, onRefresh }) {
  return (
    <div className="agent-list-container">
      <div className="agent-list-header">
        <div>
          <h2>{vps.alias}</h2>
          <p className="vps-connection-info">
            {vps.host}:{vps.port} — {vps.username}
          </p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={onRefresh} disabled={isDiscovering}>
          {isDiscovering ? (
            <>
              <span className="spinner"></span> Discovering...
            </>
          ) : (
            '↻ Refresh'
          )}
        </button>
      </div>

      {isDiscovering && agents.length === 0 ? (
        <div className="discovering-state">
          <div className="spinner"></div>
          <p>Discovering agents...</p>
        </div>
      ) : agents.length === 0 ? (
        <div className="no-agents">
          <p>No agents found on this VPS</p>
          <button className="btn btn-secondary btn-sm" onClick={onRefresh}>
            Try Again
          </button>
        </div>
      ) : (
        <div className="agents-grid">
          {agents.map((agent) => (
            <div key={agent.id} className="agent-card">
              <div className="agent-header">
                <h3 className="agent-name">{agent.name}</h3>
                <span className="agent-status">{agent.status || 'unknown'}</span>
              </div>

              <div className="agent-details">
                <p className="agent-role">
                  <strong>Role:</strong> {agent.role}
                </p>
                <p className="agent-id">
                  <strong>ID:</strong> <code>{agent.id}</code>
                </p>
                <p className="agent-created">
                  <strong>Created:</strong> {new Date(agent.created_at).toLocaleDateString()}
                </p>
              </div>

              {agent.discovery_method === 'process' && (
                <div className="agent-warning">
                  <p>⚠ Discovered via process inspection (low confidence)</p>
                </div>
              )}

              <div className="agent-actions">
                <button className="btn btn-primary btn-sm">Chat</button>
                <button className="btn btn-secondary btn-sm">Logs</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
