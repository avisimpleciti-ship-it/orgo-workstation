import React from 'react';
import { useDroppable } from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import AgentCardKanban from './AgentCardKanban';
import './KanbanColumn.css';

const statusConfig = {
  offline: { label: 'Offline', color: '#6e7681' },
  idle: { label: 'Idle', color: '#79c0ff' },
  busy: { label: 'Busy', color: '#d4a574' },
  done: { label: 'Done', color: '#56d364' },
  error: { label: 'Error', color: '#f85149' },
};

export default function KanbanColumn({ status, agents, onAgentDelete }) {
  const { setNodeRef } = useDroppable({
    id: status,
  });

  const config = statusConfig[status];

  return (
    <div className="kanban-column">
      <div className="column-header">
        <div className="column-title">
          <div
            className="column-color"
            style={{ backgroundColor: config.color }}
          />
          <h2>{config.label}</h2>
        </div>
        <span className="column-count">{agents.length}</span>
      </div>

      <div
        ref={setNodeRef}
        className="column-content"
      >
        <SortableContext
          items={agents.map((a) => a.id)}
          strategy={verticalListSortingStrategy}
        >
          {agents.length === 0 ? (
            <div className="column-empty">No agents</div>
          ) : (
            agents.map((agent) => (
              <AgentCardKanban
                key={agent.id}
                agent={agent}
                onDelete={onAgentDelete}
              />
            ))
          )}
        </SortableContext>
      </div>
    </div>
  );
}
