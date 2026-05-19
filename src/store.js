import create from 'zustand';

export const useStore = create((set, get) => ({
  // VPS state
  vps: {
    list: [],
    states: {}, // vps_id → 'connecting'|'connected'|'reconnecting'|'offline'
    errors: {}, // vps_id → error_message
  },

  // Agent state
  agents: {
    byVps: {}, // vps_id → [agents]
    cache_age: {}, // vps_id → timestamp
    last_discovery: null,
  },

  // UI state
  ui: {
    selected_vps: null,
    show_add_dialog: false,
    discovery_in_progress: {}, // vps_id → bool
    activity_events: [], // Recent events for activity feed
  },

  // Actions
  setVpsList: (list) => set((state) => ({ vps: { ...state.vps, list } })),

  setVpsState: (vps_id, state) =>
    set((prev) => ({
      vps: { ...prev.vps, states: { ...prev.vps.states, [vps_id]: state } },
    })),

  setVpsError: (vps_id, error) =>
    set((prev) => ({
      vps: { ...prev.vps, errors: { ...prev.vps.errors, [vps_id]: error } },
    })),

  setAgents: (vps_id, agents) =>
    set((prev) => ({
      agents: {
        ...prev.agents,
        byVps: { ...prev.agents.byVps, [vps_id]: agents },
        cache_age: { ...prev.agents.cache_age, [vps_id]: Date.now() },
      },
    })),

  addAgent: (vps_id, agent) =>
    set((prev) => ({
      agents: {
        ...prev.agents,
        byVps: {
          ...prev.agents.byVps,
          [vps_id]: [...(prev.agents.byVps[vps_id] || []), agent],
        },
      },
    })),

  removeAgent: (vps_id, agent_id) =>
    set((prev) => ({
      agents: {
        ...prev.agents,
        byVps: {
          ...prev.agents.byVps,
          [vps_id]: (prev.agents.byVps[vps_id] || []).filter((a) => a.id !== agent_id),
        },
      },
    })),

  removeVps: (vps_id) =>
    set((prev) => {
      const newStates = { ...prev.vps.states };
      const newErrors = { ...prev.vps.errors };
      const newByVps = { ...prev.agents.byVps };
      const newCacheAge = { ...prev.agents.cache_age };

      delete newStates[vps_id];
      delete newErrors[vps_id];
      delete newByVps[vps_id];
      delete newCacheAge[vps_id];

      return {
        vps: { ...prev.vps, states: newStates, errors: newErrors },
        agents: { ...prev.agents, byVps: newByVps, cache_age: newCacheAge },
      };
    }),

  selectVps: (vps_id) => set((state) => ({ ui: { ...state.ui, selected_vps: vps_id } })),

  openAddDialog: () => set((state) => ({ ui: { ...state.ui, show_add_dialog: true } })),

  closeAddDialog: () => set((state) => ({ ui: { ...state.ui, show_add_dialog: false } })),

  setDiscoveryInProgress: (vps_id, inProgress) =>
    set((prev) => ({
      ui: {
        ...prev.ui,
        discovery_in_progress: { ...prev.ui.discovery_in_progress, [vps_id]: inProgress },
      },
    })),

  addActivityEvent: (event) =>
    set((prev) => ({
      ui: {
        ...prev.ui,
        activity_events: [
          { ...event, id: Date.now() + Math.random() },
          ...prev.ui.activity_events,
        ].slice(0, 50), // Keep last 50 events
      },
    })),
}));
