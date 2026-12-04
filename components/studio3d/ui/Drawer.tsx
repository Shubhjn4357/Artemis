'use client';

import React, { useEffect } from 'react';
import { FaXmark } from 'react-icons/fa6';
import { Button } from './Button';

export interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  position?: 'left' | 'right' | 'bottom';
  width?: string;
  height?: string;
  children: React.ReactNode;
}

/**
 * Reusable slide-out drawer component for mobile panels and side drawers.
 */
export const Drawer: React.FC<DrawerProps> = ({
  isOpen,
  onClose,
  title,
  position = 'right',
  width = 'w-80',
  height = 'h-72',
  children,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const positionClasses = {
    left: `top-0 bottom-0 left-0 ${width} border-r border-card-border/80 animate-in slide-in-from-left duration-200`,
    right: `top-0 bottom-0 right-0 ${width} border-l border-card-border/80 animate-in slide-in-from-right duration-200`,
    bottom: `bottom-0 left-0 right-0 ${height} border-t border-card-border/80 animate-in slide-in-from-bottom duration-200`,
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`fixed bg-surface-1 shadow-2xl flex flex-col z-10 ${positionClasses[position]}`}
      >
        {title && (
          <div className="flex items-center justify-between px-4 py-3 border-b border-card-border/60 bg-surface-2/40">
            <h3 className="text-xs font-semibold text-foreground">{title}</h3>
            <Button variant="ghost" size="xs" onClick={onClose} className="p-1 text-secondary hover:text-foreground">
              <FaXmark className="text-xs" />
            </Button>
          </div>
        )}
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};
