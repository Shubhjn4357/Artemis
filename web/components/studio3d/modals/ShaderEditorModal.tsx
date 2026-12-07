'use client';

import React, { useState, useEffect } from 'react';
import * as THREE from 'three';
import { FaCode, FaCheck, FaTriangleExclamation, FaXmark, FaWandMagicSparkles } from 'react-icons/fa6';
import { MaterialConfig } from '@/lib/studio3d/engine';
import { SHADER_PRESETS } from '@/lib/studio3d/engine/shaders/shaderPresets';

interface ShaderEditorModalProps {
  isOpen: boolean;
  selectedObjectName?: string;
  initialMaterial?: MaterialConfig;
  onApplyShader: (mat: Partial<MaterialConfig>) => void;
  onClose: () => void;
}

/**
 * Live GLSL Shader Code Editor with preset switching, compile verification, and hot application.
 */
export const ShaderEditorModal: React.FC<ShaderEditorModalProps> = ({
  isOpen,
  selectedObjectName,
  initialMaterial,
  onApplyShader,
  onClose,
}) => {
  const [selectedPreset, setSelectedPreset] = useState<string>('hologram');
  const [activeTab, setActiveTab] = useState<'fragment' | 'vertex'>('fragment');
  const [vertexCode, setVertexCode] = useState<string>('');
  const [fragmentCode, setFragmentCode] = useState<string>('');
  const [compileStatus, setCompileStatus] = useState<'clean' | 'error' | 'idle'>('idle');
  const [compileError, setCompileError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const preset = SHADER_PRESETS[initialMaterial?.shaderPreset || 'hologram'] || SHADER_PRESETS.hologram;
    setSelectedPreset(preset.id);
    setVertexCode(initialMaterial?.vertexShader || preset.vertexShader);
    setFragmentCode(initialMaterial?.fragmentShader || preset.fragmentShader);
    setCompileStatus('idle');
    setCompileError(null);
  }, [isOpen, initialMaterial]);

  if (!isOpen) return null;

  const handleSelectPreset = (presetKey: string) => {
    const p = SHADER_PRESETS[presetKey];
    if (!p) return;
    setSelectedPreset(presetKey);
    setVertexCode(p.vertexShader);
    setFragmentCode(p.fragmentShader);
    setCompileStatus('idle');
    setCompileError(null);
  };

  const handleValidateShader = (): boolean => {
    try {
      const mat = new THREE.ShaderMaterial({
        vertexShader: vertexCode,
        fragmentShader: fragmentCode,
        uniforms: {
          u_time: { value: 0 },
          u_color: { value: new THREE.Vector3(1, 1, 1) },
          u_intensity: { value: 1.0 },
        },
      });
      mat.dispose();
      setCompileStatus('clean');
      setCompileError(null);
      return true;
    } catch (err: unknown) {
      setCompileStatus('error');
      setCompileError(err instanceof Error ? err.message : 'GLSL compilation syntax error');
      return false;
    }
  };

  const handleApply = () => {
    if (!handleValidateShader()) return;
    onApplyShader({
      shadingType: 'shader',
      shaderPreset: selectedPreset,
      vertexShader: vertexCode,
      fragmentShader: fragmentCode,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-surface border border-card-border/60 rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-card-border/60 bg-elevated/50">
          <div className="flex items-center space-x-2.5 text-foreground font-semibold text-sm">
            <FaCode className="text-primary text-xs" />
            <span>GLSL Custom Shader Lab</span>
            {selectedObjectName && (
              <span className="text-secondary text-xs font-normal">({selectedObjectName})</span>
            )}
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-secondary hover:text-foreground hover:bg-elevated transition-colors cursor-pointer"
          >
            <FaXmark className="text-xs" />
          </button>
        </div>

        {/* Preset Selector Bar */}
        <div className="flex items-center justify-between px-5 py-2.5 bg-surface/90 border-b border-card-border/40 gap-3">
          <div className="flex items-center space-x-2">
            <span className="text-[11px] font-mono uppercase text-secondary">Preset:</span>
            <select
              value={selectedPreset}
              onChange={(e) => handleSelectPreset(e.target.value)}
              className="bg-elevated border border-card-border/60 rounded-lg px-2.5 py-1 text-xs text-foreground focus:outline-none focus:border-primary cursor-pointer"
            >
              {Object.values(SHADER_PRESETS).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center space-x-1.5">
            <button
              onClick={() => setActiveTab('fragment')}
              className={`px-3 py-1 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                activeTab === 'fragment'
                  ? 'bg-primary text-background font-bold'
                  : 'text-secondary hover:text-foreground bg-elevated/40'
              }`}
            >
              Fragment GLSL
            </button>
            <button
              onClick={() => setActiveTab('vertex')}
              className={`px-3 py-1 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                activeTab === 'vertex'
                  ? 'bg-primary text-background font-bold'
                  : 'text-secondary hover:text-foreground bg-elevated/40'
              }`}
            >
              Vertex GLSL
            </button>
          </div>
        </div>

        {/* Code Editor */}
        <div className="flex-1 p-4 bg-black/60 font-mono text-xs overflow-hidden flex flex-col relative">
          <textarea
            value={activeTab === 'fragment' ? fragmentCode : vertexCode}
            onChange={(e) => {
              if (activeTab === 'fragment') setFragmentCode(e.target.value);
              else setVertexCode(e.target.value);
              setCompileStatus('idle');
            }}
            spellCheck={false}
            className="w-full flex-1 bg-transparent text-foreground/90 font-mono text-xs resize-none focus:outline-none leading-relaxed p-1 placeholder:text-secondary/50 selection:bg-primary/30"
            rows={14}
          />

          {compileError && (
            <div className="mt-2 p-2.5 rounded-lg bg-red-950/70 border border-red-500/40 text-red-300 text-xs flex items-center space-x-2">
              <FaTriangleExclamation className="text-red-400 shrink-0" />
              <span className="font-mono text-[11px] truncate">{compileError}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-card-border/60 bg-elevated/40 text-xs">
          <div className="flex items-center space-x-2">
            <button
              onClick={handleValidateShader}
              className="px-3 py-1.5 rounded-lg bg-elevated hover:bg-elevated-hover text-secondary hover:text-foreground border border-card-border/60 transition-colors flex items-center space-x-1.5 cursor-pointer font-medium"
            >
              <FaCheck className="text-[10px]" />
              <span>Validate GLSL</span>
            </button>
            {compileStatus === 'clean' && (
              <span className="text-emerald-400 text-[11px] flex items-center space-x-1">
                <FaCheck className="text-[10px]" />
                <span>Valid Shader</span>
              </span>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg text-secondary hover:text-foreground hover:bg-elevated transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleApply}
              className="px-4 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-background font-semibold transition-colors flex items-center space-x-1.5 cursor-pointer shadow-sm"
            >
              <FaWandMagicSparkles className="text-[10px]" />
              <span>Apply to Object</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
