import React from 'react';
import DashboardStats from './DashboardStats';
import KanbanBoard from './KanbanBoard';
import './Dashboard.css';

export default function Dashboard({
  vps,
  agents,
  isDiscovering,
  onRefresh,
  onAgentDelete,
}) {
  const lastSync = React.useMemo(() => {
    // Get the most recent sync time from cache_age
    if (!agents.cache_age) return null;
    const timestamps = Object.values(agents.cache_age);
    return timestamps.length > 0 ? Math.max(...timestamps) : null;
  }, [agents]);

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <div>
          <h1>{vps.alias}</h1>
          <p className="connection-info">{vps.username}@{vps.host}</p>
        </div>
      </div>

      <DashboardStats agents={agents} lastSync={lastSync} />

      <KanbanBoard
        agents={agents}
        lastSync={lastSync}
        onRefresh={onRefresh}
        onAgentDelete={onAgentDelete}
      />
    </div>
  );
}
