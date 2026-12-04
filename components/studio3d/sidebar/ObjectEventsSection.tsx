'use client';

import React, { useState } from 'react';
import { FaPlus, FaTrashCan, FaBolt } from 'react-icons/fa6';
import {
  ObjectEventConfig,
  EventTriggerType,
  EventActionType,
  ObjectStateConfig,
} from '@/lib/studio3d/engine';
import { toast } from '@/lib/studio3d/hooks/useToast';

interface ObjectEventsSectionProps {
  events?: ObjectEventConfig[];
  states?: ObjectStateConfig[];
  onUpdateEvents: (events: ObjectEventConfig[]) => void;
}

const TRIGGER_LABELS: Record<EventTriggerType, string> = {
  mouseDown: 'Mouse Down',
  mouseUp: 'Mouse Up',
  mouseHover: 'Mouse Hover',
  start: 'Start',
  lookAt: 'Look At',
  keyDown: 'Key Down',
};

const ACTION_LABELS: Record<EventActionType, string> = {
  transitionState: 'Transition to State',
  playAnimation: 'Play Animation',
  openUrl: 'Open URL',
  triggerSound: 'Trigger Sound',
  reset: 'Reset',
};

/**
 * Blueprint Interactive Events Inspector matching Screenshot 2026-10-12 211832.
 * Configures trigger conditions (Hover, Click, Start) and target actions.
 */
export const ObjectEventsSection: React.FC<ObjectEventsSectionProps> = ({
  events = [],
  states = [],
  onUpdateEvents,
}) => {
  const [isOpen, setIsOpen] = useState(true);

  const handleAddEvent = (e: React.MouseEvent) => {
    e.stopPropagation();
    const newEvent: ObjectEventConfig = {
      id: `evt_${Date.now()}`,
      trigger: 'mouseDown',
      action: 'transitionState',
      targetStateId: states[0]?.id || 'base',
    };
    onUpdateEvents([...events, newEvent]);
    toast.success('Event added');
  };

  const handleUpdate = (id: string, partial: Partial<ObjectEventConfig>) => {
    onUpdateEvents(
      events.map((ev) => (ev.id === id ? { ...ev, ...partial } : ev))
    );
  };

  const handleDelete = (id: string) => {
    onUpdateEvents(events.filter((ev) => ev.id !== id));
  };

  return (
    <div className="border-b border-card-border/50 pb-3 space-y-2 text-xs select-none">
      {/* Header matching Blueprint */}
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between text-foreground hover:bg-elevated/40 p-1 rounded-lg transition-colors cursor-pointer"
      >
        <span className="font-semibold text-foreground text-[11px] uppercase tracking-wider">
          Events
        </span>
        <button
          onClick={handleAddEvent}
          title="Add Event"
          className="p-1 rounded text-secondary hover:text-foreground hover:bg-elevated transition-colors cursor-pointer"
        >
          <FaPlus className="text-[10px]" />
        </button>
      </div>

      {isOpen && (
        <div className="space-y-2">
          {events.length === 0 ? (
            <div className="text-[10px] text-secondary/60 italic px-1">
              No interactive events configured.
            </div>
          ) : (
            events.map((ev) => (
              <div
                key={ev.id}
                className="p-2 bg-elevated/40 border border-card-border/50 rounded-lg space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-1.5 text-primary text-[11px] font-semibold">
                    <FaBolt className="text-[10px]" />
                    <span>Event</span>
                  </div>
                  <button
                    onClick={() => handleDelete(ev.id)}
                    className="p-1 text-secondary/60 hover:text-rose-400 transition-colors cursor-pointer"
                  >
                    <FaTrashCan className="text-[9px]" />
                  </button>
                </div>

                {/* Trigger Selector */}
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-secondary">Trigger</span>
                  <select
                    value={ev.trigger}
                    onChange={(e) =>
                      handleUpdate(ev.id, {
                        trigger: e.target.value as EventTriggerType,
                      })
                    }
                    className="w-32 bg-elevated border border-card-border/60 rounded px-2 py-0.5 text-[10px] text-foreground focus:outline-none cursor-pointer"
                  >
                    {Object.entries(TRIGGER_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Action Selector */}
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-secondary">Action</span>
                  <select
                    value={ev.action}
                    onChange={(e) =>
                      handleUpdate(ev.id, {
                        action: e.target.value as EventActionType,
                      })
                    }
                    className="w-32 bg-elevated border border-card-border/60 rounded px-2 py-0.5 text-[10px] text-foreground focus:outline-none cursor-pointer"
                  >
                    {Object.entries(ACTION_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Target State Dropdown if action is transitionState */}
                {ev.action === 'transitionState' && (
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-secondary">Target</span>
                    <select
                      value={ev.targetStateId || 'base'}
                      onChange={(e) =>
                        handleUpdate(ev.id, { targetStateId: e.target.value })
                      }
                      className="w-32 bg-elevated border border-card-border/60 rounded px-2 py-0.5 text-[10px] text-foreground focus:outline-none cursor-pointer"
                    >
                      <option value="base">Base State</option>
                      {states.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
