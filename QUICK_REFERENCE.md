# Orgo Workstation: Quick Reference

## Project Overview

**Orgo Workstation** is a local-first, SSH-based desktop application for monitoring and managing Hermes agents across multiple Orgo VPS instances. No central server, no cloud dependency—just SSH.

## Architecture at a Glance

```
┌─────────────────────────────────────────────────────┐
│                Orgo Workstation                     │
│              (Electron + React App)                 │
├─────────────────────────────────────────────────────┤
│                                                     │
│  Renderer (UI)                    Main (Backend)   │
│  ├─ App.jsx                       ├─ SSH Manager   │
│  ├─ VpsList                       ├─ Discovery     │
│  ├─ AgentList                     ├─ Credentials   │
│  ├─ AddVpsDialog            ◄────► ├─ Config       │
│  └─ Zustand Store                 └─ IPC Handlers  │
│                                                     │
├─────────────────────────────────────────────────────┤
│                      IPC Bridge                     │
├─────────────────────────────────────────────────────┤
│                                                     │
│  SSH to Orgo VPS Instances                         │
│  ├─ VPS 1 (SSH) ──────► Hermes Agents + Logs       │
│  ├─ VPS 2 (SSH) ──────► Hermes Agents + Logs       │
│  └─ VPS N (SSH) ──────► Hermes Agents + Logs       │
│                                                     │
└─────────────────────────────────────────────────────┘
```

## Key Components

### Electron Main Process (`src/main/`)

| Module | Responsibility |
|--------|-----------------|
| `index.js` | App initialization, IPC handlers, event emission |
| `ssh-manager.js` | SSH connections, keepalive, reconnection with backoff |
| `discovery.js` | Find Hermes agents via metadata or process inspection |
| `credential-store.js` | Secure storage in OS keychain (keytar) |
| `config-store.js` | VPS profile persistence to local JSON |
| `preload.js` | Safe IPC bridge to renderer process |

### React Components (`src/renderer/components/`)

| Component | Purpose |
|-----------|---------|
| `App.jsx` | Main app component, event setup, state management |
| `VpsList.jsx` | Sidebar with VPS profile list and controls |
| `AgentList.jsx` | Grid display of agents on selected VPS |
| `AddVpsDialog.jsx` | Modal form for adding new VPS profiles |

### State Management (`src/renderer/store.js`)

Zustand store with three categories:
- **VPS**: profiles, connection states, errors
- **Agents**: agents by VPS, cache timestamps
- **UI**: selected VPS, dialog visibility, discovery progress

## IPC Communication

### Main → Renderer (Events)
```javascript
mainWindow.webContents.send('vps:state-changed', { vps_id, state, error? })
mainWindow.webContents.send('agents:discovered', { vps_id, agents })
mainWindow.webContents.send('discovery:in-progress', { vps_id, progress })
```

### Renderer → Main (Requests)
```javascript
await electronAPI.addVps({ alias, host, port, username, auth_method, key_path?, password? })
await electronAPI.testConnection({ host, port, username, auth_method, key_path?, password? })
await electronAPI.listVps()
await electronAPI.deleteVps({ vps_id })
await electronAPI.refreshAgents({ vps_id })
await electronAPI.getVps({ vps_id })
```

## SSH Connection Lifecycle

```
User adds VPS
    ↓
Test Connection (10s timeout)
    ↓
Credentials stored in keychain
    ↓
Profile saved locally
    ↓
SSH connection opens (keepalive every 30s)
    ├─ Success → "connected" badge
    └─ Failure → Reconnect with backoff (1s, 2s, 5s, 10s, 30s...)
```

## Agent Discovery Flow

```
VPS connects
    ↓
Try metadata discovery: find ~/.agents -type d -name "agent-*"
    ├─ Success → Parse metadata.json from each agent
    └─ Failure → Fallback to process discovery: ps aux | grep hermes
    ↓
Return discovered agents with status
    ↓
Cache for 30 seconds (configurable)
    ↓
Display in UI
```

## Development Quick Start

```bash
# Install
npm install

# Start (launches React dev server + Electron)
npm start

# Or run separately:
npm run react-dev    # Terminal 1: React dev server
npm run electron     # Terminal 2: Electron app

# Build for production
npm run build        # All platforms
npm run build:mac    # macOS DMG only
npm run build:win    # Windows EXE only
```

