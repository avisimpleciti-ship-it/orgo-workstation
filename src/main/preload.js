const { contextBridge, ipcRenderer } = require('electron');

// Expose a safe API to the renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  // VPS Management
  addVps: (vpsData) => ipcRenderer.invoke('add-vps', vpsData),
  testConnection: (connectionData) => ipcRenderer.invoke('test-connection', connectionData),
  listVps: () => ipcRenderer.invoke('list-vps'),
  deleteVps: (vps_id) => ipcRenderer.invoke('delete-vps', { vps_id }),
  getVps: (vps_id) => ipcRenderer.invoke('get-vps', { vps_id }),
  refreshAgents: (vps_id) => ipcRenderer.invoke('refresh-agents', { vps_id }),

  // Event listeners
  onVpsStateChanged: (callback) => {
    ipcRenderer.on('vps:state-changed', (event, data) => callback(data));
  },
  onAgentsDiscovered: (callback) => {
    ipcRenderer.on('agents:discovered', (event, data) => callback(data));
  },
  onAgentsRemoved: (callback) => {
    ipcRenderer.on('agents:removed', (event, data) => callback(data));
  },
  onDiscoveryProgress: (callback) => {
    ipcRenderer.on('discovery:in-progress', (event, data) => callback(data));
  },

  // Remove listeners
  removeVpsStateListener: (callback) => {
    ipcRenderer.removeListener('vps:state-changed', callback);
  },
  removeAgentsDiscoveredListener: (callback) => {
    ipcRenderer.removeListener('agents:discovered', callback);
  },

  // Window controls
  minimizeWindow: () => ipcRenderer.invoke('minimize-window'),
  maximizeWindow: () => ipcRenderer.invoke('maximize-window'),
  closeWindow: () => ipcRenderer.invoke('close-window'),
});
