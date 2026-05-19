# Orgo Workstation: Implementation Notes

**Companion to md.md** — Technical specs, parameters, and validation checklist for the core workflows.

---

## 1. Concrete Technical Parameters

These values should be configurable and tuned based on real-world testing with actual Hermes agents.

### SSH Connection Management
- **Connection timeout**: 10 seconds (fail-fast; user will see "Offline" badge)
- **Keepalive interval**: 30 seconds (detect dropped connections quickly)
- **Reconnect backoff schedule**: 1s → 2s → 5s → 10s → 30s (exponential, max 30s)
- **Max concurrent SSH connections per VPS**: 3 (discovery, polling, log streaming)
- **Session idle timeout**: Never (connections should stay alive as long as app is running)

### Agent Monitoring & Polling
- **Status polling interval**: 5 seconds (configurable: min 2s, max 30s)
- **Discovery re-run interval**: 30 seconds (or on explicit "Refresh" button)
- **State cache TTL**: 5 seconds (match polling interval)
- **Agent state change debounce**: 500ms (avoid rapid UI re-renders)

### Log Streaming & Buffering
- **Log buffer size per agent**: 1MB max (older lines are discarded)
- **Chat history fetch limit**: 50 most recent messages on open
- **Output truncation**: If >10,000 lines in chat, show latest 100 + "Load More" button
- **Line buffering for `tail -f`**: Enable `--line-buffered` in all pipes to avoid SSH latency

### Chat & Input
- **Message timeout**: 5 seconds (no response = "Waiting for agent...")
- **Input FIFO write timeout**: 3 seconds
- **Max message size**: 10KB (prevent abuse)
- **Message queue depth**: 10 (buffer messages if agent is slow)

---

## 2. Hermes Agent Contract (To Be Validated)

The workstation assumes Hermes agents expose the following paths and behaviors. **These must be validated before committing to the design.**

### Required Paths
```
~/.agents/
├── agent-<id>/
│   ├── metadata.json          # Must exist; agent identity
│   ├── status                 # Single-line status file
│   ├── logs/
│   │   └── current.log        # Main output stream (tail-able)
│   └── input.fifo             # Optional; for user input
```

### metadata.json Schema
```json
{
  "id": "agent-12345",
  "name": "DataFetcher",
  "role": "data-ingestion",
  "created_at": "2026-05-19T10:30:00Z",
  "version": "1.0.0",
  "status_file": "~/.agents/agent-12345/status",
  "logs_dir": "~/.agents/agent-12345/logs"
}
```

### status File Format
Single line, one of: `offline | idle | busy | done | error`

Example:
```
busy
```

If more context is needed (e.g., error reason), extend to:
```
error: /home/avi/.agents/agent-1/logs/current.log line 1234: connection timeout
```

### Log File Format
Each line should include a timestamp (ISO-8601 or Unix epoch). Example:
```
2026-05-19T10:35:42.123Z [INFO] Task started
2026-05-19T10:35:43.456Z [DEBUG] Processing item 1 of 100
2026-05-19T10:35:50.789Z [INFO] Task completed
```

### Input FIFO Contract (Optional, For Chat)
- **Location**: `~/.agents/<agent-id>/input.fifo`
- **Message format**: One JSON object per line
  ```json
  {"type": "user_input", "timestamp": "2026-05-19T10:35:00Z", "content": "What's the status?"}
  ```
- **Agent behavior**: Read from FIFO, process, write output to logs
- **Blocking**: FIFO write should not block UI (3s timeout, then queue for retry)

---

## 3. Discovery Implementation

### Primary Path: Metadata-Based
```bash
find ~/.agents -type d -name "agent-*" -exec cat {}/metadata.json \; 2>/dev/null | jq -s '.'
```

Expected output: JSON array of agent metadata objects.

### Fallback Path: Process-Based (Less Reliable)
```bash
ps aux | grep -i hermes | grep -v grep | awk '{print $NF}'
```

This is **not sufficient alone**; use only if metadata discovery fails and log a warning to the user.

### Discovery Frequency
- **On VPS connect**: Run immediately (user expects agents to appear within 2-3s)
- **Periodic**: Every 30 seconds, or when user clicks "Refresh"
- **On agent status change**: If a new agent appears or an agent disappears, update immediately

---

## 4. Agent State Machine

