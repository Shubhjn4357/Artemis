'use client';

import { Tooltip } from '@/components/studio3d/ui/Tooltip';
import { CameraConfig, GeometryType, LightConfig, SceneObjectConfig } from '@/lib/studio3d/engine';
import { toast } from '@/lib/studio3d/hooks/useToast';
import React, { useState } from 'react';
import {
  FaCamera,
  FaCheck,
  FaChevronDown,
  FaCube,
  FaEye,
  FaEyeSlash,
  FaFont,
  FaHouse,
  FaLightbulb,
  FaLock,
  FaLockOpen,
  FaMagnifyingGlass,
  FaObjectGroup,
  FaPlus,
  FaShapes,
  FaStar,
  FaTrashCan,
} from 'react-icons/fa6';

interface SplineObjectsTreeProps {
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
}

/**
 * Wise Objects tree view with scenes dropdown, search, grouping, and hierarchy tree.
 */
export const SplineObjectsTree: React.FC<SplineObjectsTreeProps> = ({
  objects,
  lights = [],
  camera,
  selectedId,
  selectedIds = [],
  scenes = [{ id: 'scene-1', name: 'Scene 1' }],
  activeSceneId = 'scene-1',
  onAddScene,
  onSwitchScene,
  onSelect,
  onToggleVisibility,
  onToggleLock,
  onGroupSelected,
  onUngroupSelected,
  onDeleteObject,
  onRenameObject,
}) => {
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [showScenesDropdown, setShowScenesDropdown] = useState(false);

  const filteredObjects = objects.filter((o) =>
    o.name.toLowerCase().includes(search.toLowerCase())
  );

  const getIcon = (type: GeometryType) => {
    if (type === 'group') return <FaObjectGroup className="text-indigo-400 text-xs shrink-0" />;
    if (type === 'text-3d') return <FaFont className="text-primary text-xs shrink-0" />;
    if (type === 'vector-shape' || type === 'svg-extrusion') return <FaStar className="text-amber-400 text-xs shrink-0" />;
    if (type === 'sphere' || type === 'torus') return <FaShapes className="text-pink-400 text-xs shrink-0" />;
    return <FaCube className="text-primary text-xs shrink-0" />;
  };

  const handleFinishRename = (id: string) => {
    if (editName.trim()) {
      onRenameObject(id, editName.trim());
      toast.info(`Renamed to "${editName.trim()}"`);
    }
    setEditingId(null);
  };

  const selectedObj = objects.find((o) => o.id === selectedId);
  const isSelectedGroup = selectedObj?.type === 'group';

  return (
    <div className="flex flex-col h-full overflow-hidden text-xs select-none">
      {/* Scenes Header */}
      <div className="p-3 border-b border-card-border/50 space-y-2">
        <div className="flex items-center justify-between text-secondary">
          <div
            onClick={() => setShowScenesDropdown((p) => !p)}
            className="flex items-center space-x-1.5 font-semibold text-[11px] cursor-pointer hover:text-foreground"
          >
            <span>Scenes ({scenes.length})</span>
            <FaChevronDown className={`text-[9px] transition-transform ${showScenesDropdown ? 'rotate-180' : ''}`} />
          </div>
          <div className="flex items-center space-x-1">
            {isSelectedGroup && onUngroupSelected && (
              <Tooltip content="Ungroup (Ctrl+Shift+G)" side="left">
                <button
                  onClick={onUngroupSelected}
                  className="p-1 hover:text-foreground text-secondary cursor-pointer"
                >
                  <span className="text-[10px] font-mono font-bold">UNGROUP</span>
                </button>
              </Tooltip>
            )}
            {selectedIds.length > 1 && onGroupSelected && (
              <Tooltip content="Group Selection (Ctrl+G)" side="left">
                <button
                  onClick={onGroupSelected}
                  className="p-1 hover:text-foreground text-primary cursor-pointer flex items-center space-x-1"
                >
                  <FaObjectGroup className="text-[10px]" />
                  <span className="text-[10px] font-mono">GROUP</span>
                </button>
              </Tooltip>
            )}
            <Tooltip content="Add New Scene" side="left">
              <button
                onClick={() => onAddScene?.()}
                className="p-1 hover:text-foreground text-primary hover:bg-primary/10 rounded transition-colors cursor-pointer"
              >
                <FaPlus className="text-[10px]" />
              </button>
            </Tooltip>
          </div>
        </div>

        {/* Dynamic Scenes List */}
        {showScenesDropdown ? (
          <div className="space-y-1 max-h-36 overflow-y-auto">
            {scenes.map((sc) => {
              const isActive = sc.id === activeSceneId;
              return (
                <div
                  key={sc.id}
                  onClick={() => {
                    onSwitchScene?.(sc.id);
                    setShowScenesDropdown(false);
                  }}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border cursor-pointer transition-colors ${
                    isActive
                      ? 'bg-primary/10 border-primary/30 text-primary font-medium'
                      : 'bg-elevated/70 border-card-border/50 text-foreground hover:bg-surface'
                  }`}
                >
                  <div className="flex items-center space-x-2">
                    {isActive ? <FaCheck className="text-primary text-[10px]" /> : <div className="w-2.5" />}
                    <span className="text-xs">{sc.name}</span>
                  </div>
                  <FaHouse className="text-secondary/70 text-[10px]" />
                </div>
              );
            })}
          </div>
        ) : (
          <div
            onClick={() => setShowScenesDropdown(true)}
            className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-elevated/70 border border-card-border/50 text-foreground cursor-pointer hover:bg-surface transition-colors"
          >
            <div className="flex items-center space-x-2">
              <FaCheck className="text-primary text-[10px]" />
              <span className="font-medium text-xs">
                {scenes.find((s) => s.id === activeSceneId)?.name || 'Scene 1'}
              </span>
            </div>
            <FaHouse className="text-secondary/70 text-[10px]" />
          </div>
        )}
      </div>

      {/* Search Input */}
      <div className="p-2.5 border-b border-card-border/40">
        <div className="flex items-center space-x-2 bg-elevated/80 border border-card-border/50 rounded-lg px-2.5 py-1">
          <FaMagnifyingGlass className="text-secondary text-[10px]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search scene..."
            className="w-full bg-transparent border-none text-xs text-foreground focus:outline-none placeholder-secondary/50"
          />
        </div>
      </div>

      {/* Objects Tree Hierarchy */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
        {filteredObjects.map((obj) => {
          const isSelected = selectedId === obj.id || selectedIds.includes(obj.id);
          const isNested = Boolean(obj.parentId);
          return (
            <div
              key={obj.id}
              onClick={() => onSelect(obj.id)}
              className={`group flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer border ${isNested ? 'ml-3' : ''
                } ${isSelected
                  ? 'bg-elevated-hover text-foreground border-primary/50 shadow-sm'
                  : 'hover:bg-elevated/60 text-secondary hover:text-foreground border-transparent'
                }`}
            >
              <div className="flex items-center space-x-2 min-w-0 flex-1 mr-1">
                {getIcon(obj.type)}
                {editingId === obj.id ? (
                  <input
                    autoFocus
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onBlur={() => handleFinishRename(obj.id)}
                    onKeyDown={(e) => e.key === 'Enter' && handleFinishRename(obj.id)}
                    onClick={(e) => e.stopPropagation()}
                    className="bg-background border border-primary rounded px-1 text-xs text-foreground focus:outline-none w-full"
                  />
                ) : (
                  <span
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      setEditingId(obj.id);
                      setEditName(obj.name);
                    }}
                    className={`truncate text-xs ${obj.type === 'group' ? 'font-semibold text-foreground' : 'font-medium'}`}
                  >
                    {obj.name}
                  </span>
                )}
              </div>

              <div className="flex items-center space-x-1 shrink-0">
                {onToggleLock && (
                  <Tooltip content={obj.locked ? 'Unlock Object' : 'Lock Object'} side="left">
                    <button
                      onClick={(e) => { e.stopPropagation(); onToggleLock(obj.id); toast.info(obj.locked ? `Unlocked ${obj.name}` : `Locked ${obj.name}`); }}
                      className={`p-1 rounded ${obj.locked ? 'text-amber-400' : 'text-secondary/50 hover:text-foreground opacity-0 group-hover:opacity-100'}`}
                    >
                      {obj.locked ? <FaLock className="text-[10px]" /> : <FaLockOpen className="text-[10px]" />}
                    </button>
                  </Tooltip>
                )}
                <Tooltip content={obj.visible ? 'Hide Object' : 'Show Object'} side="left">
                  <button
                    onClick={(e) => { e.stopPropagation(); onToggleVisibility(obj.id); }}
                    className="p-1 rounded text-secondary hover:text-foreground hover:bg-elevated"
                  >
                    {obj.visible ? <FaEye className="text-[10px]" /> : <FaEyeSlash className="text-[10px] text-secondary/40" />}
                  </button>
                </Tooltip>
                <Tooltip content="Delete Object" side="left">
                  <button
                    onClick={(e) => { e.stopPropagation(); onDeleteObject(obj.id); toast.info(`Removed ${obj.name}`); }}
                    className="p-1 rounded opacity-0 group-hover:opacity-100 hover:text-rose-400 hover:bg-rose-500/20"
                  >
                    <FaTrashCan className="text-[10px]" />
                  </button>
                </Tooltip>
              </div>
            </div>
          );
        })}

        {/* Lights & Camera rows */}
        <div className="pt-2 border-t border-card-border/40 space-y-1">
          {lights.map((l) => (
            <div
              key={l.id}
              onClick={() => onSelect(l.id)}
              className={`flex items-center space-x-2 px-2.5 py-1 rounded-lg text-xs cursor-pointer ${selectedId === l.id ? 'bg-elevated-hover text-yellow-400' : 'text-secondary hover:text-foreground'
                }`}
            >
              <FaLightbulb className="text-yellow-400 text-xs shrink-0" />
              <span className="capitalize">{l.type} Light</span>
            </div>
          ))}

          {camera && (
            <div
              onClick={() => onSelect('camera')}
              className={`flex items-center space-x-2 px-2.5 py-1 rounded-lg text-xs cursor-pointer ${selectedId === 'camera' ? 'bg-elevated-hover text-sky-400' : 'text-secondary hover:text-foreground'
                }`}
            >
              <FaCamera className="text-sky-400 text-xs shrink-0" />
              <span>Camera</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
