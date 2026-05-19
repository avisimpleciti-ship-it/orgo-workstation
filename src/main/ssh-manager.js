const { Client } = require('ssh2');
const fs = require('fs');
const { EventEmitter } = require('events');

class SSHManager extends EventEmitter {
  constructor() {
    super();
    this.connections = new Map(); // vps_id → { client, state }
    this.reconnectBackoff = new Map(); // vps_id → current backoff delay
    this.commandQueue = new Map(); // vps_id → queued commands
    this.credentialCache = new Map(); // account:type → value (in-memory cache)
    this.backoffSchedule = [1000, 2000, 5000, 10000, 30000]; // ms
  }

  /**
   * Test SSH connection without maintaining it
   */
  async testConnection(profile, credentialStore) {
    return new Promise(async (resolve) => {
      const client = new Client();
      const timeout = setTimeout(() => {
        client.end();
        resolve({ success: false, error: 'Connection timeout (10s)' });
      }, 10000);

      client.on('ready', () => {
        clearTimeout(timeout);
        client.end();
        resolve({ success: true });
      });

      client.on('error', (error) => {
        clearTimeout(timeout);
        resolve({ success: false, error: `SSH error: ${error.message}` });
      });

      try {
        await this._connectAsync(client, profile, credentialStore);
      } catch (error) {
        clearTimeout(timeout);
        resolve({ success: false, error: error.message });
      }
    });
  }

  /**
   * Establish persistent SSH connection to a VPS
   */
  async connect(profile, credentialStore) {
    if (this.connections.has(profile.id)) {
      return; // Already connected or connecting
    }

    this._setConnectionState(profile.id, 'connecting');

    const client = new Client();
    const timeout = setTimeout(() => {
      client.end();
      this._setConnectionState(profile.id, 'offline');
      this._scheduleReconnect(profile, credentialStore);
    }, 10000);

    client.on('ready', () => {
      clearTimeout(timeout);
      console.log(`[SSH] Connected to ${profile.alias}`);
      this._setConnectionState(profile.id, 'connected');
      this.reconnectBackoff.delete(profile.id); // Reset backoff on success

      // Start keepalive
      this._startKeepalive(profile.id, client);
    });

    client.on('close', () => {
      console.log(`[SSH] Disconnected from ${profile.alias}`);
      this.connections.delete(profile.id);
      this._setConnectionState(profile.id, 'offline');
      this._scheduleReconnect(profile, credentialStore);
    });

    client.on('error', (error) => {
      clearTimeout(timeout);
      console.error(`[SSH] Error connecting to ${profile.alias}:`, error.message);
      this.connections.delete(profile.id);
      this._setConnectionState(profile.id, 'offline');
      this._scheduleReconnect(profile, credentialStore);
    });

    this.connections.set(profile.id, { client, state: 'connecting', keepaliveInterval: null });

    try {
      await this._connectAsync(client, profile, credentialStore);
    } catch (error) {
      clearTimeout(timeout);
      console.error(`[SSH] Failed to configure connection for ${profile.alias}:`, error.message);
      this.connections.delete(profile.id);
      this._setConnectionState(profile.id, 'offline');
      this._scheduleReconnect(profile, credentialStore);
    }
  }

  /**
   * Disconnect from a VPS
   */
  async disconnect(vps_id) {
    const conn = this.connections.get(vps_id);
    if (conn) {
      if (conn.keepaliveInterval) {
        clearInterval(conn.keepaliveInterval);
      }
      conn.client.end();
      this.connections.delete(vps_id);
    }
  }

  /**
   * Execute a command on the VPS
   */
  async exec(vps_id, command, timeout = 5000) {
    return new Promise((resolve, reject) => {
      const conn = this.connections.get(vps_id);
      if (!conn || conn.state !== 'connected') {
        reject(new Error(`VPS ${vps_id} is not connected`));
        return;
      }

      const timeoutHandle = setTimeout(() => {
        reject(new Error(`Command timeout (${timeout}ms): ${command}`));
      }, timeout);

      let output = '';
      let error = '';

      conn.client.exec(command, (err, stream) => {
        if (err) {
          clearTimeout(timeoutHandle);
          reject(err);
          return;
        }

        stream.on('close', (code) => {
          clearTimeout(timeoutHandle);
          if (code === 0) {
            resolve(output);
          } else {
            reject(new Error(`Command failed with exit code ${code}: ${error}`));
          }
        });

        stream.on('data', (data) => {
          output += data.toString();
        });

        stream.stderr.on('data', (data) => {
          error += data.toString();
        });
      });
    });
  }

