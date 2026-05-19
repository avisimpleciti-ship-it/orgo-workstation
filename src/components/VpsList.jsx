import React from 'react';
import { useStore } from '../store';
import './VpsList.css';

export default function VpsList({ vpsList, states, selectedVpsId, onSelect, onDelete, onAddClick }) {
  const { agents } = useStore();

  const getStatusDotClass = (state) => {
    const stateMap = {
      'connected': 'connected',
      'connecting': 'connecting',
      'reconnecting': 'reconnecting',
      'offline': 'offline',
    };
    return stateMap[state] || 'offline';
  };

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
    return 'long ago';
  };

  return (
    <div className="vps-list">
      <div className="vps-header">
        <h2>Instances</h2>
        <button className="btn btn-primary btn-sm" onClick={onAddClick}>
          + Add VPS
        </button>
      </div>

      {vpsList.length === 0 ? (
        <div className="vps-empty">
          <p>No VPS profiles yet</p>
          <p className="hint">Add one to get started</p>
        </div>
      ) : (
        <ul className="vps-items">
          {vpsList.map((vps) => {
            const state = states[vps.id] || 'offline';
            const isSelected = vps.id === selectedVpsId;
            const agentCount = (agents.byVps[vps.id] || []).length;
            const lastSync = agents.cache_age[vps.id];

            return (
              <li
                key={vps.id}
                className={`vps-item ${isSelected ? 'selected' : ''}`}
                onClick={() => onSelect(vps.id)}
              >
                <div className="vps-item-header">
                  <div className="vps-info">
                    <h3 className="vps-alias">
                      <span className={`vps-status-dot ${getStatusDotClass(state)}`}></span>
                      {vps.alias}
                    </h3>
                    <p className="vps-host">
                      {vps.username}@{vps.host}:{vps.port}
                    </p>
                    <div className="vps-meta">
                      <span>🤖 {agentCount} agents</span>
                      <span>🔄 {formatTime(lastSync)}</span>
                    </div>
                  </div>
                  <div className="vps-actions">
                    <button
                      className="btn-icon"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(vps.id);
                      }}
                      title="Delete VPS"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
