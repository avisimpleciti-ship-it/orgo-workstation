# Phase 1: Connection & Discovery — Implementation Checklist

**Phase Goal**: Build SSH connection management, VPS profile creation, and agent discovery.  
**Success Criteria**: User can add a VPS, connect, and see discovered agents in <10 seconds.

---

## Pre-Implementation Validation

Before writing code, confirm these against your actual Hermes agent setup:

- [ ] Agents expose `~/.agents/<agent-id>/metadata.json` with required fields (name, role, created_at)
- [ ] `find ~/.agents -type d -name "agent-*" -exec cat {}/metadata.json \;` works and is parseable
- [ ] Process-based discovery (`ps aux | grep hermes`) works as a fallback
- [ ] SSH keys have proper permissions (600 on private key files)
- [ ] User running the workstation can `tail -f` agent log files over SSH
- [ ] Log file paths are consistent across agents (e.g., `logs/current.log`)

**Blocker**: If any of these fail, you'll need to agree on a revised agent contract before proceeding.

---

## Codebase Setup

### Repository & Dependencies
- [ ] Initialize Node.js + npm project
- [ ] Add Electron as dev dependency: `npm install --save-dev electron`
- [ ] Add ssh2: `npm install ssh2`
- [ ] Add keytar: `npm install keytar`
- [ ] Add Zustand (or Redux): `npm install zustand`
- [ ] Set up build tool (`electron-builder`): `npm install --save-dev electron-builder`
- [ ] Create basic file structure:
  ```
  src/
    main/
      index.js              # Electron main process
      ssh-manager.js        # SSH connection pool
      credential-store.js   # Keytar integration
      discovery.js          # Agent discovery logic
    renderer/
      index.html
      index.js
      App.jsx               # React entry point
      store.js              # Zustand store
    config/
      electron-builder.js
  ```

### Development Setup
- [ ] Configure eslint + prettier for code style
- [ ] Set up Jest for unit tests
- [ ] Create basic Electron app scaffold (window, IPC, React mounting)
- [ ] Verify Electron app runs: `npm start`

---

## Feature: VPS Profile Management

### UI Components
- [ ] Build "Add VPS" dialog with form fields:
  - [ ] Alias (e.g., "prod-cluster")
  - [ ] Host (e.g., "192.168.1.100")
  - [ ] SSH Port (default 22)
  - [ ] Username
  - [ ] Auth method selector (SSH Key vs Password)
  - [ ] SSH Key path selector (if using key)
  - [ ] Password input (if using password)
  - [ ] Test Connection button
- [ ] Build VPS profile list view showing:
  - [ ] Alias
  - [ ] Host + port
  - [ ] Connection status badge (Connecting, Connected, Offline, Reconnecting)
  - [ ] Edit button
  - [ ] Delete button
  - [ ] Refresh button

### IPC Endpoints (Main ↔ Renderer)
| Command | Args | Response |
|---------|------|----------|
| `add-vps` | `{alias, host, port, username, auth_method, key_path or password}` | `{success: bool, error?: string}` |
| `test-connection` | `{vps_id}` | `{success: bool, error?: string}` |
| `list-vps` | — | `{vps_list: [{id, alias, host, port, status}]}` |
| `delete-vps` | `{vps_id}` | `{success: bool}` |
| `get-vps` | `{vps_id}` | `{vps: {id, alias, host, port, status}}` |

---

## Feature: Credential Storage

### Keytar Integration
- [ ] Create `CredentialStore` class:
  - [ ] `saveCredential(service, account, password)` — stores in system keychain
  - [ ] `getCredential(service, account)` — retrieves from system keychain
  - [ ] `deleteCredential(service, account)` — removes from system keychain
- [ ] Service name: `orgo-workstation`
- [ ] Account name: `{vps-id}:{auth-type}` (e.g., `vps-123:ssh-key-path` or `vps-123:password`)
- [ ] SSH key content (if pasting) is stored as-is; file paths are stored plaintext
- [ ] On app load, validate stored credentials exist on disk (for key-based auth)

