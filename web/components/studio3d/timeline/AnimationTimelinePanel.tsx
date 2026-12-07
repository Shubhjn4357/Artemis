'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  FaPlay,
  FaPause,
  FaRepeat,
  FaPlus,
  FaBezierCurve,
  FaFilm,
  FaChevronDown,
  FaCube,
} from 'react-icons/fa6';
import { SceneObjectConfig } from '@/lib/studio3d/engine';
import { DraggableNumberInput } from '@/components/studio3d/ui/DraggableNumberInput';
import { AddTrackPopover, AnimatableProperty } from './AddTrackPopover';
import { toast } from '@/lib/studio3d/hooks/useToast';

interface AnimationTimelinePanelProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  selectedObject: SceneObjectConfig | null;
  onScrubTime: (seconds: number) => void;
  onSelectTransition?: (trackName: string, start: number, duration: number) => void;
}

const TOTAL_DURATION = 6.0;

/**
 * Blueprint Animation Timeline matching Screenshot 2026-10-12 212300.
 * Supports active transition capsules, sub-tracks, scrubber badge, and Bezier editing.
 */
export const AnimationTimelinePanel: React.FC<AnimationTimelinePanelProps> = ({
  isOpen,
  onToggleOpen,
  isPlaying,
  onTogglePlay,
  selectedObject,
  onScrubTime,
  onSelectTransition,
}) => {
  const [currentTime, setCurrentTime] = useState<number>(1.58);
  const [duration, setDuration] = useState<number>(5.0);
  const [isLooping, setIsLooping] = useState<boolean>(true);
  const [addTrackOpen, setAddTrackOpen] = useState<boolean>(false);
  const [tracks, setTracks] = useState<string[]>(['Rotation', 'Size']);

  const animFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(performance.now());
  const rulerRef = useRef<HTMLDivElement>(null);

  const currentTimeRef = useRef<number>(currentTime);
  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);

  // Playback timer ticker
  useEffect(() => {
    if (!isPlaying) {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      return;
    }
    lastTimeRef.current = performance.now();
    const tick = () => {
      const now = performance.now();
      const delta = (now - lastTimeRef.current) / 1000;
      lastTimeRef.current = now;
      let next = currentTimeRef.current + delta;
      if (next >= duration) next = isLooping ? next % duration : duration;
      currentTimeRef.current = next;
      setCurrentTime(next);
      onScrubTime(next);
      animFrameRef.current = requestAnimationFrame(tick);
    };
    animFrameRef.current = requestAnimationFrame(tick);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [isPlaying, isLooping, duration, onScrubTime]);

  const handleRulerSeek = (clientX: number) => {
    if (!rulerRef.current) return;
    const rect = rulerRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const seekTime = Number((ratio * TOTAL_DURATION).toFixed(2));
    setCurrentTime(seekTime);
    onScrubTime(seekTime);
  };

  const handleAddProperty = (prop: AnimatableProperty) => {
    if (!tracks.includes(prop)) {
      setTracks((prev) => [...prev, prop]);
    }
    toast.success(`Added property track: ${prop}`);
  };

  if (!isOpen) return null;

  const playheadPercent = (currentTime / TOTAL_DURATION) * 100;
  const objectName = selectedObject?.name || 'Cube';

  return (
    <div className="w-full bg-surface border-t border-card-border/80 shadow-inner flex flex-col font-sans select-none h-60 shrink-0 relative animate-in slide-in-from-bottom duration-150">
      {/* Frame Dock Header */}
      <div className="h-6 px-3 bg-surface-2/60 border-b border-card-border/60 flex items-center justify-between text-xs text-secondary shrink-0">
        <div className="flex items-center space-x-2">
          <FaFilm className="text-primary text-[10px]" />
          <span className="font-semibold text-foreground text-[11px]">Timeline</span>
          <span className="text-[10px] text-secondary font-mono">{currentTime.toFixed(2)}s / {duration.toFixed(1)}s</span>
        </div>
        <button
          onClick={onToggleOpen}
          className="p-1 rounded hover:bg-surface-3 text-secondary hover:text-foreground cursor-pointer transition-colors"
          title="Collapse Timeline Frame"
        >
          <FaChevronDown className="text-[10px]" />
        </button>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Left Column: Timelines (Scene) */}
        <div className="w-44 bg-surface border-r border-card-border/60 flex flex-col p-2.5 text-xs shrink-0">
          <div className="flex items-center justify-between pb-2 text-secondary font-semibold text-[11px]">
            <span>Timelines (Scene)</span>
            <button
              onClick={() => toast.success('Added new scene timeline')}
              className="p-1 rounded hover:bg-elevated text-secondary hover:text-foreground cursor-pointer"
            >
              <FaPlus className="text-[10px]" />
            </button>
          </div>
          <div className="mt-1 px-2.5 py-1.5 rounded-lg bg-elevated/70 border border-card-border/50 text-foreground flex items-center space-x-2 font-medium text-[11px] cursor-pointer">
            <FaFilm className="text-primary text-xs" />
            <span>Timeline</span>
          </div>
        </div>

        {/* Middle Column: Playback Controls & Sub-Tracks List */}
        <div className="w-64 bg-surface border-r border-card-border/60 flex flex-col p-2 text-xs shrink-0">
          {/* Top Control Bar Matching Blueprint */}
          <div className="flex items-center space-x-1.5 pb-2 border-b border-card-border/50">
            <button
              onClick={onTogglePlay}
              className="p-1.5 rounded-md hover:bg-elevated text-foreground bg-elevated/60 transition-colors cursor-pointer"
            >
              {isPlaying ? <FaPause className="text-xs" /> : <FaPlay className="text-xs" />}
            </button>
            <div className="w-20">
              <DraggableNumberInput label="S" step={0.1} min={0.5} value={currentTime} onChange={setCurrentTime} />
            </div>
            <button
              onClick={() => setIsLooping(!isLooping)}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                isLooping ? 'text-primary bg-primary/10' : 'text-secondary hover:text-foreground'
              }`}
            >
              <FaRepeat className="text-xs" />
            </button>
            <button
              onClick={() => onSelectTransition?.('Rotation', 0.81, 0.7)}
              title="Edit Transition Curve"
              className="p-1.5 rounded-md text-secondary hover:text-primary hover:bg-elevated transition-colors cursor-pointer"
            >
              <FaBezierCurve className="text-xs" />
            </button>
          </div>

          {/* Sub-Tracks List Matching Blueprint */}
          <div className="flex-1 py-1 space-y-1.5 overflow-y-auto">
            <div className="flex items-center space-x-1.5 font-medium text-foreground text-[11px]">
              <input type="checkbox" defaultChecked className="accent-primary rounded" />
              <span className="truncate">{objectName}</span>
            </div>

            {/* Rotation sub-track */}
            <div className="pl-3 space-y-0.5">
              <div className="flex items-center justify-between text-[10px] text-secondary">
                <span className="font-medium text-foreground/80">Rotation</span>
                <div className="flex items-center space-x-1 font-mono text-[9px] text-secondary/80">
                  <span>X 410</span>
                  <span>Y -19</span>
                  <span>Z 68.2</span>
                </div>
              </div>
            </div>

            {/* Size sub-track */}
            <div className="pl-3 space-y-0.5">
              <div className="flex items-center justify-between text-[10px] text-secondary">
                <span className="font-medium text-foreground/80">Size</span>
                <div className="flex items-center space-x-1 font-mono text-[9px] text-secondary/80">
                  <span>X 444</span>
                  <span>Y 297</span>
                  <span>Z 191</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Object Pill & Animate Button */}
          <div className="flex items-center space-x-1.5 pt-1 border-t border-card-border/50">
            <div className="flex-1 flex items-center space-x-1 px-2 py-1 bg-elevated/70 rounded-md border border-card-border/50 text-[10px] font-medium text-foreground truncate">
              <FaCube className="text-primary text-[9px]" />
              <span className="truncate">{objectName}</span>
            </div>
            <button
              onClick={() => setAddTrackOpen(!addTrackOpen)}
              className="px-2.5 py-1 bg-elevated hover:bg-elevated-hover text-foreground rounded-md text-[10px] font-medium transition-colors cursor-pointer flex items-center space-x-1 border border-card-border/60"
            >
              <FaPlus className="text-[8px] text-primary" />
              <span>Animate</span>
            </button>
          </div>
        </div>

        {/* Right Area: Time Ruler & Keyframe Canvas */}
        <div ref={rulerRef} onMouseDown={(e) => handleRulerSeek(e.clientX)} className="flex-1 relative bg-black/40 overflow-hidden cursor-crosshair flex flex-col">
          {/* Time Ruler */}
          <div className="h-6 border-b border-card-border/60 flex justify-between px-3 text-[10px] font-mono text-secondary/70 bg-elevated/20 items-center">
            {['0s', '1s', '2s', '3s', '4s', '5s', '6s'].map((sec) => (
              <span key={sec}>{sec}</span>
            ))}
          </div>

          {/* Keyframe Tracks Canvas */}
          <div className="flex-1 relative p-3 space-y-2.5">
            {/* Track 1: Rotation with Active Capsule Transition matching Blueprint */}
            <div className="relative h-6 flex items-center">
              <div
                onClick={() => onSelectTransition?.('Rotation', 0.81, 0.7)}
                style={{ left: '13.5%', width: '12%' }}
                className="absolute h-5 bg-slate-500/80 hover:bg-slate-400 rounded-full border border-card-border/80 cursor-pointer shadow-md flex items-center justify-between px-0.5 transition-colors group"
                title="Active Bezier Transition: 0.81s - 1.51s"
              >
                {/* White pill caps at both ends */}
                <div className="w-2 h-4 bg-transparent border-2 border-white rounded-full group-hover:scale-105" />
                <div className="w-2 h-4 bg-transparent border-2 border-white rounded-full group-hover:scale-105" />
              </div>
            </div>

            {/* Track 2: Size with Blue Keyframe Block matching Blueprint */}
            <div className="relative h-6 flex items-center">
              <div
                onClick={() => onSelectTransition?.('Size', 0.0, 2.2)}
                style={{ left: '0%', width: '36%' }}
                className="absolute h-5 bg-sky-700/80 hover:bg-sky-600 rounded-md border border-sky-400/50 cursor-pointer shadow-sm flex items-center justify-between px-1.5 transition-colors"
                title="Size Keyframe Span: 0.0s - 2.2s"
              >
                <span className="font-mono text-[9px] text-sky-200">|</span>
                <span className="font-mono text-[9px] text-sky-200">|</span>
              </div>
            </div>

            {/* Draggable Scrubber with Teal Head Badge */}
            <div
              style={{ left: `${Math.min(playheadPercent, 100)}%` }}
              className="absolute top-0 bottom-0 w-0.5 bg-teal-400 pointer-events-none z-30 shadow-[0_0_8px_rgba(45,212,191,0.8)]"
            >
              <div className="absolute -top-6 -translate-x-1/2 bg-teal-400 text-slate-950 font-mono text-[10px] font-bold px-1.5 py-0.5 rounded shadow">
                {currentTime.toFixed(2)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
