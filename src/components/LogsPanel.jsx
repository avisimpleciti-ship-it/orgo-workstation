import React, { useState, useRef, useEffect } from 'react';
import './LogsPanel.css';

export default function LogsPanel({ agent, vpsId, isOpen, onClose }) {
  const [logs, setLogs] = useState([]);
  const [isFollowing, setIsFollowing] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const logsEndRef = useRef(null);

  useEffect(() => {
    if (isFollowing && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, isFollowing]);

  // Mock logs for now - will be replaced with real streaming
  useEffect(() => {
    if (!isOpen) return;

    const mockLogs = [
      { timestamp: new Date(), message: 'Agent started', type: 'info' },
      { timestamp: new Date(), message: 'Loading configuration...', type: 'info' },
      { timestamp: new Date(), message: 'Configuration loaded successfully', type: 'success' },
      { timestamp: new Date(), message: 'Waiting for tasks...', type: 'info' },
    ];

    setLogs(mockLogs);
  }, [isOpen, agent]);

  const filteredLogs = logs.filter(
    (log) =>
      log.message.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleExport = () => {
    const content = logs.map((l) => `[${l.timestamp.toISOString()}] ${l.message}`).join('\n');
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${agent.name}-logs.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isOpen) return null;

  return (
    <div className="logs-panel">
      <div className="logs-header">
        <h3>Logs: {agent.name}</h3>
        <button className="close-btn" onClick={onClose}>✕</button>
      </div>

      <div className="logs-controls">
        <input
          type="text"
          className="search-input"
          placeholder="Search logs..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <label className="follow-toggle">
          <input
            type="checkbox"
            checked={isFollowing}
            onChange={(e) => setIsFollowing(e.target.checked)}
          />
          <span>Follow</span>
        </label>
        <button className="export-btn" onClick={handleExport}>
          Export
        </button>
        <button className="clear-btn" onClick={() => setLogs([])}>
          Clear
        </button>
      </div>

      <div className="logs-content">
        {filteredLogs.length === 0 ? (
          <div className="logs-empty">No logs</div>
        ) : (
          filteredLogs.map((log, idx) => (
            <div key={idx} className={`log-line log-${log.type}`}>
              <span className="log-time">{log.timestamp.toLocaleTimeString()}</span>
              <span className="log-message">{log.message}</span>
            </div>
          ))
        )}
        <div ref={logsEndRef} />
      </div>
    </div>
  );
}
