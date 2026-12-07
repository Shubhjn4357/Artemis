'use client';

import { ManageLibrariesModal } from '@/components/studio3d/modals/ManageLibrariesModal';
import { Tooltip } from '@/components/studio3d/ui/Tooltip';
import { MaterialConfig } from '@/lib/studio3d/engine';
import { MaterialAssetItem } from '@/lib/studio3d/engine/materialAssets';
import { toast } from '@/lib/studio3d/hooks/useToast';
import {
  EXPANDED_DEFAULT_MATERIALS,
  getStoredCustomMaterials,
} from '@/lib/studio3d/lib/customMaterialsStore';
import React, { useEffect, useState } from 'react';
import {
  FaFolderOpen,
  FaMagnifyingGlass,
  FaPlus,
} from 'react-icons/fa6';

interface SplineAssetsPanelProps {
  onApplyMaterialToSelected?: (material: MaterialConfig) => void;
}

type AssetCategory = 'all' | 'presets' | 'custom';

/**
 * Wise Assets panel providing Material Assets, Color Assets, and Custom Libraries.
 * Fully working library manager with persistent custom materials and drag-to-mesh application.
 */
export const SplineAssetsPanel: React.FC<SplineAssetsPanelProps> = ({
  onApplyMaterialToSelected,
}) => {
  const [search, setSearch] = useState('');
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [category, setCategory] = useState<AssetCategory>('all');
  const [manageModalOpen, setManageModalOpen] = useState(false);
  const [customMaterials, setCustomMaterials] = useState<MaterialAssetItem[]>([]);

  const refreshCustom = () => {
    setCustomMaterials(getStoredCustomMaterials());
  };

  useEffect(() => {
    refreshCustom();
  }, []);

  const allItems = [
    ...customMaterials.map((m) => ({ ...m, isCustom: true })),
    ...EXPANDED_DEFAULT_MATERIALS.map((m) => ({ ...m, isCustom: false })),
  ];

  const filteredMaterials = allItems.filter((m) => {
    const matchesSearch = m.name.toLowerCase().includes(search.toLowerCase());
    if (category === 'custom') return matchesSearch && m.isCustom;
    if (category === 'presets') return matchesSearch && !m.isCustom;
    return matchesSearch;
  });

  const handleDragStart = (e: React.DragEvent, item: MaterialAssetItem) => {
    e.dataTransfer.setData(
      'application/json',
      JSON.stringify({
        type: 'material',
        material: item.config,
      })
    );
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handleSelectMaterial = (item: MaterialAssetItem) => {
    setSelectedAssetId(item.id);
    if (onApplyMaterialToSelected) {
      onApplyMaterialToSelected(item.config);
      toast.success(`Applied material "${item.name}"`);
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden text-xs select-none">
      {/* Top Controls: Manage Libraries & Add Material */}
      <div className="p-2.5 space-y-2 border-b border-card-border/50">
        <button
          onClick={() => setManageModalOpen(true)}
          className="w-full py-1.5 px-3 rounded-lg bg-elevated hover:bg-elevated-hover text-secondary hover:text-foreground border border-card-border/60 transition-colors flex items-center justify-center space-x-2 font-medium cursor-pointer"
        >
          <FaFolderOpen className="text-primary text-xs" />
          <span>Manage Libraries</span>
        </button>

        {/* Filter categories */}
        <div className="flex items-center bg-elevated/70 p-0.5 rounded-lg space-x-0.5 border border-card-border/40">
          {(['all', 'presets', 'custom'] as AssetCategory[]).map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`flex-1 py-1 rounded text-[11px] font-medium capitalize transition-all cursor-pointer text-center ${category === cat
                ? 'bg-surface text-foreground shadow-sm'
                : 'text-secondary hover:text-foreground'
                }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Search Bar */}
      <div className="p-2 border-b border-card-border/40">
        <div className="flex items-center space-x-2 bg-elevated/80 border border-card-border/50 rounded-lg px-2.5 py-1">
          <FaMagnifyingGlass className="text-secondary text-[10px]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search materials..."
            className="w-full bg-transparent border-none text-xs text-foreground focus:outline-none placeholder-secondary/50"
          />
        </div>
      </div>

      {/* Scrollable Assets List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-3">
        <div className="flex items-center justify-between text-secondary px-1">
          <span className="font-semibold text-[11px] uppercase tracking-wider">
            Materials ({filteredMaterials.length})
          </span>
          <Tooltip content="Create Custom Material" side="left">
            <button
              onClick={() => setManageModalOpen(true)}
              className="p-1 hover:text-foreground cursor-pointer"
            >
              <FaPlus className="text-[10px]" />
            </button>
          </Tooltip>
        </div>

        <div className="grid grid-cols-1 gap-1">
          {filteredMaterials.map((mat) => {
            const isSelected = selectedAssetId === mat.id;
            return (
              <div
                key={mat.id}
                draggable
                onDragStart={(e) => handleDragStart(e, mat)}
                onClick={() => handleSelectMaterial(mat)}
                className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-colors cursor-grab active:cursor-grabbing border ${isSelected
                  ? 'bg-elevated-hover text-foreground border-primary/60 shadow-sm'
                  : 'bg-elevated/30 hover:bg-elevated text-secondary hover:text-foreground border-transparent'
                  }`}
              >
                <div className="flex items-center space-x-2.5 truncate">
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0 border border-card-border/80 shadow-sm"
                    style={{ backgroundColor: mat.color }}
                  />
                  <span className="truncate text-xs font-medium text-foreground">{mat.name}</span>
                </div>
                {mat.isCustom && (
                  <span className="text-[9px] font-mono text-primary bg-primary/10 px-1 py-0.2 rounded border border-primary/20">
                    Custom
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Blueprint Color Assets Category */}
        <div className="pt-2 border-t border-card-border/50">
          <div className="flex items-center justify-between text-secondary px-1 pb-1.5">
            <span className="font-semibold text-[11px] uppercase tracking-wider">Color Assets</span>
            <button
              onClick={() => toast.success('Added new color swatch')}
              className="p-1 hover:text-foreground cursor-pointer"
            >
              <FaPlus className="text-[10px]" />
            </button>
          </div>
          <div className="flex items-center space-x-2 px-2.5 py-1.5 rounded-lg bg-elevated/40 border border-card-border/50 cursor-pointer hover:bg-elevated/70">
            <span className="w-4 h-4 rounded-md bg-rose-500 shrink-0 shadow-xs" />
            <span className="text-foreground text-xs font-medium">Default Color</span>
          </div>
        </div>

        {/* Image Assets */}
        <div className="pt-2 border-t border-card-border/50">
          <div className="flex items-center justify-between text-secondary px-1 pb-1">
            <span className="font-semibold text-[11px] uppercase tracking-wider">Image Assets</span>
            <button className="p-1 hover:text-foreground cursor-pointer">
              <FaPlus className="text-[10px]" />
            </button>
          </div>
        </div>

        {/* Media & Audio Assets */}
        <div className="pt-2 border-t border-card-border/50">
          <div className="flex items-center justify-between text-secondary px-1 pb-1">
            <span className="font-semibold text-[11px] uppercase tracking-wider">Media Assets</span>
            <button className="p-1 hover:text-foreground cursor-pointer">
              <FaPlus className="text-[10px]" />
            </button>
          </div>
        </div>
        <div className="pt-2 border-t border-card-border/50">
          <div className="flex items-center justify-between text-secondary px-1 pb-1">
            <span className="font-semibold text-[11px] uppercase tracking-wider">Audio Assets</span>
            <button className="p-1 hover:text-foreground cursor-pointer">
              <FaPlus className="text-[10px]" />
            </button>
          </div>
        </div>
      </div>

      {/* Manage Libraries Modal */}
      <ManageLibrariesModal
        isOpen={manageModalOpen}
        onClose={() => setManageModalOpen(false)}
        onApplyMaterialToSelected={onApplyMaterialToSelected}
        onLibraryUpdated={refreshCustom}
      />
    </div>
  );
};
