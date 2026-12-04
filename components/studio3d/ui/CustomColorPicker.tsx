'use client';

import React, { useState, useRef, useEffect } from 'react';
import { FaCheck } from 'react-icons/fa6';

interface CustomColorPickerProps {
  value: string;
  label?: string;
  onChange: (hex: string) => void;
  className?: string;
}

const CURATED_PALETTE = [
  '#00f0ff', // Cyber Cyan
  '#6366f1', // Indigo Accent
  '#a855f7', // Electric Violet
  '#ec4899', // Hot Pink
  '#ef4444', // Coral Red
  '#f59e0b', // Amber Sun
  '#10b981', // Emerald Green
  '#ffffff', // Pure White
  '#94a3b8', // Silver Slate
  '#1e293b', // Deep Void
];

/**
 * Lightweight custom color picker popover with quick curated swatches and hex field.
 */
export const CustomColorPicker: React.FC<CustomColorPickerProps> = ({
  value,
  label,
  onChange,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [hexInput, setHexInput] = useState(value);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setHexInput(value);
  }, [value]);

  // Click-outside listener
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleApplyHex = (hex: string) => {
    let clean = hex.trim();
    if (!clean.startsWith('#')) clean = `#${clean}`;
    if (/^#[0-9A-Fa-f]{6}$/.test(clean)) {
      onChange(clean);
    }
  };

  return (
    <div ref={containerRef} className={`relative flex items-center justify-between ${className}`}>
      {label && <span className="text-[11px] text-secondary">{label}</span>}

      <div className="flex items-center space-x-1.5">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center space-x-2 bg-elevated border border-card-border/60 hover:border-card-border/90 rounded-lg px-2 py-1 transition-colors cursor-pointer"
        >
          <span
            style={{ backgroundColor: value }}
            className="w-4 h-4 rounded-full border border-black/40 shadow-xs shrink-0"
          />
          <span className="font-mono text-[10px] text-foreground uppercase tracking-wider">
            {value.replace('#', '')}
          </span>
        </button>
      </div>

      {/* Popover */}
      {isOpen && (
        <div className="absolute right-0 top-full mt-1.5 z-50 w-52 bg-surface/95 border border-card-border/80 rounded-xl p-3 shadow-2xl backdrop-blur-md animate-in fade-in zoom-in-95 duration-150">
          <div className="text-[10px] font-mono uppercase text-secondary mb-2">Palette Swatches</div>
          {/* Swatches Grid */}
          <div className="grid grid-cols-5 gap-1.5 mb-3">
            {CURATED_PALETTE.map((color) => {
              const isSelected = value.toLowerCase() === color.toLowerCase();
              return (
                <button
                  key={color}
                  onClick={() => {
                    onChange(color);
                    setHexInput(color);
                  }}
                  style={{ backgroundColor: color }}
                  className="w-7 h-7 rounded-lg border border-black/30 flex items-center justify-center transition-transform hover:scale-110 cursor-pointer shadow-xs"
                >
                  {isSelected && (
                    <FaCheck
                      className={`text-[9px] ${
                        color === '#ffffff' ? 'text-black' : 'text-white'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Hex Input & Native Picker Button */}
          <div className="flex items-center space-x-1.5 pt-2 border-t border-card-border/40">
            <input
              type="text"
              value={hexInput}
              onChange={(e) => {
                setHexInput(e.target.value);
                handleApplyHex(e.target.value);
              }}
              className="flex-1 bg-elevated border border-card-border/60 rounded px-2 py-1 font-mono text-[11px] text-foreground focus:outline-none focus:border-primary"
            />
            <label
              title="Open system color picker"
              className="w-7 h-7 rounded bg-elevated border border-card-border/60 flex items-center justify-center cursor-pointer hover:bg-elevated-hover transition-colors overflow-hidden shrink-0"
            >
              <input
                type="color"
                value={value}
                onChange={(e) => {
                  onChange(e.target.value);
                  setHexInput(e.target.value);
                }}
                className="opacity-0 w-0 h-0 cursor-pointer"
              />
              <span
                style={{ backgroundColor: value }}
                className="w-4 h-4 rounded-full border border-black/30"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
