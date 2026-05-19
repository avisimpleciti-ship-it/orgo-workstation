const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron');
const path = require('path');

// Always assume dev mode in development - will try localhost:3000 first
// If that fails, falls back to built app
const isDev = true;

const SSHManager = require('./ssh-manager');
const CredentialStore = require('./credential-store');
const DiscoveryEngine = require('./discovery');
const ConfigStore = require('./config-store');

let mainWindow;
let sshManager;
let credentialStore;
let discoveryEngine;
let configStore;

function createWindow() {
  const options = {
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    frame: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
    },
  };

  // On Linux, use --no-sandbox for development
  if (process.platform === 'linux' && isDev) {
    options.sandbox = false;
  }

  mainWindow = new BrowserWindow(options);

  // Hide the menu bar
  Menu.setApplicationMenu(null);

  const startUrl = isDev
    ? 'http://localhost:3000'
    : `file://${path.join(__dirname, '../../build/index.html')}`;

  mainWindow.loadURL(startUrl);

  // DevTools can be opened manually with F12 if needed
  // if (isDev) {
  //   mainWindow.webContents.openDevTools();
  // }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.on('ready', async () => {
  // Initialize managers
  credentialStore = new CredentialStore();
  configStore = new ConfigStore();
  sshManager = new SSHManager();
  discoveryEngine = new DiscoveryEngine();

  // Listen for SSH state changes and forward to renderer
  sshManager.on('state-changed', (event) => {
    if (mainWindow) {
      mainWindow.webContents.send('vps:state-changed', event);
    }
  });

  // Load saved VPS profiles and auto-connect
  const profiles = configStore.getVpsProfiles();
  for (const profile of profiles) {
    // Load credentials into cache before connecting
    (async () => {
      try {
        const credType = profile.auth_method === 'ssh-key' ? 'ssh-key-path' : 'password';
        const credential = await credentialStore.getCredential(profile.credential_key, credType);
        if (credential) {
          credentialStore.setCache(profile.credential_key, credType, credential);
          sshManager.connect(profile, credentialStore);
        }
      } catch (error) {
        console.error(`Failed to load credential for ${profile.alias}:`, error.message);
      }
    })();
  }

  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

// IPC Handlers for VPS Management

ipcMain.handle('add-vps', async (event, { alias, host, port, username, auth_method, key_path, password }) => {
  try {
    // Validate input
    if (!alias || !host || !port || !username) {
      return { success: false, error: 'Missing required fields' };
    }

    // Store credential
    const credentialKey = `${host}-${username}`;
    if (auth_method === 'ssh-key') {
      if (!key_path) {
        return { success: false, error: 'SSH key path required' };
      }
      const fs = require('fs');
      if (!fs.existsSync(key_path)) {
        return { success: false, error: 'SSH key file not found' };
      }
      // Store key path in keytar
      await credentialStore.saveCredential(credentialKey, 'ssh-key-path', key_path);
    } else {
      // Store password in keytar
      if (!password) {
        return { success: false, error: 'Password required' };
      }
      await credentialStore.saveCredential(credentialKey, 'password', password);
    }

    // Create profile
    const profile = {
      id: `vps-${Date.now()}`,
      alias,
      host,
      port: parseInt(port),
      username,
      auth_method,
      credential_key: credentialKey,
    };

    // Save profile to config
    configStore.addVpsProfile(profile);

    // Test connection
    const testResult = await sshManager.testConnection(profile, credentialStore);
    if (!testResult.success) {
      // Clean up on failure
      configStore.removeVpsProfile(profile.id);
      await credentialStore.deleteCredential(credentialKey, auth_method === 'ssh-key' ? 'ssh-key-path' : 'password');
      return { success: false, error: testResult.error };
    }

    // Connect and discover agents
    await sshManager.connect(profile, credentialStore);
    const agents = await discoveryEngine.discover(sshManager, profile.id);

    if (mainWindow) {
      mainWindow.webContents.send('agents:discovered', { vps_id: profile.id, agents });
    }

    return { success: true, profile };
  } catch (error) {
    console.error('add-vps error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('test-connection', async (event, { host, port, username, auth_method, key_path, password }) => {
  try {
    const testProfile = {
      id: 'test-temp',
      host,
      port: parseInt(port),
      username,
      auth_method,
      credential_key: `test-${host}-${username}`,
    };

    // Temporarily store credential
    if (auth_method === 'ssh-key') {
      if (!key_path) return { success: false, error: 'SSH key path required' };
      const fs = require('fs');
      if (!fs.existsSync(key_path)) return { success: false, error: 'SSH key file not found' };
      await credentialStore.saveCredential(testProfile.credential_key, 'ssh-key-path', key_path);
    } else {
      if (!password) return { success: false, error: 'Password required' };
      await credentialStore.saveCredential(testProfile.credential_key, 'password', password);
    }

    const result = await sshManager.testConnection(testProfile, credentialStore);

    // Clean up temp credential
    await credentialStore.deleteCredential(testProfile.credential_key, auth_method === 'ssh-key' ? 'ssh-key-path' : 'password');

    return result;
  } catch (error) {
    console.error('test-connection error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('list-vps', async () => {
  try {
    const profiles = configStore.getVpsProfiles();
    const states = sshManager.getConnectionStates();

    const vpsWithStates = profiles.map(profile => ({
      ...profile,
      status: states[profile.id] || 'offline',
    }));

    return { success: true, vps_list: vpsWithStates };
  } catch (error) {
    console.error('list-vps error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('delete-vps', async (event, { vps_id }) => {
  try {
    const profile = configStore.getVpsProfile(vps_id);
    if (!profile) {
      return { success: false, error: 'VPS not found' };
    }

    // Disconnect SSH
    await sshManager.disconnect(vps_id);

    // Delete credential
    if (profile.credential_key) {
      await credentialStore.deleteCredential(
        profile.credential_key,
        profile.auth_method === 'ssh-key' ? 'ssh-key-path' : 'password'
      );
    }

    // Delete profile
    configStore.removeVpsProfile(vps_id);

    return { success: true };
  } catch (error) {
    console.error('delete-vps error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('refresh-agents', async (event, { vps_id }) => {
  try {
    if (mainWindow) {
      mainWindow.webContents.send('discovery:in-progress', { vps_id, progress: true });
    }

    const agents = await discoveryEngine.discover(sshManager, vps_id);

    if (mainWindow) {
      mainWindow.webContents.send('agents:discovered', { vps_id, agents });
      mainWindow.webContents.send('discovery:in-progress', { vps_id, progress: false });
    }

    return { success: true, agents };
  } catch (error) {
    console.error('refresh-agents error:', error);
    if (mainWindow) {
      mainWindow.webContents.send('discovery:in-progress', { vps_id, progress: false });
    }
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-vps', async (event, { vps_id }) => {
  try {
    const profile = configStore.getVpsProfile(vps_id);
    const states = sshManager.getConnectionStates();

    return {
      success: true,
      vps: {
        ...profile,
        status: states[vps_id] || 'offline',
      },
    };
  } catch (error) {
    console.error('get-vps error:', error);
    return { success: false, error: error.message };
  }
});

// Window control handlers
ipcMain.handle('minimize-window', () => {
  if (mainWindow) {
    mainWindow.minimize();
  }
});

ipcMain.handle('maximize-window', () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  }
});

ipcMain.handle('close-window', () => {
  if (mainWindow) {
    mainWindow.close();
  }
});

// Module exports for testing
module.exports = { createWindow, sshManager, credentialStore, discoveryEngine, configStore };
