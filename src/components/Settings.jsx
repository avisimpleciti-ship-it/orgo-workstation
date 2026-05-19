import React, { useState } from 'react';
import './Settings.css';

export default function Settings({ isOpen, onClose }) {
  const [settings, setSettings] = useState({
    refreshInterval: 5,
    autoScroll: true,
    notifications: true,
    theme: 'dark',
  });

  const handleChange = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  if (!isOpen) return null;

  return (
    <div className="settings-overlay" onClick={onClose}>
      <div className="settings-modal" onClick={(e) => e.stopPropagation()}>
        <div className="settings-header">
          <h2>Settings</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="settings-content">
          <div className="setting-group">
            <h3>Refresh & Updates</h3>
            <div className="setting-item">
              <label>
                Auto-refresh interval (seconds)
              </label>
              <input
                type="number"
                min="1"
                max="60"
                value={settings.refreshInterval}
                onChange={(e) =>
                  handleChange('refreshInterval', parseInt(e.target.value))
                }
              />
            </div>
          </div>

          <div className="setting-group">
            <h3>Interface</h3>
            <div className="setting-item">
              <label>
                <input
                  type="checkbox"
                  checked={settings.autoScroll}
                  onChange={(e) => handleChange('autoScroll', e.target.checked)}
                />
                <span>Auto-scroll logs</span>
              </label>
            </div>
            <div className="setting-item">
              <label>
                <input
                  type="checkbox"
                  checked={settings.notifications}
                  onChange={(e) =>
                    handleChange('notifications', e.target.checked)
                  }
                />
                <span>Enable notifications</span>
              </label>
            </div>
          </div>

          <div className="setting-group">
            <h3>About</h3>
            <div className="about-info">
              <p>
                <strong>Orgo Workstation</strong>
              </p>
              <p>Version 1.0.0</p>
              <p className="version-date">Built on 2026-05-19</p>
            </div>
          </div>
        </div>

        <div className="settings-actions">
          <button className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
