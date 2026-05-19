import React, { useState } from 'react';
import './SignalPanel.css';

const SIGNALS = [
  { name: 'pause', label: 'Pause', icon: '⏸️', color: '#d4a574' },
  { name: 'resume', label: 'Resume', icon: '▶️', color: '#56d364' },
  { name: 'restart', label: 'Restart', icon: '🔄', color: '#79c0ff' },
  { name: 'stop', label: 'Stop', icon: '⏹️', color: '#f85149' },
];

export default function SignalPanel({ agent, vpsId, onSignalSend }) {
  const [lastSignal, setLastSignal] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSignal = (signal) => {
    if (signal.name === 'stop' && !confirmDelete) {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 3000);
      return;
    }

    setLastSignal({ name: signal.name, time: new Date() });
    onSignalSend?.(vpsId, agent.id, signal.name);
    setConfirmDelete(false);
  };

  return (
    <div className="signal-panel">
      <div className="signal-header">
        <h4>Agent Control</h4>
      </div>

      <div className="signal-buttons">
        {SIGNALS.map((signal) => (
          <button
            key={signal.name}
            className={`signal-btn ${signal.name} ${
              signal.name === 'stop' && confirmDelete ? 'confirm' : ''
            }`}
            onClick={() => handleSignal(signal)}
            title={signal.label}
            style={{
              borderColor: signal.color,
              color: signal.color,
            }}
          >
            <span className="signal-icon">{signal.icon}</span>
            <span className="signal-label">
              {signal.name === 'stop' && confirmDelete ? 'Confirm?' : signal.label}
            </span>
          </button>
        ))}
      </div>

      {lastSignal && (
        <div className="signal-status">
          <span className="status-icon">✓</span>
          <span className="status-text">
            {lastSignal.name} sent to {agent.name}
          </span>
        </div>
      )}
    </div>
  );
}