### Configuration Storage
- [ ] Create local config file: `~/.claude/orgo-workstation/profiles.json` (plaintext)
- [ ] Store non-secret profile data:
  ```json
  {
    "vps_profiles": [
      {
        "id": "vps-1",
        "alias": "prod-cluster",
        "host": "192.168.1.100",
        "port": 22,
        "username": "orgo",
        "auth_method": "ssh-key",
        "key_path": "/Users/avi/.ssh/orgo-prod.pem"
      }
    ]
  }
  ```
- [ ] Ensure directory exists with proper permissions (700)
- [ ] Handle file I/O errors gracefully (log warning, show UI message)

### Security Validation
- [ ] Test credential retrieval on Windows (Credential Manager), macOS (Keychain), Linux (Secret Service)
- [ ] Verify SSH key permissions are checked (warn if key is world-readable)
- [ ] Test credential deletion on app uninstall
- [ ] Verify stored credentials are not logged or exposed in error messages

---

## Feature: SSH Connection Management

### SSH Manager Class
```javascript
class SSHManager {
  constructor() {
    this.connections = new Map(); // vps_id → ssh2.Client
    this.connectionStates = new Map(); // vps_id → 'connecting'|'connected'|'reconnecting'|'offline'
  }
  
  async connect(vpsProfile) { /* ... */ }
  async disconnect(vpsId) { /* ... */ }
  async exec(vpsId, command) { /* ... */ }
  async getStream(vpsId, command) { /* returns readable stream */ }
  onStateChange(callback) { /* emit connection state changes */ }
}
```

### Connection Lifecycle
- [ ] **Connect**:
  - [ ] Retrieve credentials from keytar
  - [ ] Initiate SSH connection with 10s timeout
  - [ ] Emit `connection:connecting` event
  - [ ] On success: emit `connection:connected`, cache connection
  - [ ] On failure: emit `connection:offline`, start backoff retry
- [ ] **Keepalive**:
  - [ ] Send keepalive packet every 30 seconds on active connection
  - [ ] Detect dropped connections (ECONNRESET, socket close)
- [ ] **Reconnect**:
  - [ ] Exponential backoff: 1s, 2s, 5s, 10s, 30s (then repeat 30s)
  - [ ] Cancel backoff loop if user manually disconnects
  - [ ] Emit `connection:reconnecting` event during backoff
  - [ ] Emit `connection:offline` if all retries exhausted (10 attempts)
- [ ] **Disconnect**:
  - [ ] Close SSH connection gracefully
  - [ ] Cancel any pending reconnect backoff
  - [ ] Emit `connection:offline` event

### Connection Pooling
- [ ] Maintain one primary SSH connection per VPS for discovery & polling
- [ ] Reuse connection for multiple commands using SSH channels
- [ ] Implement command queue: if connection is reconnecting, buffer commands
- [ ] Timeout individual commands at 5 seconds (separate from connection timeout)

### Error Handling
- [ ] Catch `Error: connect ECONNREFUSED` → "Connection refused (host down?)"
- [ ] Catch `Error: All configured authentication methods failed` → "Invalid credentials"
- [ ] Catch `Error: Socket timeout` → "Connection timeout"
- [ ] Catch `Error: net.notFound` → "Host not found"
- [ ] For any error, emit structured event: `{vps_id, error_code, error_message, is_retryable}`

### Testing
- [ ] Unit test: connection state machine (connecting → connected → offline → reconnecting)
- [ ] Unit test: backoff schedule (verify 1s, 2s, 5s, 10s, 30s timing)
- [ ] Integration test: connect to real test VPS, verify keepalive, simulate disconnect
- [ ] Integration test: auth failure, verify error message doesn't expose password

---

## Feature: Agent Discovery

### Discovery Engine Class
```javascript
class DiscoveryEngine {
  async discover(sshManager, vpsId) {
    // Returns array of agent metadata objects
  }
}
```

