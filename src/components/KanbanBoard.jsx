import React, { useCallback } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import KanbanColumn from './KanbanColumn';
import './KanbanBoard.css';

const STATUSES = ['offline', 'idle', 'busy', 'done', 'error'];

export default function KanbanBoard({ agents, lastSync, onAgentDelete, onRefresh }) {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      distance: 8,
    }),
    useSensor(KeyboardSensor)
  );

  const agentsByStatus = useCallback(() => {
    const grouped = {
      offline: [],
      idle: [],
      busy: [],
      done: [],
      error: [],
    };

    agents.forEach((agent) => {
      const status = agent.status || 'offline';
      if (grouped[status]) {
        grouped[status].push(agent);
      } else {
        grouped.offline.push(agent);
      }
    });

    return grouped;
  }, [agents]);

  const handleDragEnd = (event: DragEndEvent) => {
    // In a real app, you would handle state transitions here
    // For now, we'll just log the drag action
    console.log('Drag ended:', event);
  };

  const grouped = agentsByStatus();

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <div className="kanban-board-container">
        <div className="kanban-header">
          <h2>Agent Dashboard</h2>
          <button className="refresh-btn" onClick={onRefresh}>
            🔄 Refresh
          </button>
        </div>

        <div className="kanban-board">
          {STATUSES.map((status) => (
            <KanbanColumn
              key={status}
              status={status}
              agents={grouped[status]}
              onAgentDelete={onAgentDelete}
            />
          ))}
        </div>
      </div>
    </DndContext>
  );
}
