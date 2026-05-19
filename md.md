# Orgo Workstation: Local-First Agent Management (Electron-based)

## 1. Executive Summary

Orgo Workstation is a native desktop application (DMG/EXE) designed for centralized monitoring and interaction with Hermes agents across multiple Orgo VPS instances. The architecture is strictly **local-first and SSH-based**, eliminating the need for a central backend, Redis, or SQL database. By connecting directly from the user's machine to each Orgo instance over SSH, the workstation ensures that credentials, logs, and chat interactions remain private and local. This "backend-less" approach makes the workstation plug-and-play, resilient, and easy to deploy for users who already operate Orgo instances.

## 2. Core Principles

*   **Unified Visibility**: A single dashboard to monitor Hermes agents from multiple Orgo VPS instances.
*   **Local-First Security**: SSH credentials and agent activity never leave the user's machine.
*   **Decentralized Infrastructure**: No mandatory hosted services for discovery, monitoring, or messaging.
*   **Direct Interaction**: Real-time log streaming and chat-style interaction without forcing users into terminal sessions.
*   **Resilient Connectivity**: Graceful handling of network failures, dropped connections, and agent-specific errors.

## 3. Architecture Overview

The workstation is built with **Electron**, using the Main process to manage persistent SSH connections and the Renderer process to provide a rich, responsive UI.

```mermaid
graph TB
    subgraph Renderer["Renderer Process (UI)"]
        Dashboard["Kanban Dashboard"]
        Chat["Agent Chat & Logs"]
        VPSManager["VPS Profile Manager"]
    end

    subgraph Main["Electron Main Process"]
        IPC["IPC Bridge"]
        SSHManager["SSH Connection Manager (ssh2)"]
        Discovery["Agent Auto-Discovery"]
        StateCache["Local Agent State Cache"]
        Secrets["Secure Credential Storage (keytar)"]
    end

    subgraph OrgoInstances["Orgo VPS Instances"]
        VPSA["VPS A (SSH)"]
        VPSB["VPS B (SSH)"]
        VPSA --> AgentsA["Hermes Agents & Logs"]
        VPSB --> AgentsB["Hermes Agents & Logs"]
    end

    Dashboard --> IPC
    Chat --> IPC
    VPSManager --> IPC
    IPC --> SSHManager
    SSHManager --> Secrets
    SSHManager --> Discovery
    SSHManager --> VPSA
    SSHManager --> VPSB
```

## 4. Key Workflows

### 4.1. VPS Connection & Profile Management
Users create connection profiles with an alias, host, SSH port, and credentials. The Electron Main process uses `keytar` to store secrets in the OS-native keychain. Connections are established using the `ssh2` library, with built-in keepalive and automatic reconnection logic.

### 4.2. Automatic Agent Discovery
Upon connecting to a VPS, the workstation executes a discovery command to find Hermes agents. The preferred method is structured discovery via metadata files:
```bash
find ~/.agents -type d -name "agent-*" -exec cat {}/metadata.json \; 2>/dev/null
```
If metadata is unavailable, the workstation falls back to process-based discovery (e.g., scanning `ps aux` for Hermes-related patterns).

### 4.3. Status Monitoring & Kanban Dashboard
The workstation polls agent status every 5 seconds (configurable). Statuses are categorized into a Kanban-style board:
*   **Offline**: VPS unreachable or agent process missing.
*   **Idle**: Agent is running but has no active task.
*   **Busy**: Agent is actively working on a task.
*   **Done**: Most recent task completed successfully.
*   **Error**: Agent failed or requires manual intervention.

### 4.4. Real-time Logs & Chat
*   **Logs**: Streamed via `tail -f` over SSH for live updates. Historical logs are fetched on demand.
*   **Chat**: User messages are written to a remote input mechanism (e.g., `~/.agents/<agent-id>/input.fifo`) over SSH. The agent's responses are captured from its log output and displayed in a chat-style UI.

## 5. Implementation Roadmap

### Phase 1: Connection & Discovery
*   Build the VPS profile manager and SSH connection logic.
*   Implement secure credential storage with `keytar`.
*   Develop the agent discovery scripts.

### Phase 2: Kanban Dashboard
*   Create the multi-VPS agent dashboard.
*   Implement status polling and state management in the UI.
*   Design clear indicators for connection health and agent states.

### Phase 3: Logs & Interaction
*   Build the agent detail view with log streaming.
*   Implement the chat-style input/output bridge over SSH.
*   Add basic agent control actions (Start, Stop, Restart).

### Phase 4: Packaging & Polish
*   Configure `electron-builder` for DMG and EXE generation.
*   Implement auto-updates and error notification systems.
*   Conduct final cross-platform validation on macOS and Windows.

## 6. Security & Reliability

*   **Data Privacy**: All logs and chat history are stored locally or fetched on-demand; no third-party cloud storage is used.
*   **Credential Safety**: SSH keys and passwords remain in the OS keychain.
*   **Robustness**: The app uses exponential backoff for reconnections and provides clear visual feedback when a VPS or agent is unreachable.

## 7. Decision Matrix

| Decision | Benefit | Tradeoff |
| :--- | :--- | :--- |
| **Electron** | Fast development, beautiful UI, full system permissions. | Larger bundle size. |
| **SSH-Only** | Uses existing infra, zero backend cost, local data. | Depends on stable SSH conventions. |
| **Polling** | Simple to implement and debug. | Not as "instant" as WebSockets (to be optimized later). |
| **Input FIFO** | Decouples UI from agent internals. | Requires agents to support the FIFO contract. |

This plan provides a clear, actionable path to building a powerful, local-first workstation that gives you total control over your Hermes agent fleet.