### Discovery Flow
- [ ] **Primary path**:
  - [ ] Execute: `find ~/.agents -type d -name "agent-*" -exec cat {}/metadata.json \; 2>/dev/null`
  - [ ] Parse output as JSON array
  - [ ] Validate each object has required fields: `id`, `name`, `role`, `created_at`
  - [ ] Return validated agents
- [ ] **Fallback path**:
  - [ ] If primary path returns empty or errors, log warning
  - [ ] Execute: `ps aux | grep -i hermes | grep -v grep`
  - [ ] Extract agent PIDs and guess names (less reliable)
  - [ ] Return agents with status `unknown`
- [ ] **Timeout**: 5 seconds (fail gracefully if agent dirs are large)
- [ ] **Frequency**: Run on VPS connect, then every 30s, or on explicit refresh

### State Update after Discovery
- [ ] Compare newly discovered agents against cached agents
- [ ] Add new agents: emit `agent:discovered` event
- [ ] Remove missing agents: emit `agent:removed` event after 1 minute (grace period for transient drops)
- [ ] Emit `discovery:complete` with full agent list

### Caching
- [ ] Cache discovered agents in memory (Zustand store)
- [ ] Cache TTL: 30 seconds (refreshes on schedule or on demand)
- [ ] Clear cache on VPS disconnect

### Testing
- [ ] Mock SSH manager, test discovery command generation
- [ ] Parse sample `metadata.json` files (valid and corrupted)
- [ ] Verify fallback path works when primary fails
- [ ] Test timeout behavior (discovery takes >5s)

---

## State Management (Zustand)

### Store Schema
```javascript
{
  vps: {
    list: [ /* VPS profiles */ ],
    states: { vps_id → 'connecting'|'connected'|'reconnecting'|'offline' },
    errors: { vps_id → error_message }
  },
  agents: {
    byVps: { vps_id → [agents] },
    cache_age: { vps_id → timestamp },
    last_discovery: timestamp
  },
  ui: {
    selected_vps: vps_id,
    show_add_dialog: bool,
    discovery_in_progress: bool
  }
}
```

### Store Actions
- [ ] `addVps(vpsProfile)` — add VPS profile, trigger connect
- [ ] `removeVps(vpsId)` — delete profile and cached agents
- [ ] `setVpsState(vpsId, state)` — 'connecting'|'connected'|'offline'
- [ ] `setVpsError(vpsId, error)` — store error message for display
- [ ] `setAgents(vpsId, agents)` — update agent list for VPS
- [ ] `addAgent(vpsId, agent)` — add single agent (on discovery)
- [ ] `removeAgent(vpsId, agentId)` — remove single agent
- [ ] `selectVps(vpsId)` — set active VPS in UI

### UI Updates
- [ ] VPS profile list updates when `vps.list` changes
- [ ] VPS status badge updates when `vps.states[vpsId]` changes
- [ ] Error messages display when `vps.errors[vpsId]` is set
- [ ] Discovery spinner shows when `ui.discovery_in_progress` is true

---

## IPC Architecture

### Main Process → Renderer
- [ ] `vps:state-changed` → `{vps_id, state, error?}`
- [ ] `agents:discovered` → `{vps_id, agents}`
- [ ] `agents:removed` → `{vps_id, agent_id}`
- [ ] `discovery:in-progress` → `{vps_id, progress}`

### Renderer → Main Process (via invoke)
- [ ] `add-vps` → create profile, test connection, store credential
- [ ] `test-connection` → verify SSH connection
- [ ] `remove-vps` → delete profile and cached agents
- [ ] `list-vps` → return VPS profiles and current states
- [ ] `refresh-agents` → force rediscovery on a VPS

---

## UI Views (Minimal Phase 1)

### Main Window
- [ ] Window size: 1200x800 (resizable)
- [ ] Title: "Orgo Workstation"
- [ ] Simple two-column layout:
  - Left: VPS profile list with "Add VPS" button
  - Right: Discovered agents for selected VPS (if any)

