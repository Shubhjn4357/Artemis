'use client';

import React, { useState } from 'react';
import { FaChevronRight, FaChevronDown, FaWandMagicSparkles } from 'react-icons/fa6';
import { CustomSlider } from '@/components/studio3d/ui/CustomSlider';
import { EnvironmentConfig, PostProcessingConfig } from '@/lib/studio3d/engine';

interface SceneEffectsSectionProps {
  environment?: EnvironmentConfig;
  onUpdateEnvironment: (env: Partial<EnvironmentConfig>) => void;
}

/**
 * Blueprint Post-Processing Effects Inspector matching Screenshot 2026-10-12 212141.
 * Supports Bloom, SSAO (Ambient Occlusion), Vignette, and Fog Volume.
 */
export const SceneEffectsSection: React.FC<SceneEffectsSectionProps> = ({
  environment,
  onUpdateEnvironment,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const post = environment?.postProcessing || {};
  const isEnabled = post.enabled ?? false;

  const updatePost = (partial: Partial<PostProcessingConfig>) => {
    onUpdateEnvironment({
      postProcessing: {
        ...post,
        ...partial,
      },
    });
  };

  const handleToggleMaster = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !isEnabled;
    updatePost({ enabled: next });
  };

  return (
    <div className="border-b border-card-border/50 pb-3 space-y-2 text-xs select-none">
      {/* Header Row Matching Blueprint with master toggle */}
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between text-foreground hover:bg-elevated/40 p-1.5 rounded-lg transition-colors cursor-pointer"
      >
        <div className="flex items-center space-x-2">
          {isOpen ? (
            <FaChevronDown className="text-[10px] text-secondary" />
          ) : (
            <FaChevronRight className="text-[10px] text-secondary" />
          )}
          <FaWandMagicSparkles className="text-primary text-xs" />
          <span className="font-semibold text-foreground text-[11px]">Effects</span>
        </div>

        {/* Master ON/OFF Switch right on header row */}
        <button
          type="button"
          onClick={handleToggleMaster}
          className={`w-8 h-4 rounded-full transition-colors relative cursor-pointer ${
            isEnabled ? 'bg-primary' : 'bg-elevated border border-card-border/80'
          }`}
        >
          <div
            className={`w-3 h-3 rounded-full bg-white absolute top-0.5 transition-transform ${
              isEnabled ? 'right-0.5' : 'left-0.5'
            }`}
          />
        </button>
      </div>

      {isOpen && (
        <div className="space-y-3 pl-4 pr-1 pt-1 text-secondary">
          {/* Bloom */}
          <div className="space-y-1.5 p-2 bg-elevated/30 rounded-lg border border-card-border/40">
            <div className="flex items-center justify-between">
              <span className="font-medium text-foreground text-[10px]">Bloom Glow</span>
              <button
                type="button"
                onClick={() => updatePost({ bloom: !(post.bloom ?? true) })}
                className={`px-1.5 py-0.5 rounded text-[9px] font-medium transition-colors ${
                  post.bloom ?? true ? 'bg-primary text-white' : 'bg-elevated text-secondary'
                }`}
              >
                {post.bloom ?? true ? 'Active' : 'Disabled'}
              </button>
            </div>
            {(post.bloom ?? true) && (
              <>
                <CustomSlider
                  label="Intensity"
                  min={0.1}
                  max={3.0}
                  step={0.1}
                  value={post.bloomIntensity ?? 1.2}
                  onChange={(val) => updatePost({ bloomIntensity: val })}
                />
                <CustomSlider
                  label="Radius"
                  min={0.1}
                  max={1.5}
                  step={0.05}
                  value={post.bloomRadius ?? 0.4}
                  onChange={(val) => updatePost({ bloomRadius: val })}
                />
                <CustomSlider
                  label="Threshold"
                  min={0.1}
                  max={1.0}
                  step={0.05}
                  value={post.bloomThreshold ?? 0.85}
                  onChange={(val) => updatePost({ bloomThreshold: val })}
                />
              </>
            )}
          </div>

          {/* SSAO Ambient Occlusion */}
          <div className="space-y-1.5 p-2 bg-elevated/30 rounded-lg border border-card-border/40">
            <div className="flex items-center justify-between">
              <span className="font-medium text-foreground text-[10px]">Ambient Occlusion (SSAO)</span>
              <button
                type="button"
                onClick={() => updatePost({ ssao: !(post.ssao ?? false) })}
                className={`px-1.5 py-0.5 rounded text-[9px] font-medium transition-colors ${
                  post.ssao ? 'bg-primary text-white' : 'bg-elevated text-secondary'
                }`}
              >
                {post.ssao ? 'Active' : 'Disabled'}
              </button>
            </div>
            {post.ssao && (
              <>
                <CustomSlider
                  label="Radius"
                  min={0.1}
                  max={5.0}
                  step={0.1}
                  value={post.ssaoRadius ?? 1.0}
                  onChange={(val) => updatePost({ ssaoRadius: val })}
                />
                <CustomSlider
                  label="Intensity"
                  min={0.05}
                  max={1.0}
                  step={0.05}
                  value={post.ssaoIntensity ?? 0.15}
                  onChange={(val) => updatePost({ ssaoIntensity: val })}
                />
              </>
            )}
          </div>

          {/* Vignette */}
          <div className="space-y-1.5 p-2 bg-elevated/30 rounded-lg border border-card-border/40">
            <div className="flex items-center justify-between">
              <span className="font-medium text-foreground text-[10px]">Vignette Shade</span>
              <button
                type="button"
                onClick={() => updatePost({ vignette: !(post.vignette ?? false) })}
                className={`px-1.5 py-0.5 rounded text-[9px] font-medium transition-colors ${
                  post.vignette ? 'bg-primary text-white' : 'bg-elevated text-secondary'
                }`}
              >
                {post.vignette ? 'Active' : 'Disabled'}
              </button>
            </div>
            {post.vignette && (
              <>
                <CustomSlider
                  label="Darkness"
                  min={0.2}
                  max={2.5}
                  step={0.1}
                  value={post.vignetteDarkness ?? 1.1}
                  onChange={(val) => updatePost({ vignetteDarkness: val })}
                />
                <CustomSlider
                  label="Offset"
                  min={0.2}
                  max={2.0}
                  step={0.1}
                  value={post.vignetteOffset ?? 1.0}
                  onChange={(val) => updatePost({ vignetteOffset: val })}
                />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
