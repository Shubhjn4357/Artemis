'use client';

import React, { useEffect } from 'react';
import { FaXmark } from 'react-icons/fa6';
import { Button } from './Button';

export interface DialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  children: React.ReactNode;
  footerActions?: React.ReactNode;
}

const maxWidthMap = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
};

/**
 * Reusable modal dialog with backdrop blur and accessible keyboard controls.
 */
export const Dialog: React.FC<DialogProps> = ({
  isOpen,
  onClose,
  title,
  description,
  icon,
  maxWidth = 'md',
  children,
  footerActions,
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in-20 duration-150">
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`relative z-10 w-full ${maxWidthMap[maxWidth]} bg-surface-1 border border-card-border/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-150`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-card-border/60 bg-surface-2/40">
          <div className="flex items-center space-x-2.5">
            {icon && <span className="text-primary text-sm">{icon}</span>}
            <div>
              <h3 className="text-sm font-semibold text-foreground tracking-tight">{title}</h3>
              {description && <p className="text-[11px] text-secondary mt-0.5">{description}</p>}
            </div>
          </div>
          <Button variant="ghost" size="xs" onClick={onClose} className="p-1 text-secondary hover:text-foreground">
            <FaXmark className="text-sm" />
          </Button>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto flex-1 text-xs text-foreground space-y-4">
          {children}
        </div>

        {/* Footer Actions */}
        {footerActions && (
          <div className="px-5 py-3 border-t border-card-border/60 bg-surface-2/40 flex items-center justify-end space-x-2">
            {footerActions}
          </div>
        )}
      </div>
    </div>
  );
};
