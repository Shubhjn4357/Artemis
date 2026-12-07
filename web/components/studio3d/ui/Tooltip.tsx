'use client';

import React, { useState, useRef, useEffect } from 'react';

export type TooltipSide = 'top' | 'bottom' | 'left' | 'right';

export interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactNode;
  side?: TooltipSide;
  shortcut?: string;
  delay?: number;
  className?: string;
}

/**
 * Modern floating glassmorphism tooltip with optional keyboard shortcut tag.
 * Replaces default browser title tooltips across the application.
 */
export const Tooltip: React.FC<TooltipProps> = ({
  content,
  children,
  side = 'top',
  shortcut,
  delay = 250,
  className = '',
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const handleMouseEnter = () => {
    timerRef.current = setTimeout(() => {
      setIsVisible(true);
    }, delay);
  };

  const handleMouseLeave = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setIsVisible(false);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const getPositionClasses = () => {
    switch (side) {
      case 'bottom':
        return 'top-full left-1/2 -translate-x-1/2 mt-1.5';
      case 'left':
        return 'right-full top-1/2 -translate-y-1/2 mr-1.5';
      case 'right':
        return 'left-full top-1/2 -translate-y-1/2 ml-1.5';
      case 'top':
      default:
        return 'bottom-full left-1/2 -translate-x-1/2 mb-1.5';
    }
  };

  return (
    <div
      className={`relative inline-flex items-center justify-center ${className}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocus={handleMouseEnter}
      onBlur={handleMouseLeave}
    >
      {children}
      {isVisible && content && (
        <div
          role="tooltip"
          className={`absolute pointer-events-none z-[100] whitespace-nowrap px-2 py-1 rounded-md bg-elevated/95 border border-card-border/80 shadow-xl backdrop-blur-md text-[11px] font-medium text-foreground tracking-tight transition-all duration-150 animate-in fade-in zoom-in-95 flex items-center gap-1.5 ${getPositionClasses()}`}
        >
          <span>{content}</span>
          {shortcut && (
            <kbd className="px-1 py-0.2 text-[9px] font-mono font-semibold bg-surface border border-card-border/60 rounded text-secondary">
              {shortcut}
            </kbd>
          )}
        </div>
      )}
    </div>
  );
};
