'use client';

import React, { useState, useEffect } from 'react';
import { FaPlus, FaTrashCan, FaCheck, FaPalette } from 'react-icons/fa6';
import { MaterialConfig, MaterialPreset } from '@/lib/studio3d/engine';
import {
  getStoredCustomMaterials,
  saveCustomMaterial,
  deleteCustomMaterial,
} from '@/lib/studio3d/lib/customMaterialsStore';
import { MaterialAssetItem } from '@/lib/studio3d/engine/materialAssets';
import { toast } from '@/lib/studio3d/hooks/useToast';
import { Dialog, Button, CustomSlider } from '@/components/studio3d/ui';

interface ManageLibrariesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyMaterialToSelected?: (material: MaterialConfig) => void;
  onLibraryUpdated?: () => void;
}

/**
 * Material Libraries Management modal using reusable Dialog and Button UI components.
 */
export const ManageLibrariesModal: React.FC<ManageLibrariesModalProps> = ({
  isOpen,
  onClose,
  onApplyMaterialToSelected,
  onLibraryUpdated,
}) => {
  const [customMaterials, setCustomMaterials] = useState<MaterialAssetItem[]>([]);
  const [name, setName] = useState<string>('');
  const [preset, setPreset] = useState<MaterialPreset>('standard');
  const [color, setColor] = useState<string>('#6366f1');
  const [roughness, setRoughness] = useState<number>(0.3);
  const [metalness, setMetalness] = useState<number>(0.2);

  useEffect(() => {
    if (isOpen) {
      setCustomMaterials(getStoredCustomMaterials());
    }
  }, [isOpen]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const newMat: MaterialConfig = {
      preset,
      color,
      roughness,
      metalness,
      transparent: preset === 'glass' || preset === 'hologram',
      opacity: preset === 'glass' ? 0.6 : preset === 'hologram' ? 0.75 : 1,
      wireframe: false,
    };

    saveCustomMaterial(name.trim(), newMat);
    setName('');
    setCustomMaterials(getStoredCustomMaterials());
    toast.success(`Saved material preset: ${name}`);
    if (onLibraryUpdated) onLibraryUpdated();
  };

  const handleDelete = (id: string, matName: string) => {
    deleteCustomMaterial(id);
    setCustomMaterials(getStoredCustomMaterials());
    toast.info(`Deleted custom material: ${matName}`);
    if (onLibraryUpdated) onLibraryUpdated();
  };

  const handleApply = (config: MaterialConfig, matName: string) => {
    if (onApplyMaterialToSelected) {
      onApplyMaterialToSelected(config);
      toast.success(`Applied "${matName}" to selected object`);
    }
  };

  const footerActions = (
    <Button variant="secondary" size="sm" onClick={onClose}>
      Done
    </Button>
  );

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Asset & Material Libraries Manager"
      icon={<FaPalette />}
      maxWidth="lg"
      footerActions={footerActions}
    >
      <div className="space-y-4">
        {/* Create Material Section */}
        <form onSubmit={handleCreate} className="p-3 bg-elevated/50 border border-card-border/60 rounded-xl space-y-3">
          <h4 className="text-[11px] font-bold uppercase text-secondary tracking-wider">
            Create New Custom Material
          </h4>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-[10px] text-secondary">Material Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Cyber Glaze"
                className="w-full mt-1 px-2.5 py-1.5 bg-surface border border-card-border/60 rounded-lg text-foreground focus:outline-none focus:border-primary text-xs"
              />
            </div>
            <div>
              <label className="text-[10px] text-secondary">Preset Type</label>
              <select
                value={preset}
                onChange={(e) => setPreset(e.target.value as MaterialPreset)}
                className="w-full mt-1 px-2.5 py-1.5 bg-surface border border-card-border/60 rounded-lg text-foreground focus:outline-none focus:border-primary text-xs capitalize"
              >
                {(['standard', 'clay', 'glass', 'chrome', 'neon', 'hologram'] as MaterialPreset[]).map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-2">
              <label className="text-[10px] text-secondary">Color</label>
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-7 h-7 rounded border border-card-border cursor-pointer bg-transparent"
              />
            </div>
            <div className="flex-1">
              <CustomSlider
                label="Roughness"
                min={0}
                max={1}
                step={0.05}
                value={roughness}
                onChange={setRoughness}
              />
            </div>
            <div className="flex-1">
              <CustomSlider
                label="Metalness"
                min={0}
                max={1}
                step={0.05}
                value={metalness}
                onChange={setMetalness}
              />
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={!name.trim()}
            leftIcon={<FaPlus className="text-[10px]" />}
            className="w-full"
          >
            Save Material Preset
          </Button>
        </form>

        {/* Existing Materials List */}
        <div>
          <h4 className="text-[11px] font-bold uppercase text-secondary tracking-wider mb-2">
            My Custom Materials ({customMaterials.length})
          </h4>
          {customMaterials.length === 0 ? (
            <div className="text-center py-6 text-secondary/60 bg-elevated/30 rounded-xl border border-dashed border-card-border/50 text-[11px]">
              No custom materials saved yet. Create one above!
            </div>
          ) : (
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {customMaterials.map((mat) => (
                <div
                  key={mat.id}
                  className="p-2 bg-elevated/40 border border-card-border/50 rounded-lg flex items-center justify-between"
                >
                  <div className="flex items-center space-x-2.5">
                    <div
                      className="w-5 h-5 rounded-md border border-card-border/60 shadow-xs"
                      style={{ backgroundColor: mat.color || '#888' }}
                    />
                    <div>
                      <span className="font-medium text-foreground block">{mat.name}</span>
                      <span className="text-[10px] text-secondary capitalize">{mat.config.preset || 'custom'}</span>
                    </div>
                  </div>
                  <div className="flex items-center space-x-1.5">
                    <Button
                      variant="primary"
                      size="xs"
                      onClick={() => handleApply(mat.config, mat.name)}
                      leftIcon={<FaCheck className="text-[9px]" />}
                    >
                      Apply
                    </Button>
                    <Button
                      variant="danger"
                      size="xs"
                      onClick={() => handleDelete(mat.id, mat.name)}
                      leftIcon={<FaTrashCan className="text-[9px]" />}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
};
