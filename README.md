# Orgo Workstation

A native desktop application for monitoring and interacting with Hermes agents across multiple Orgo VPS instances.

## Documentation

This project is documented in two companion files:

### **md.md** — Product & Architecture Design
Start here. This is the main design document that explains:
- What Orgo Workstation is and why it exists
- User experience and workflows
- Architecture overview and core principles
- Security and reliability model
- Roadmap with phases and success criteria
- Open questions and validation needs

**Best for**: Product managers, stakeholders, architects, understanding the "why."

### **IMPLEMENTATION_NOTES.md** — Technical Specifications
Use this while building. It contains:
- Concrete SSH parameters (timeouts, keepalive, backoff schedules)
- Hermes agent contract (required paths, file formats, schemas)
- Discovery and polling mechanisms with code examples
- Agent state machine and detection logic
- SSH channel multiplexing approach
- Error handling strategy and fallbacks
- Performance and resource targets
- Comprehensive validation checklist
- Configuration schema for operators
- Testing strategy and phase success metrics
- Open implementation questions

**Best for**: Engineers implementing features, DevOps validating assumptions against real Hermes agents.

## Quick Start for Developers

1. **Read md.md** to understand the product vision and architecture.
2. **Skim IMPLEMENTATION_NOTES.md** sections 1–5 to understand the technical constraints.
3. **Run the validation checklist** (Section 8 in IMPLEMENTATION_NOTES.md) against your actual Hermes agents before committing to the design.
4. **Start Phase 1** (Connection & Discovery) using the success metrics in Section 11.

## Roadmap

### Phase 1: Connection & Discovery
Build the foundation: add VPS profiles, connect via SSH, discover agents.  
**Est. time**: 1–2 weeks

### Phase 2: Dashboard
Build the Kanban board for monitoring agents across all connected VPSs.  
**Est. time**: 2–3 weeks

### Phase 3: Logs & Interaction
Add log streaming and chat-style user input for agents.  
**Est. time**: 2–3 weeks

### Phase 4: Packaging & Polish
Prepare for distribution: signing, auto-updates, onboarding.  
**Est. time**: 1–2 weeks

## Key Assumptions to Validate

Before finalizing Phase 1, the team must validate:

- [ ] Hermes agents consistently expose `~/.agents/<id>/metadata.json`, `status`, and log files
- [ ] Agent status maps to `offline|idle|busy|done|error`
- [ ] Log rotation doesn't break `tail -f` streams
- [ ] FIFO input mechanism (optional) works as expected
- [ ] SSH access to agent paths is available without elevated permissions
- [ ] Five-second polling is acceptable for your deployment scale

See **IMPLEMENTATION_NOTES.md, Section 8** for the full checklist.

## Architecture at a Glance

```
┌──────────────────────────────────────────┐
│       Orgo Workstation (Electron)        │
├──────────────────────────────────────────┤
│  UI: Kanban Dashboard, Chat, VPS Manager │
├──────────────────────────────────────────┤
│  Main Process:                           │
│  - SSH Connection Manager                │
│  - Agent Discovery & State Cache         │
│  - Credential Storage (keytar)           │
├──────────────────────────────────────────┤
│  Over SSH to each Orgo VPS:              │
│  - Agent metadata, status, logs          │
│  - Chat input mechanism (FIFO)           │
└──────────────────────────────────────────┘
```

**Key principle**: No central backend. All data flows directly between the user's machine and each Orgo instance over SSH.

## Tech Stack

- **Framework**: Electron (Main + Renderer processes)
- **UI**: React with Tailwind CSS
- **SSH**: `ssh2` (Node.js library)
- **Credentials**: `keytar` (system keychain)
- **State**: Zustand or Redux
- **Packaging**: `electron-builder`

## Security Model

- SSH credentials stored in OS keychain (never in code or config)
- All logs and chat interactions remain local
- No third-party cloud relay or analytics
- SSH keys with passphrases recommended over passwords
- Write actions (send message, stop agent) require explicit user action

For detailed security & privacy model, see **md.md, Security and Privacy Model**.

## Contributing

1. Ensure you understand the product vision (**md.md**)
2. Check the technical specs before implementing (**IMPLEMENTATION_NOTES.md**)
3. Validate assumptions against real Hermes agents
4. Follow the phase roadmap; don't jump ahead
5. Track progress against phase success criteria

## Questions?

- **Architecture questions**: See md.md
- **Technical implementation details**: See IMPLEMENTATION_NOTES.md
- **Validation blockers**: Check Section 8 (Validation Checklist) in IMPLEMENTATION_NOTES.md
- **Open questions**: See md.md, "Open Questions" section

---

**Version**: 1.0  
**Last Updated**: 2026-05-19  
**Status**: Architecture validated; ready for Phase 1 implementation
# orgo-workstation
