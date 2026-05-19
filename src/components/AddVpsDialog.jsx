import React, { useState } from 'react';
import './AddVpsDialog.css';

export default function AddVpsDialog({ onAdd, onCancel }) {
  const [authMethod, setAuthMethod] = useState('ssh-key');
  const [form, setForm] = useState({
    alias: '',
    host: '',
    port: '22',
    username: 'orgo',
    key_path: '',
    password: '',
  });
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!form.alias.trim()) newErrors.alias = 'Alias is required';
    if (!form.host.trim()) newErrors.host = 'Host is required';
    if (!form.port || parseInt(form.port) < 1 || parseInt(form.port) > 65535) {
      newErrors.port = 'Port must be between 1 and 65535';
    }
    if (!form.username.trim()) newErrors.username = 'Username is required';

    if (authMethod === 'ssh-key') {
      if (!form.key_path.trim()) newErrors.key_path = 'SSH key path is required';
    } else {
      if (!form.password) newErrors.password = 'Password is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleTestConnection = async () => {
    if (!validate()) return;

    setTesting(true);
    setTestResult(null);

    try {
      const result = await window.electronAPI.testConnection({
        host: form.host,
        port: form.port,
        username: form.username,
        auth_method: authMethod,
        key_path: authMethod === 'ssh-key' ? form.key_path : '',
        password: authMethod === 'password' ? form.password : '',
      });

      setTestResult(result);
    } catch (error) {
      setTestResult({ success: false, error: error.message });
    } finally {
      setTesting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate() || !testResult?.success) {
      if (!testResult) {
        setTestResult({ success: false, error: 'Please test connection first' });
      }
      return;
    }

    setSubmitting(true);

    try {
      await onAdd({
        alias: form.alias,
        host: form.host,
        port: form.port,
        username: form.username,
        auth_method: authMethod,
        key_path: authMethod === 'ssh-key' ? form.key_path : '',
        password: authMethod === 'password' ? form.password : '',
      });

      onCancel(); // Close dialog on success
    } catch (error) {
      setTestResult({ success: false, error: error.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal">
        <h2>Add Orgo VPS</h2>

        <form onSubmit={handleSubmit}>
          {/* Connection Details */}
          <div className="form-section">
            <h3>Connection Details</h3>

            <div className={`form-group ${errors.alias ? 'error' : ''}`}>
              <label htmlFor="alias">Alias (Display Name)</label>
              <input
                id="alias"
                name="alias"
                type="text"
                placeholder="e.g., prod-cluster"
                value={form.alias}
                onChange={handleInputChange}
              />
              {errors.alias && <p className="error-message">{errors.alias}</p>}
            </div>

            <div className={`form-group ${errors.host ? 'error' : ''}`}>
              <label htmlFor="host">Host / IP Address</label>
              <input
                id="host"
                name="host"
                type="text"
                placeholder="e.g., 192.168.1.100"
                value={form.host}
                onChange={handleInputChange}
              />
              {errors.host && <p className="error-message">{errors.host}</p>}
            </div>

            <div className="form-row">
              <div className={`form-group ${errors.port ? 'error' : ''}`}>
                <label htmlFor="port">Port</label>
                <input
                  id="port"
                  name="port"
                  type="number"
                  min="1"
                  max="65535"
                  value={form.port}
                  onChange={handleInputChange}
                />
                {errors.port && <p className="error-message">{errors.port}</p>}
              </div>

              <div className={`form-group ${errors.username ? 'error' : ''}`}>
                <label htmlFor="username">Username</label>
                <input
                  id="username"
                  name="username"
                  type="text"
                  placeholder="e.g., orgo"
                  value={form.username}
                  onChange={handleInputChange}
                />
                {errors.username && <p className="error-message">{errors.username}</p>}
              </div>
            </div>
          </div>

          {/* Authentication */}
          <div className="form-section">
            <h3>Authentication</h3>

            <div className="form-group">
              <label>Method</label>
              <div className="radio-group">
                <label>
                  <input
                    type="radio"
                    value="ssh-key"
                    checked={authMethod === 'ssh-key'}
                    onChange={(e) => setAuthMethod(e.target.value)}
                  />
                  SSH Key
                </label>
                <label>
                  <input
                    type="radio"
                    value="password"
                    checked={authMethod === 'password'}
                    onChange={(e) => setAuthMethod(e.target.value)}
                  />
                  Password
                </label>
              </div>
            </div>

            {authMethod === 'ssh-key' ? (
              <div className={`form-group ${errors.key_path ? 'error' : ''}`}>
                <label htmlFor="key_path">SSH Key Path</label>
                <input
                  id="key_path"
                  name="key_path"
                  type="text"
                  placeholder="e.g., ~/.ssh/orgo-prod"
                  value={form.key_path}
                  onChange={handleInputChange}
                />
                <small>Full path to your SSH private key</small>
                {errors.key_path && <p className="error-message">{errors.key_path}</p>}
              </div>
            ) : (
              <div className={`form-group ${errors.password ? 'error' : ''}`}>
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="SSH password"
                  value={form.password}
                  onChange={handleInputChange}
                />
                <small>Your SSH account password</small>
                {errors.password && <p className="error-message">{errors.password}</p>}
              </div>
            )}
          </div>

          {/* Test Result */}
          {testResult && (
            <div className={`alert ${testResult.success ? 'success' : 'error'}`}>
              {testResult.success ? '✓ Connection successful!' : `✕ ${testResult.error}`}
            </div>
          )}

          {/* Actions */}
          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onCancel}
              disabled={testing || submitting}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleTestConnection}
              disabled={testing || submitting}
            >
              {testing ? (
                <>
                  <span className="spinner-small"></span> Testing...
                </>
              ) : (
                'Test Connection'
              )}
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={testing || submitting || !testResult?.success}
            >
              {submitting ? 'Adding...' : 'Add VPS'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
