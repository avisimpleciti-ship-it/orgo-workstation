# Orgo Workstation: Development Guide

## Quick Start

### Prerequisites
- Node.js 16+ and npm
- SSH access to at least one test Orgo VPS instance

### Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Start development servers**:
   ```bash
   npm start
   ```

   This will:
   - Start the React development server on `http://localhost:3000`
   - Wait for React to be ready
   - Launch the Electron app

3. **Open Developer Tools**:
   - Press `Ctrl+Shift+I` (or `Cmd+Shift+I` on macOS) to open DevTools
   - Check Console for any errors

## Project Structure

```
src/
├── main/                 # Electron main process
│   ├── index.js         # App entry point, IPC handlers
│   ├── ssh-manager.js   # SSH connection management
│   ├── discovery.js     # Agent discovery logic
│   ├── credential-store.js # Credential storage (keytar)
│   ├── config-store.js  # VPS profile persistence
│   └── preload.js       # IPC bridge to renderer
└── renderer/            # React UI
    ├── App.jsx          # Main component
    ├── store.js         # Zustand state management
    ├── index.js         # React entry point
    ├── index.html       # HTML template
    └── components/      # React components
        ├── VpsList.jsx
        ├── AgentList.jsx
        └── AddVpsDialog.jsx
```

## Available Scripts

- `npm start` — Start dev servers and Electron app
- `npm run react-dev` — Start React dev server only
- `npm run electron` — Start Electron only
- `npm run build` — Build for production (all platforms)
- `npm run build:mac` — Build DMG for macOS
- `npm run build:win` — Build EXE for Windows
- `npm test` — Run tests (Jest)
- `npm run lint` — Lint code (ESLint)

## Testing with a Real Orgo VPS

### 1. Verify Agent Metadata Structure

SSH into your test Orgo VPS and check if agents expose the expected structure:

```bash
# Check if ~/.agents directory exists and has agent folders
find ~/.agents -type d -name "agent-*"

# Check metadata.json
cat ~/.agents/agent-123/metadata.json
# Should output JSON with: id, name, role, created_at
```

If metadata is missing, the discovery will fall back to process inspection.

### 2. Add a VPS in the App

1. Click "Add VPS" button
2. Fill in:
   - Alias: `test-vps` (or your name)
   - Host: Your VPS IP or hostname
   - Port: 22 (or custom if needed)
   - Username: SSH user (e.g., `orgo`)
3. Choose auth method:
   - **SSH Key**: Path to your private key (e.g., `~/.ssh/orgo-test`)
   - **Password**: Your SSH password
4. Click "Test Connection" — should succeed within 3 seconds
5. Click "Add VPS" to save

### 3. Verify Discovery

- Agents should appear in the main area within 5 seconds
- Each agent card shows: name, role, ID, creation date
- If "process discovery" fallback was used, you'll see a warning badge

### 4. Check Logs

Open DevTools (Ctrl+Shift+I) and check the Console for:
- `[SSH] Connected to <alias>` — successful SSH connection
- `[Discovery]` messages — agent discovery progress
- Any errors with full error messages

## Common Issues

### "Connection timeout (10s)"
- Check if the host is reachable: `ping <host>`
- Verify SSH port is correct
- Check firewall rules

### "Authentication failed"
- Verify username and password/key are correct
- For SSH keys, ensure the file exists and is readable
- Check key permissions: `ls -la ~/.ssh/id_rsa` (should be 600)

### "No agents found"
- Verify agents exist: `find ~/.agents -type d`
- Check metadata.json exists: `cat ~/.agents/agent-*/metadata.json`
- If using fallback, check `ps aux | grep hermes`
- Open an issue if agent structure differs from expected

### Keytar errors (macOS/Windows)
- Ensure you have a working system keychain
- On Linux, install Secret Service backend: `sudo apt install gnome-keyring`
- Check OS credential manager is unlocked

### React/Webpack errors
- Clear node_modules and reinstall: `rm -rf node_modules && npm install`
- Try clearing cache: `npm start -- --reset-cache`

## Code Patterns

### Adding a New IPC Handler

In `src/main/index.js`:
```javascript
ipcMain.handle('my-command', async (event, data) => {
  try {
    const result = await doSomething(data);
    return { success: true, result };
  } catch (error) {
    return { success: false, error: error.message };
  }
});
```

In `src/main/preload.js`:
```javascript
myCommand: (data) => ipcRenderer.invoke('my-command', data),
```

In React component:
```javascript
const result = await window.electronAPI.myCommand(data);
if (result.success) {
  // Handle success
} else {
  console.error(result.error);
}
```

### Listening to Events from Main

In `src/main/index.js`:
```javascript
mainWindow.webContents.send('my-event', { data: 'hello' });
```

In `src/main/preload.js`:
```javascript
onMyEvent: (callback) => {
  ipcRenderer.on('my-event', (event, data) => callback(data));
},
```

In React component:
```javascript
useEffect(() => {
  window.electronAPI.onMyEvent((data) => {
    console.log('Received:', data);
  });
}, []);
```

### State Management with Zustand

In `src/renderer/store.js`:
```javascript
const store = useStore();
store.setVpsState('vps-123', 'connected');
```

## Debugging

### Enable more detailed SSH logging

Edit `src/main/ssh-manager.js` and add:
```javascript
const config = {
  // ... other options
  debug: (info) => console.log('[SSH DEBUG]', info),
};
```

### Check stored credentials

In main process console:
```javascript
const cs = require('./credential-store');
const store = new cs();
store.listCredentials().then(console.log);
```

### Monitor IPC messages

In preload or main process:
```javascript
ipcMain.on('any-message', (event, data) => {
  console.log('[IPC]', data);
});
```

## Next Steps

Once Phase 1 is working reliably:

1. **Phase 2: Dashboard & Kanban**
   - Implement status polling (5-second intervals)
   - Build Kanban board with agent status columns
   - Add filtering and search

2. **Phase 3: Logs & Interaction**
   - Build agent detail view
   - Implement log streaming with `tail -f`
   - Add chat interface for user-agent messaging

3. **Phase 4: Packaging**
   - Configure electron-builder
   - Test signed builds
   - Add auto-update functionality

See `IMPLEMENTATION_NOTES.md` for technical specifications and `PHASE_1_CHECKLIST.md` for detailed feature breakdown.

---

**Happy coding!** 🚀
