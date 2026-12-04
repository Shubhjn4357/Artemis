'use client';

import React from 'react';

export type BadgeVariant = 'default' | 'primary' | 'accent' | 'muted' | 'success' | 'warning' | 'danger';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  size?: 'xs' | 'sm';
  className?: string;
}

const variantStyles: Record<BadgeVariant, string> = {
  default: 'bg-surface-3 text-secondary border border-card-border/60',
  primary: 'bg-primary/10 text-primary border border-primary/20',
  accent: 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20',
  muted: 'bg-surface-2 text-muted-foreground border-transparent',
  success: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20',
  warning: 'bg-amber-500/10 text-amber-400 border border-amber-500/20',
  danger: 'bg-rose-500/10 text-rose-400 border border-rose-500/20',
};

/**
 * Reusable compact badge for indicators, counts, and tags.
 */
export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  size = 'xs',
  className = '',
}) => {
  const sizeCls = size === 'xs' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-xs';
  return (
    <span
      className={`inline-flex items-center font-medium rounded-full select-none ${variantStyles[variant]} ${sizeCls} ${className}`}
    >
      {children}
    </span>
  );
};
