'use client';

import React, { useState } from 'react';
import { FaChevronRight } from 'react-icons/fa6';

export interface CollapsibleProps {
  title: string;
  defaultOpen?: boolean;
  isOpen?: boolean;
  onToggle?: (open: boolean) => void;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  headerAction?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

/**
 * Reusable Collapsible section component with chevron rotation and blueprint styling.
 */
export const Collapsible: React.FC<CollapsibleProps> = ({
  title,
  defaultOpen = true,
  isOpen: controlledOpen,
  onToggle,
  icon,
  badge,
  headerAction,
  className = '',
  children,
}) => {
  const [internalOpen, setInternalOpen] = useState<boolean>(defaultOpen);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;

  const handleToggle = () => {
    const next = !isOpen;
    if (controlledOpen === undefined) {
      setInternalOpen(next);
    }
    onToggle?.(next);
  };

  return (
    <div className={`border-b border-card-border/50 select-none ${className}`}>
      <div className="flex items-center justify-between px-3 py-2 text-xs hover:bg-surface-2 transition-colors">
        <button
          type="button"
          onClick={handleToggle}
          className="flex items-center space-x-2 text-foreground font-semibold flex-1 text-left cursor-pointer focus:outline-none"
        >
          <FaChevronRight
            className={`text-[10px] text-secondary transition-transform duration-200 ${
              isOpen ? 'rotate-90' : ''
            }`}
          />
          {icon && <span className="text-secondary text-xs">{icon}</span>}
          <span>{title}</span>
          {badge}
        </button>

        {headerAction && (
          <div className="flex items-center space-x-1 shrink-0" onClick={(e) => e.stopPropagation()}>
            {headerAction}
          </div>
        )}
      </div>

      {isOpen && (
        <div className="px-3 pb-3 pt-1 text-xs text-secondary animate-in fade-in-50 duration-150">
          {children}
        </div>
      )}
    </div>
  );
};