  /**
   * Get a readable stream for a remote file (e.g., for tail -f)
   */
  getStream(vps_id, command) {
    const conn = this.connections.get(vps_id);
    if (!conn || conn.state !== 'connected') {
      throw new Error(`VPS ${vps_id} is not connected`);
    }

    return new Promise((resolve, reject) => {
      conn.client.exec(command, (err, stream) => {
        if (err) {
          reject(err);
        } else {
          resolve(stream);
        }
      });
    });
  }

  /**
   * Get current connection states
   */
  getConnectionStates() {
    const states = {};
    this.connections.forEach((conn, vps_id) => {
      states[vps_id] = conn.state;
    });
    return states;
  }

  // Private methods

  /**
   * Internal connection logic (shared by connect and testConnection)
   */
  async _connectAsync(client, profile, credentialStore) {
    const config = {
      host: profile.host,
      port: profile.port,
      username: profile.username,
      readyTimeout: 10000,
    };

    if (profile.auth_method === 'ssh-key') {
      let keyPath = credentialStore.getFromCache(profile.credential_key, 'ssh-key-path');
      if (!keyPath) {
        keyPath = await credentialStore.getCredential(profile.credential_key, 'ssh-key-path');
        if (keyPath) {
          credentialStore.setCache(profile.credential_key, 'ssh-key-path', keyPath);
        }
      }
      if (!keyPath) {
        throw new Error('SSH key path not found in credential store');
      }
      config.privateKey = fs.readFileSync(keyPath);
    } else {
      let password = credentialStore.getFromCache(profile.credential_key, 'password');
      if (!password) {
        password = await credentialStore.getCredential(profile.credential_key, 'password');
        if (password) {
          credentialStore.setCache(profile.credential_key, 'password', password);
        }
      }
      if (!password) {
        throw new Error('Password not found in credential store');
      }
      config.password = password;
    }

    client.connect(config);
  }

  /**
   * Send keepalive packets every 30 seconds
   */
  _startKeepalive(vps_id, client) {
    const conn = this.connections.get(vps_id);
    if (conn) {
      conn.keepaliveInterval = setInterval(() => {
        if (this.connections.has(vps_id)) {
          client.exec('echo "keepalive"', () => {
            // Ignore errors; if keepalive fails, disconnect will handle it
          });
        }
      }, 30000);
    }
  }

  /**
   * Set connection state and emit event
   */
  _setConnectionState(vps_id, state) {
    const conn = this.connections.get(vps_id);
    if (conn) {
      conn.state = state;
    }
    this.emit('state-changed', { vps_id, state });
  }

  /**
   * Schedule reconnection with exponential backoff
   */
  _scheduleReconnect(profile, credentialStore) {
    if (this.reconnectBackoff.has(profile.id)) {
      // Already scheduled
      return;
    }

    const schedule = this.backoffSchedule;
    let attemptCount = 0;

    const tryReconnect = () => {
      if (!this.connections.has(profile.id)) {
        // Connection was manually deleted, stop retrying
        this.reconnectBackoff.delete(profile.id);
        return;
      }

      this._setConnectionState(profile.id, 'reconnecting');
      this.connect(profile, credentialStore)
        .then(() => {
          this.reconnectBackoff.delete(profile.id);
        })
        .catch(() => {
          attemptCount++;
          if (attemptCount < 10) {
            const delay = schedule[Math.min(attemptCount, schedule.length - 1)];
            this.reconnectBackoff.set(profile.id, setTimeout(tryReconnect, delay));
          } else {
            this.reconnectBackoff.delete(profile.id);
            this._setConnectionState(profile.id, 'offline');
          }
        });
    };

    // Start first retry immediately
    attemptCount = 0;
    tryReconnect();
  }
}

module.exports = SSHManager;
