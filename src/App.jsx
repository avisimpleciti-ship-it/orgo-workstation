import React, { useEffect, useCallback } from 'react';
import { useStore } from './store';
import TitleBar from './components/TitleBar';
import VpsList from './components/VpsList';
import Dashboard from './components/Dashboard';
import ActivityFeed from './components/ActivityFeed';
import AddVpsDialog from './components/AddVpsDialog';
import './App.css';

export default function App() {
  const { vps, agents, ui, setVpsList, setVpsState, setVpsError, setAgents, selectVps, setDiscoveryInProgress, removeVps, openAddDialog, closeAddDialog, addActivityEvent } =
    useStore();

  // Load VPS list on mount
  useEffect(() => {
    loadVpsList();
  }, []);

  // Set up event listeners
  useEffect(() => {
    const handleVpsStateChanged = (data) => {
      setVpsState(data.vps_id, data.state);
      const vpsName = vps.list.find(v => v.id === data.vps_id)?.alias || 'Unknown';
      addActivityEvent({
        type: 'vps-state',
        message: `${vpsName} is now ${data.state}`,
        timestamp: new Date(),
      });
      if (data.error) {
        setVpsError(data.vps_id, data.error);
        addActivityEvent({
          type: 'error',
          message: `Error on ${vpsName}: ${data.error}`,
          timestamp: new Date(),
        });
      }
    };

    const handleAgentsDiscovered = (data) => {
      setAgents(data.vps_id, data.agents);
      const vpsName = vps.list.find(v => v.id === data.vps_id)?.alias || 'Unknown';
      addActivityEvent({
        type: 'agent-discovered',
        message: `Discovered ${data.agents.length} agents on ${vpsName}`,
        timestamp: new Date(),
      });
      setDiscoveryInProgress(data.vps_id, false);
    };

    const handleDiscoveryProgress = (data) => {
      setDiscoveryInProgress(data.vps_id, data.progress);
    };

    if (window.electronAPI) {
      window.electronAPI.onVpsStateChanged(handleVpsStateChanged);
      window.electronAPI.onAgentsDiscovered(handleAgentsDiscovered);
      window.electronAPI.onDiscoveryProgress(handleDiscoveryProgress);
    }
  }, [setVpsState, setVpsError, setAgents, setDiscoveryInProgress, vps.list, addActivityEvent]);

  const loadVpsList = useCallback(async () => {
    try {
      if (!window.electronAPI) {
        console.warn('electronAPI not available yet');
        return;
      }
      const result = await window.electronAPI.listVps();
      if (result.success) {
        setVpsList(result.vps_list);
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
          if (!window.electronAPI) {
            console.error('electronAPI not available');
            return;
          }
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
        if (!window.electronAPI) {
          alert('Electron API not available');
          return;
        }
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
      <TitleBar />
      <div className="container">
        <aside className="sidebar">
          <VpsList
            vpsList={vps.list}
            states={vps.states}
            selectedVpsId={ui.selected_vps}
            onSelect={handleVpsSelect}
            onDelete={handleDeleteVps}
            onAddClick={openAddDialog}
          />
        </aside>

        <main className="main-content">
          {selectedVps ? (
            <>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                <Dashboard
                  vps={selectedVps}
                  agents={selectedAgents}
                  isDiscovering={isDiscoveringSelected}
                  onRefresh={() => window.electronAPI?.refreshAgents(ui.selected_vps)}
                  onAgentDelete={() => {}}
                />
              </div>
              <ActivityFeed />
            </>
          ) : (
            <div className="empty-state">
              <p>Select a VPS from the list to view agents</p>
              <button className="btn btn-primary" onClick={openAddDialog}>
                Add VPS
              </button>
            </div>
          )}
        </main>
      </div>

      {ui.show_add_dialog && (
        <AddVpsDialog
          onAdd={handleAddVps}
          onCancel={closeAddDialog}
        />
      )}
    </div>
  );
}
