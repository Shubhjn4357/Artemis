'use client';

import React, { useState } from 'react';
import { VectorNode, VectorShapes, VectorMeshBuilder } from '@/lib/studio3d/engine';
import {
  FaPenNib,
  FaArrowPointer,
  FaStar,
  FaHeart,
  FaGear,
  FaShapes,
  FaXmark,
  FaCube,
  FaCopy,
  FaFileImport,
  FaTrashCan,
} from 'react-icons/fa6';
import { VectorWorkspaceCanvas } from './VectorWorkspaceCanvas';
import { toast } from '@/lib/studio3d/hooks/useToast';

interface VectorWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExtrudeToScene: (nodes: VectorNode[], closed: boolean, name?: string) => void;
  initialNodes?: VectorNode[];
}

/**
 * 2D Illustrator-style vector workspace modal for Bézier curve drawing and 3D extrusion.
 */
export const VectorWorkspaceModal: React.FC<VectorWorkspaceModalProps> = ({
  isOpen,
  onClose,
  onExtrudeToScene,
  initialNodes,
}) => {
  const [nodes, setNodes] = useState<VectorNode[]>(
    initialNodes && initialNodes.length > 0
      ? initialNodes
      : VectorMeshBuilder.pointsToNodes(VectorShapes.star())
  );
  const [closed, setClosed] = useState(true);
  const [activeTool, setActiveTool] = useState<'pen' | 'select'>('pen');
  const [svgInput, setSvgInput] = useState('');

  if (!isOpen) return null;

  const handleApplyPreset = (type: 'star' | 'heart' | 'gear' | 'polygon' | 'lightning') => {
    let pts = VectorShapes.star();
    if (type === 'heart') pts = VectorShapes.heart();
    else if (type === 'gear') pts = VectorShapes.gear();
    else if (type === 'polygon') pts = VectorShapes.polygon(6, 1);
    else if (type === 'lightning') pts = VectorShapes.lightning();

    const newNodes = VectorMeshBuilder.pointsToNodes(pts);
    setNodes(newNodes);
    toast.info(`Loaded ${type} preset`);
  };

  const handleImportSvg = () => {
    if (!svgInput.trim()) return;
    const shapes = VectorMeshBuilder.svgToShapes(svgInput.trim());
    if (shapes.length > 0) {
      const pts = shapes[0].getPoints(24).map((p) => [p.x, p.y] as [number, number]);
      setNodes(VectorMeshBuilder.pointsToNodes(pts));
      toast.success('Imported SVG path into vector canvas');
      setSvgInput('');
    } else {
      toast.error('Failed to parse SVG path');
    }
  };

  const handleCopySvg = () => {
    const d = VectorMeshBuilder.nodesToSvgPath(nodes, closed);
    navigator.clipboard.writeText(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 4 4"><path d="${d}" /></svg>`);
    toast.success('Copied SVG markup to clipboard');
  };

  const handleExtrude = () => {
    if (nodes.length < 3) {
      toast.error('Need at least 3 points to extrude a 3D mesh');
      return;
    }
    onExtrudeToScene(nodes, closed, 'Custom Vector Extrusion');
    toast.success('Extruded 2D Vector into 3D Scene!');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      <div className="w-full max-w-4xl h-[85vh] bg-surface border border-card-border/80 rounded-2xl flex flex-col shadow-2xl overflow-hidden text-xs text-foreground select-none">
        {/* Header */}
        <div className="h-12 px-4 border-b border-card-border/60 flex items-center justify-between bg-elevated/50">
          <div className="flex items-center space-x-2">
            <FaPenNib className="text-primary text-sm" />
            <span className="font-semibold text-sm">2D Vector Workspace & Bézier Pen</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-secondary hover:text-foreground hover:bg-surface cursor-pointer"
          >
            <FaXmark className="text-sm" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="h-11 px-4 border-b border-card-border/40 flex items-center justify-between bg-surface">
          <div className="flex items-center space-x-2">
            <div className="flex bg-elevated rounded-lg p-0.5 space-x-0.5 border border-card-border/50">
              <button
                onClick={() => setActiveTool('pen')}
                className={`px-2.5 py-1 rounded flex items-center space-x-1.5 cursor-pointer ${
                  activeTool === 'pen' ? 'bg-primary text-white font-medium' : 'text-secondary hover:text-foreground'
                }`}
              >
                <FaPenNib className="text-[11px]" />
                <span>Pen Tool</span>
              </button>
              <button
                onClick={() => setActiveTool('select')}
                className={`px-2.5 py-1 rounded flex items-center space-x-1.5 cursor-pointer ${
                  activeTool === 'select' ? 'bg-primary text-white font-medium' : 'text-secondary hover:text-foreground'
                }`}
              >
                <FaArrowPointer className="text-[11px]" />
                <span>Select / Move</span>
              </button>
            </div>

            <div className="h-4 w-px bg-card-border/50 mx-1" />

            <div className="flex items-center space-x-1">
              <button onClick={() => handleApplyPreset('star')} className="p-1.5 bg-elevated rounded hover:bg-elevated-hover text-amber-400 cursor-pointer">
                <FaStar />
              </button>
              <button onClick={() => handleApplyPreset('heart')} className="p-1.5 bg-elevated rounded hover:bg-elevated-hover text-rose-400 cursor-pointer">
                <FaHeart />
              </button>
              <button onClick={() => handleApplyPreset('polygon')} className="p-1.5 bg-elevated rounded hover:bg-elevated-hover text-emerald-400 cursor-pointer">
                <FaShapes />
              </button>
              <button onClick={() => handleApplyPreset('gear')} className="p-1.5 bg-elevated rounded hover:bg-elevated-hover text-sky-400 cursor-pointer">
                <FaGear />
              </button>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <label className="flex items-center space-x-1.5 text-secondary cursor-pointer">
              <input type="checkbox" checked={closed} onChange={(e) => setClosed(e.target.checked)} className="accent-primary" />
              <span>Closed Path</span>
            </label>
            <button
              onClick={() => { setNodes([]); toast.info('Cleared canvas'); }}
              className="px-2 py-1 bg-elevated hover:bg-rose-500/20 text-secondary hover:text-rose-400 rounded flex items-center space-x-1 cursor-pointer"
            >
              <FaTrashCan className="text-[10px]" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        {/* Workspace Body */}
        <div className="flex-1 flex overflow-hidden p-3 gap-3">
          {/* 2D Canvas */}
          <div className="flex-1 h-full">
            <VectorWorkspaceCanvas
              nodes={nodes}
              closed={closed}
              onUpdateNodes={setNodes}
              activeTool={activeTool}
            />
          </div>

          {/* SVG Code & IO Sidebar */}
          <div className="w-64 flex flex-col gap-3 p-3 bg-elevated/40 border border-card-border/50 rounded-xl">
            <div className="font-semibold text-foreground text-xs">SVG Import & Export</div>
            <p className="text-[11px] text-secondary">
              Paste SVG path string or export the current Bézier curve for Illustrator.
            </p>
            <textarea
              value={svgInput}
              onChange={(e) => setSvgInput(e.target.value)}
              placeholder='e.g. M 0 0 C 1 1 2 2 3 0 Z'
              className="w-full h-24 p-2 bg-surface border border-card-border/60 rounded-lg text-foreground font-mono text-[10px] resize-none focus:outline-none focus:border-primary"
            />
            <div className="flex gap-2">
              <button
                onClick={handleImportSvg}
                className="flex-1 py-1.5 bg-elevated hover:bg-elevated-hover border border-card-border/60 rounded text-foreground font-medium flex items-center justify-center space-x-1 cursor-pointer"
              >
                <FaFileImport className="text-[11px]" />
                <span>Import SVG</span>
              </button>
              <button
                onClick={handleCopySvg}
                className="flex-1 py-1.5 bg-elevated hover:bg-elevated-hover border border-card-border/60 rounded text-foreground font-medium flex items-center justify-center space-x-1 cursor-pointer"
              >
                <FaCopy className="text-[11px]" />
                <span>Copy SVG</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="h-12 px-4 border-t border-card-border/60 flex items-center justify-between bg-elevated/30">
          <span className="text-secondary font-mono text-[11px]">{nodes.length} Nodes • {closed ? 'Closed Shape' : 'Open Path'}</span>
          <div className="flex items-center space-x-2">
            <button onClick={onClose} className="px-3 py-1.5 bg-elevated hover:bg-elevated-hover rounded-lg text-secondary cursor-pointer">
              Cancel
            </button>
            <button
              onClick={handleExtrude}
              className="px-4 py-1.5 bg-primary hover:bg-primary-hover text-white rounded-lg font-semibold flex items-center space-x-2 shadow-md cursor-pointer"
            >
              <FaCube className="text-xs" />
              <span>Extrude to 3D Scene</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
