'use client';

import { CameraConfig, LightConfig, MaterialConfig, SceneObjectConfig } from '@/lib/studio3d/engine';
import { LeftSidebarTab } from '@/lib/studio3d/types/editorTypes';
import React, { useState } from 'react';
import { FaRobot, FaWandMagicSparkles } from 'react-icons/fa6';
import { SplineAssetsPanel } from './SplineAssetsPanel';
import { SplineObjectsTree } from './SplineObjectsTree';
import { Tabs, Badge, Button } from '@/components/studio3d/ui';

interface SplineLeftSidebarProps {
  objects: SceneObjectConfig[];
  lights?: LightConfig[];
  camera?: CameraConfig;
  selectedId: string | null;
  selectedIds?: string[];
  scenes?: Array<{ id: string; name: string }>;
  activeSceneId?: string;
  onAddScene?: () => void;
  onSwitchScene?: (id: string) => void;
  onSelect: (id: string | null) => void;
  onToggleVisibility: (id: string) => void;
  onToggleLock?: (id: string) => void;
  onGroupSelected?: () => void;
  onUngroupSelected?: () => void;
  onDeleteObject: (id: string) => void;
  onRenameObject: (id: string, name: string) => void;
  onApplyMaterialToSelected?: (material: MaterialConfig) => void;
  onGeneratePrompt?: (prompt: string) => void;
}

/**
 * Wise Left Sidebar housing Agent, Objects, and Assets with segmented tabs.
 */
export const SplineLeftSidebar: React.FC<SplineLeftSidebarProps> = ({
  objects,
  lights,
  camera,
  selectedId,
  selectedIds,
  scenes,
  activeSceneId,
  onAddScene,
  onSwitchScene,
  onSelect,
  onToggleVisibility,
  onToggleLock,
  onGroupSelected,
  onUngroupSelected,
  onDeleteObject,
  onRenameObject,
  onApplyMaterialToSelected,
  onGeneratePrompt,
}) => {
  const [activeTab, setActiveTab] = useState<LeftSidebarTab>('objects');
  const [agentPrompt, setAgentPrompt] = useState('');

  const handleAgentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!agentPrompt.trim()) return;
    if (onGeneratePrompt) onGeneratePrompt(agentPrompt.trim());
    setAgentPrompt('');
  };

  return (
    <aside className="w-64 h-full bg-surface border-r border-card-border/60 flex flex-col shrink-0 overflow-hidden select-none z-20">
      {/* Top Segmented Tabs: Agent | Objects | Assets + v1 Badge */}
      <div className="h-10 px-2.5 border-b border-card-border/60 flex items-center justify-between">
        <Tabs<LeftSidebarTab>
          tabs={[
            { id: 'agent', label: 'Agent' },
            { id: 'objects', label: 'Objects' },
            { id: 'assets', label: 'Assets' },
          ]}
          activeTab={activeTab}
          onChange={setActiveTab}
          variant="compact"
        />

        <Badge variant="muted" size="xs">
          v1
        </Badge>
      </div>

      {/* Main Tab Content */}
      <div className="flex-1 overflow-hidden relative">
        {activeTab === 'objects' && (
          <SplineObjectsTree
            objects={objects}
            lights={lights}
            camera={camera}
            selectedId={selectedId}
            selectedIds={selectedIds}
            scenes={scenes}
            activeSceneId={activeSceneId}
            onAddScene={onAddScene}
            onSwitchScene={onSwitchScene}
            onSelect={onSelect}
            onToggleVisibility={onToggleVisibility}
            onToggleLock={onToggleLock}
            onGroupSelected={onGroupSelected}
            onUngroupSelected={onUngroupSelected}
            onDeleteObject={onDeleteObject}
            onRenameObject={onRenameObject}
          />
        )}

        {activeTab === 'assets' && (
          <SplineAssetsPanel onApplyMaterialToSelected={onApplyMaterialToSelected} />
        )}

        {activeTab === 'agent' && (
          <div className="flex flex-col h-full p-3 space-y-3 text-xs">
            <div className="flex items-center space-x-2 text-foreground font-semibold">
              <FaRobot className="text-primary text-sm" />
              <span>AI 3D Scene Assistant</span>
            </div>

            <p className="text-[11px] text-secondary leading-relaxed">
              Describe 3D objects, lighting moods, or procedural compositions to generate directly in the scene.
            </p>

            <form onSubmit={handleAgentSubmit} className="space-y-2">
              <textarea
                value={agentPrompt}
                onChange={(e) => setAgentPrompt(e.target.value)}
                placeholder="e.g., Add a glossy donut on a pedestal with warm rim lighting..."
                className="w-full h-24 p-2 bg-elevated/80 border border-card-border/60 rounded-xl text-xs text-foreground placeholder-secondary/50 focus:outline-none focus:ring-1 focus:ring-primary/50 resize-none"
              />
              <Button
                type="submit"
                variant="primary"
                size="sm"
                className="w-full"
                leftIcon={<FaWandMagicSparkles className="text-xs" />}
              >
                Generate with Agent
              </Button>
            </form>

            <div className="pt-2 border-t border-card-border/40 space-y-1.5">
              <span className="text-[10px] text-secondary/70 uppercase tracking-wider font-semibold">
                Quick Prompts
              </span>
              {[
                'Add futuristic neon torus',
                'Create low-poly crystal cluster',
                'Set cinematic sunset lighting',
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => {
                    setAgentPrompt(suggestion);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg bg-elevated/40 hover:bg-elevated text-secondary hover:text-foreground text-[11px] border border-card-border/30 transition-colors cursor-pointer truncate"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