```
         ┌─────────────┐
         │   Offline   │
         └──────┬──────┘
                │ (SSH connects, agent found)
                ▼
         ┌─────────────┐
    ┌───▶│    Idle     │◀────┐
    │    └──────┬──────┘     │ (task done)
    │           │ (task starts)
    │           ▼
    │    ┌─────────────┐
    │    │     Busy    │
    │    └──────┬──────┘
    │           │
    │      ┌────┴────┐
    │      ▼         ▼
    │  ┌────────┐ ┌───────┐
    └──│  Done  │ │ Error │
       └────────┘ └───┬───┘
                      │
                      ▼
                 (manual restart
                  or auto-retry)
```

### State Detection Logic
| State | Detection Method | Fallback |
|-------|------------------|----------|
| **Offline** | SSH unreachable OR agent process missing (`pgrep hermes`) | None — assume offline |
| **Idle** | Status file = `idle` OR no lock file at `~/.agents/<id>/lock` | Check if `current.log` has been updated in last 30s |
| **Busy** | Status file = `busy` OR lock file exists | Check if `current.log` is growing |
| **Done** | Status file = `done` | Check if exit code is 0 in last log line |
| **Error** | Status file = `error` OR exit code non-zero | Regex search in logs for `ERROR\|FAIL\|Traceback` |

---

## 5. SSH Channel Multiplexing

To avoid opening 3+ SSH connections per VPS, use SSH channel multiplexing:

```javascript
// Pseudo-code
const mainConnection = ssh2.connect(hostConfig);

// Reuse for discovery
const discoveryStream = mainConnection.exec('find ~/.agents...');

// Reuse for polling
const statusStream = mainConnection.exec('cat ~/.agents/*/status');

// Reuse for log tailing (separate channel, same connection)
const tailStream = mainConnection.exec('tail -f ~/.agents/agent-123/logs/current.log');
```

This reduces SSH overhead and connection limits on remote side.

---

## 6. Error Handling Strategy

### SSH-Level Errors
| Error | User Sees | Workstation Does |
|-------|-----------|------------------|
| Timeout (>10s) | "Offline — Retrying..." | Backoff reconnect |
| Auth failure | "Connection failed: invalid credentials" | Stop retry, show setup UI |
| Host unreachable | "Offline — Retrying..." | Backoff reconnect |
| Connection reset | "Reconnecting..." | Backoff reconnect |

### Agent-Level Errors
| Error | User Sees | Workstation Does |
|-------|-----------|------------------|
| Agent not found | Agent card shows "Offline" | Remove from dashboard if missing for >1 min |
| Status file corrupted | "Status unknown" badge | Log error, skip update, retry next cycle |
| FIFO write fails | "Message not sent — Retry?" | Queue message, retry on next poll |
| Log file missing | "No logs available" | Graceful fallback; don't crash |

### UI Error Notifications
- Toast notifications for transient errors (e.g., "Log stream interrupted")
- Persistent badges for ongoing issues (e.g., "VPS Offline" on VPS card)
- Error detail panel accessible from each agent card

---

## 7. Performance & Resource Targets

These are targets; validate against real deployments.

### Memory
- **Idle state**: <50MB
- **With 10 VPSs, 5 agents each (50 agents)**: <150MB
- **With 50 agents, all Busy**: <250MB
- **Log buffer**: 1MB × number of agents with open chat panels

### CPU
- **Polling cycle (5s)**: <1% average
- **Log streaming (active tail)**: <0.5% per agent
- **UI render on state change**: <100ms spike

### Network
- **Discovery**: ~500 bytes / VPS
- **Polling**: ~100 bytes / agent (status file)
- **Log tail**: Variable (depends on agent output)
- **Chat message**: ~500 bytes

With 10 VPSs × 5 agents × 5s polling = ~100 bytes × 10 agents / 5s ≈ **200 bytes/sec baseline**.

---

## 8. Validation Checklist

Before finalizing Phase 1, validate these assumptions against real Hermes agents:

### Agent Runtime
- [ ] Does the Hermes agent runtime create `metadata.json` reliably?
- [ ] What are the actual paths? (assume `~/.agents/<id>/metadata.json`)
- [ ] Does agent state actually map to `offline|idle|busy|done|error`?
- [ ] Are status transitions atomic? (can we read a partial/corrupt status file?)
- [ ] What happens when an agent crashes? Can we detect it?
- [ ] Is log rotation configured? Will `tail -f` break if logs rotate?

### Input Mechanism
- [ ] Is the FIFO contract (`~/.agents/<id>/input.fifo`) supported?
- [ ] If not, what is the alternative for user input? (stdin? HTTP? webhook?)
- [ ] How does the agent differentiate user input from other messages?
- [ ] Is FIFO write atomic? What if the agent is slow?