### Add VPS Dialog
- [ ] Modal overlay
- [ ] Form fields as described in "Feature: VPS Profile Management"
- [ ] Submit button: "Add VPS" (disabled until test connection succeeds)
- [ ] Test Connection button (shows "Testing..." during SSH test)
- [ ] Cancel button
- [ ] Error message display (red text, below form)

### VPS Profile Card (in list)
- [ ] Alias (bold)
- [ ] Host:Port (gray text)
- [ ] Status badge (green "Connected", gray "Offline", yellow "Reconnecting")
- [ ] Edit button (future)
- [ ] Delete button (with confirmation)
- [ ] Refresh icon (manual rediscovery)

### Agent List (for selected VPS)
- [ ] Shows "Discovering..." spinner if discovery in progress
- [ ] Shows "No agents found" if discovery returns empty
- [ ] Lists agents as simple rows: `Agent Name — Status — Last Updated`
- [ ] Placeholder only; agent detail view comes in Phase 3

### Status Bar
- [ ] Bottom of window: Connection status, agent count, last update timestamp

---

## Error Scenarios to Handle

- [ ] User adds VPS with invalid hostname → show "Host not found"
- [ ] User provides wrong SSH key → show "Authentication failed"
- [ ] SSH key file doesn't exist → show "Key file not found"
- [ ] VPS goes offline mid-session → show "Reconnecting..." badge, pause discovery
- [ ] Discovery command times out → show "Discovery timed out", allow retry
- [ ] Agent metadata.json is corrupted → skip that agent, show warning
- [ ] User deletes VPS while discovery is in progress → cancel discovery, cleanup
- [ ] SSH connection lost during command → queue command for retry, show user notification
- [ ] Credential store fails (e.g., macOS Keychain locked) → show "Unlock keychain" prompt

---

## Testing Checklist

### Unit Tests
- [ ] SSH connection state machine
- [ ] Credential store (mock keytar)
- [ ] Discovery engine (mock SSH)
- [ ] Zustand store actions and selectors
- [ ] IPC command handlers

### Integration Tests
- [ ] Connect to test VPS, run discovery, verify agents appear
- [ ] Add VPS with SSH key, delete VPS, verify credential deleted
- [ ] Simulate network drop, verify reconnection backoff
- [ ] Test SSH command timeout (5s)

### Manual Testing (Pre-Commit)
- [ ] Add VPS with SSH key auth → verify connection succeeds
- [ ] Add VPS with password auth → verify credential stored securely
- [ ] Refresh agents → verify discovery runs and agents update
- [ ] Delete VPS → verify profile removed and credential cleared
- [ ] Restart app → verify auto-reconnect to saved VPSs works
- [ ] Unplug network → verify "Offline" badge appears, reconnect attempts shown
- [ ] Plug network back in → verify reconnection succeeds within 30s

---

## Acceptance Criteria for Phase 1

- [ ] User can add a VPS with SSH key or password
- [ ] App stores credentials securely in OS keychain
- [ ] Connection test succeeds within 3 seconds
- [ ] Agent discovery runs automatically and completes within 5 seconds
- [ ] Agents appear in the UI immediately after discovery
- [ ] Connection status is visible for each VPS (Connected, Offline, Reconnecting)
- [ ] If VPS goes offline, app reconnects with backoff; UI shows "Reconnecting..."
- [ ] User can delete a VPS profile; credential is removed
- [ ] App auto-connects to saved VPSs on startup
- [ ] No SSH credentials are logged or exposed in error messages
- [ ] All errors are user-friendly and actionable (not raw stack traces)

---

## Next Steps (Phase 2)

Once Phase 1 is complete and working with real agents, move to Phase 2:

- Build the Kanban dashboard with status columns
- Implement 5-second polling for agent status updates
- Design and test the UI/UX for agent monitoring

For Phase 2 details, see **IMPLEMENTATION_NOTES.md, Section 9 (Testing Strategy)** and **md.md, Phase 2: Dashboard**.

---

**Last Updated**: 2026-05-19  
**Status**: Ready for development
