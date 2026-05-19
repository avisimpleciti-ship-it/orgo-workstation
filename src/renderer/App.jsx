import React, { useEffect, useCallback } from 'react';
import { useStore } from './store';
import VpsList from './components/VpsList';
import AgentList from './components/AgentList';
import AddVpsDialog from './components/AddVpsDialog';
import './App.css';

export default function App() {
  const { vps, agents, ui, setVpsList, setVpsState, setVpsError, setAgents, selectVps, setDiscoveryInProgress, removeVps } =
    useStore();

  // Load VPS list on mount
  useEffect(() => {
    loadVpsList();
  }, []);

  // Set up event listeners
  useEffect(() => {
    const handleVpsStateChanged = (data) => {
      setVpsState(data.vps_id, data.state);
      if (data.error) {
        setVpsError(data.vps_id, data.error);
      }
    };

    const handleAgentsDiscovered = (data) => {
      setAgents(data.vps_id, data.agents);
      setDiscoveryInProgress(data.vps_id, false);
    };

    const handleDiscoveryProgress = (data) => {
      setDiscoveryInProgress(data.vps_id, data.progress);
    };

    window.electronAPI.onVpsStateChanged(handleVpsStateChanged);
    window.electronAPI.onAgentsDiscovered(handleAgentsDiscovered);
    window.electronAPI.onDiscoveryProgress(handleDiscoveryProgress);

    return () => {
      // In a real app, you'd want to clean up listeners
    };
  }, [setVpsState, setVpsError, setAgents, setDiscoveryInProgress]);

  const loadVpsList = useCallback(async () => {
    try {
      const result = await window.electronAPI.listVps();
      if (result.success) {
        setVpsList(result.vps_list);
        // Set states for each VPS
        result.vps_list.forEach((vps) => {
          setVpsState(vps.id, vps.status);
        });
      }
    } catch (error) {
      console.error('Error loading VPS list:', error);
    }
  }, [setVpsList, setVpsState]);

  const handleVpsSelect = useCallback(
    (vpsId) => {
      selectVps(vpsId);
    },
    [selectVps]
  );

  const handleDeleteVps = useCallback(
    async (vpsId) => {
      if (window.confirm('Are you sure you want to remove this VPS?')) {
        try {
          const result = await window.electronAPI.deleteVps(vpsId);
          if (result.success) {
            removeVps(vpsId);
            loadVpsList();
          }
        } catch (error) {
          console.error('Error deleting VPS:', error);
        }
      }
    },
    [removeVps, loadVpsList]
  );

  const handleAddVps = useCallback(
    async (vpsData) => {
      try {
        const result = await window.electronAPI.addVps(vpsData);
        if (result.success) {
          loadVpsList();
        } else {
          alert(`Error: ${result.error}`);
        }
      } catch (error) {
        console.error('Error adding VPS:', error);
        alert(`Error: ${error.message}`);
      }
    },
    [loadVpsList]
  );

  const selectedVps = vps.list.find((v) => v.id === ui.selected_vps);
  const selectedAgents = ui.selected_vps ? agents.byVps[ui.selected_vps] || [] : [];
  const isDiscoveringSelected = ui.selected_vps
    ? ui.discovery_in_progress[ui.selected_vps]
    : false;

  return (
    <div className="app">
      <header className="header">
        <h1>Orgo Workstation</h1>
        <p className="subtitle">Local-First Agent Management</p>
      </header>

      <div className="container">
        <aside className="sidebar">
          <VpsList
            vpsList={vps.list}
            states={vps.states}
            selectedVpsId={ui.selected_vps}
            onSelect={handleVpsSelect}
            onDelete={handleDeleteVps}
            onAddClick={() => useStore.setState({ ui: { ...useStore.getState().ui, show_add_dialog: true } })}
          />
        </aside>

        <main className="main-content">
          {selectedVps ? (
            <AgentList
              vps={selectedVps}
              agents={selectedAgents}
              isDiscovering={isDiscoveringSelected}
              onRefresh={() => window.electronAPI.refreshAgents(ui.selected_vps)}
            />
          ) : (
            <div className="empty-state">
              <p>Select a VPS or add a new one to get started</p>
              <button
                className="btn btn-primary"
                onClick={() => useStore.setState({ ui: { ...useStore.getState().ui, show_add_dialog: true } })}
              >
                Add VPS
              </button>
            </div>
          )}
        </main>
      </div>

      {ui.show_add_dialog && (
        <AddVpsDialog
          onAdd={handleAddVps}
          onCancel={() => useStore.setState({ ui: { ...useStore.getState().ui, show_add_dialog: false } })}
        />
      )}
    </div>
  );
}