### Discovery & Monitoring
- [ ] Can we run `find ~/.agents` without elevated permissions?
- [ ] Does metadata include all fields we need (name, role, created_at)?
- [ ] Is process-based discovery reliable enough as a fallback? (How many false positives?)
- [ ] Can we detect when an agent is added/removed mid-session?

### SSH Conventions
- [ ] What's the minimum SSH version required?
- [ ] Does the remote support `tail -f`? (some minimal environments don't)
- [ ] Can we create/write to FIFOs over SSH, or do we need local permissions?
- [ ] Are there path restrictions on the Orgo instances? (e.g., `~` not expandable)

### Operational
- [ ] How many concurrent agents is realistic per VPS?
- [ ] What happens during agent updates? (Do logs disappear? Do processes restart?)
- [ ] Is there a recovery procedure if an agent gets stuck?

---

## 9. Configuration & Env Vars

Proposed `.env` or `config.json` for operators:

```json
{
  "polling": {
    "interval_ms": 5000,
    "discovery_interval_ms": 30000
  },
  "ssh": {
    "timeout_ms": 10000,
    "keepalive_interval_ms": 30000,
    "max_retries": 5,
    "backoff_schedule_ms": [1000, 2000, 5000, 10000, 30000]
  },
  "logging": {
    "buffer_size_mb": 1,
    "chat_history_limit": 50,
    "truncation_threshold": 10000
  },
  "agent": {
    "status_file": "~/.agents/{id}/status",
    "metadata_file": "~/.agents/{id}/metadata.json",
    "logs_dir": "~/.agents/{id}/logs",
    "input_fifo": "~/.agents/{id}/input.fifo"
  }
}
```

Users and operators can override these without code changes.

---

## 10. Testing Strategy

### Unit Tests
- SSH connection manager (mock `ssh2`)
- Agent state machine (offline → idle → busy → done)
- Log parser (timestamp extraction)
- Message serialization (JSON schema validation)

### Integration Tests
- Real SSH connection to a test VPS
- Full discovery → polling → state update cycle
- Message send and log stream capture

### E2E Tests
- Add VPS profile → discover agents → watch state changes → send message → verify response
- Test offline/reconnect scenarios (disconnect network, see badges update, reconnect)
- Test error cases (corrupted status file, missing log, FIFO write fails)

---

## 11. Phase Success Metrics

### Phase 1: Connection & Discovery
- [ ] User can add VPS with SSH key
- [ ] Connection succeeds within 3 seconds
- [ ] Agent discovery completes within 5 seconds
- [ ] Agents appear in UI immediately after discovery
- [ ] Credentials are encrypted in local storage
- [ ] Reconnection works after app restart

### Phase 2: Dashboard
- [ ] All agents visible in their status columns
- [ ] State updates every 5 seconds
- [ ] Dashboard loads in <1 second
- [ ] Offline VPS badge is visible
- [ ] Filtering by status/VPS works
- [ ] Search by agent name works

### Phase 3: Logs & Chat
- [ ] Agent detail view opens in <1 second
- [ ] Last 50 messages load and display
- [ ] `tail -f` streams new logs in real-time (<2s latency)
- [ ] User can send a chat message
- [ ] Message appears in logs within 5 seconds
- [ ] "Load More" button works for history
- [ ] No UI freeze during log streaming

### Phase 4: Packaging
- [ ] App builds to DMG (macOS) and EXE (Windows)
- [ ] Installers are signed and verified
- [ ] App runs without terminal or dev setup
- [ ] Auto-update check works on startup
- [ ] First-time setup wizard guides users through adding a VPS

---

## 12. Open Implementation Questions

1. **How should we handle agent name conflicts across VPSs?** (Display full path: `VPS-A / agent-123`?)
2. **Should chat history persist locally, or only read from agent logs?** (Trade-off: storage vs. consistency)
3. **How should we handle very large log files?** (E.g., 100MB agent logs — should we truncate on first load?)
4. **Should we support agent grouping by role or team?** (Or keep UI flat for Phase 1?)
5. **What's the strategy for handling credentials on Linux?** (Secret Service spec is not universal)
6. **Should stop/kill commands require explicit confirmation?** (Or trust the user?)
7. **How should we display time zones in logs?** (UTC? Local? Configurable?)

---

**Last Updated**: 2026-05-19  
**Status**: Ready for Phase 1 validation
