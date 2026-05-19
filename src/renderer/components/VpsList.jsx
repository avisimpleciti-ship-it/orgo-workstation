import React from 'react';
import './VpsList.css';

export default function VpsList({ vpsList, states, selectedVpsId, onSelect, onDelete, onAddClick }) {
  const getStatusBadgeClass = (state) => {
    const stateMap = {
      'connected': 'connected',
      'connecting': 'connecting',
      'reconnecting': 'reconnecting',
      'offline': 'offline',
    };
    return stateMap[state] || 'offline';
  };

  return (
    <div className="vps-list">
      <div className="vps-header">
        <h2>Orgo Instances</h2>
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

            return (
              <li
                key={vps.id}
                className={`vps-item ${isSelected ? 'selected' : ''}`}
                onClick={() => onSelect(vps.id)}
              >
                <div className="vps-item-header">
                  <div className="vps-info">
                    <h3 className="vps-alias">{vps.alias}</h3>
                    <p className="vps-host">
                      {vps.host}:{vps.port}
                    </p>
                  </div>
                  <span className={`status-badge ${getStatusBadgeClass(state)}`}>
                    {state}
                  </span>
                </div>

                <div className="vps-actions">
                  <button
                    className="btn-icon delete"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(vps.id);
                    }}
                    title="Delete VPS"
                  >
                    ✕
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