## Common Tasks

### Add a test Orgo VPS
1. Click "Add VPS" button
2. Fill in: alias, host, port (22), username
3. Choose auth (SSH key or password)
4. Click "Test Connection" → should succeed in <3s
5. Click "Add VPS"
6. Agents discover automatically (5s)

### Debug SSH Connection Issues
- DevTools (Ctrl+Shift+I): Check Console for `[SSH]` messages
- Verify remote agent metadata: `cat ~/.agents/agent-*/metadata.json`
- Test SSH manually: `ssh user@host "find ~/.agents -type d"`

### View Stored Credentials
On macOS Keychain:
```bash
security find-generic-password -s "orgo-workstation"
```

On Linux (Secret Service):
```bash
secret-tool search label orgo-workstation
```

On Windows: Use Credential Manager GUI

## File Paths

| Item | Path |
|------|------|
| VPS Profiles | `~/.claude/orgo-workstation/profiles.json` |
| Credentials | OS Keychain (macOS), Credential Manager (Windows), Secret Service (Linux) |
| Logs | Browser DevTools (Ctrl+Shift+I) |
| Config | `~/.claude/orgo-workstation/` (created on first use) |

## Key Parameters

| Parameter | Value | Notes |
|-----------|-------|-------|
| SSH timeout | 10s | Fail-fast for unreachable hosts |
| Keepalive | 30s | Detect dropped connections quickly |
| Backoff schedule | 1s → 2s → 5s → 10s → 30s | Exponential, max 10 attempts |
| Discovery timeout | 5s | Command execution timeout |
| Discovery cache TTL | 30s | Agent list refresh interval |
| Polling interval | 5s | Will be used in Phase 2 |

## Data Structures

### VPS Profile
```javascript
{
  id: "vps-12345",
  alias: "prod-cluster",
  host: "192.168.1.100",
  port: 22,
  username: "orgo",
  auth_method: "ssh-key",  // or "password"
  credential_key: "192.168.1.100-orgo",
  created_at: "2026-05-19T10:30:00Z",
  updated_at: "2026-05-19T10:30:00Z"
}
```

### Agent (Discovery Result)
```javascript
{
  id: "agent-12345",
  name: "DataFetcher",
  role: "data-ingestion",
  created_at: "2026-05-19T10:30:00Z",
  status: "unknown",
  last_updated: "2026-05-19T10:35:00Z",
  discovery_method: "metadata"  // or "process"
}
```

## Validation Checklist Before Production Use

- [ ] Hermes agents have `.agents/<id>/metadata.json` with required fields (id, name, role, created_at)
- [ ] Agent log files exist at predictable paths (e.g., `logs/current.log`)
- [ ] SSH access works with your key/password on target VPSs
- [ ] OS keychain is configured and accessible
- [ ] Network connection to VPSs is stable
- [ ] Agent discovery takes <5 seconds even with 50+ agents
- [ ] Memory usage stays <200MB with typical workloads

## Troubleshooting

| Issue | Diagnosis | Fix |
|-------|-----------|-----|
| "Connection timeout" | VPS unreachable | Verify host reachable (`ping`), check SSH port |
| "Auth failed" | Bad credentials | Verify username/key path/password correct |
| "No agents found" | Agent structure differs | Check `~/.agents` exists and has `agent-*` dirs |
| Keytar error | System keychain locked/missing | Unlock keychain, install Secret Service (Linux) |
| React/build error | Dependency issue | `rm -rf node_modules && npm install` |
| High memory usage | Cache accumulation | Restart app, check agent count, report bug |

## Next Phase (Phase 2)

**Goal**: Build Kanban dashboard for real-time agent monitoring

- Implement 5-second polling for agent status
- Create Kanban board with columns: Offline, Idle, Busy, Done, Error
- Add filtering by VPS, status, agent name
- Real-time state updates with visual indicators

See `IMPLEMENTATION_NOTES.md` for technical specs.

---

**Questions?** Check DEVELOPMENT.md for detailed setup or IMPLEMENTATION_NOTES.md for technical specs.
