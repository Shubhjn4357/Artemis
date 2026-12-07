'use client';

import React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger' | 'icon';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm font-medium border border-primary/20',
  secondary:
    'bg-surface-3 text-foreground hover:bg-surface-3/80 border border-card-border/60 font-medium',
  ghost:
    'bg-transparent text-secondary hover:text-foreground hover:bg-surface-2',
  outline:
    'bg-transparent text-foreground border border-card-border hover:bg-surface-2 font-medium',
  danger:
    'bg-rose-500/10 text-rose-400 border border-rose-500/30 hover:bg-rose-500/20 font-medium',
  icon:
    'bg-transparent text-secondary hover:text-foreground hover:bg-surface-2 p-1.5 rounded-lg border-transparent',
};

const sizeStyles: Record<ButtonSize, string> = {
  xs: 'text-[11px] px-2 py-0.5 rounded gap-1',
  sm: 'text-xs px-2.5 py-1 rounded-md gap-1.5',
  md: 'text-xs px-3.5 py-1.5 rounded-lg gap-2',
  lg: 'text-sm px-4 py-2 rounded-xl gap-2.5',
};

/**
 * Reusable variant-based button component matching Spline & Wise design systems.
 */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'secondary',
      size = 'sm',
      isLoading = false,
      leftIcon,
      rightIcon,
      className = '',
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const isIconOnly = variant === 'icon' || (!children && (!!leftIcon || !!rightIcon));
    const sizeCls = isIconOnly ? 'p-1.5 rounded-lg' : sizeStyles[size];

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={`inline-flex items-center justify-center transition-all duration-150 select-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none active:scale-[0.98] ${variantStyles[variant]} ${sizeCls} ${className}`}
        {...props}
      >
        {isLoading ? (
          <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
        ) : (
          leftIcon
        )}
        {children}
        {!isLoading && rightIcon}
      </button>
    );
  }
);

Button.displayName = 'Button';
