import React, { useState } from 'react';
import './AddVpsDialog.css';

export default function AddVpsDialog({ onAdd, onCancel }) {
  const [form, setForm] = useState({
    alias: '',
    ssh: '',
    password: '',
  });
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
    if (!form.alias.trim()) newErrors.alias = 'Name is required';
    if (!form.ssh.trim()) newErrors.ssh = 'SSH is required (format: username@ip)';
    if (!form.password.trim()) newErrors.password = 'Password is required';

    const sshParts = form.ssh.split('@');
    if (sshParts.length !== 2 || !sshParts[0].trim() || !sshParts[1].trim()) {
      newErrors.ssh = 'SSH must be in format: username@ip';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);

    try {
      const [username, host] = form.ssh.split('@');
      await onAdd({
        alias: form.alias,
        host: host.trim(),
        username: username.trim(),
        password: form.password,
        auth_method: 'password',
      });
    } catch (error) {
      setErrors({ submit: error.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Add VPS</h2>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="alias">Name</label>
            <input
              id="alias"
              type="text"
              name="alias"
              value={form.alias}
              onChange={handleInputChange}
              placeholder="e.g., Production Server"
            />
            {errors.alias && <span className="error-message">{errors.alias}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="ssh">SSH (username@ip)</label>
            <input
              id="ssh"
              type="text"
              name="ssh"
              value={form.ssh}
              onChange={handleInputChange}
              placeholder="e.g., orgo@192.168.1.100"
            />
            {errors.ssh && <span className="error-message">{errors.ssh}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              name="password"
              value={form.password}
              onChange={handleInputChange}
              placeholder="SSH password"
            />
            {errors.password && <span className="error-message">{errors.password}</span>}
          </div>

          {errors.submit && (
            <div className="form-group error">
              <span className="error-message">{errors.submit}</span>
            </div>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onCancel}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? 'Adding...' : 'Add VPS'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
