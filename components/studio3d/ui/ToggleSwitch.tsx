'use client';

import React from 'react';

export interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Reusable animated toggle switch matching Spline & Wise UI styles.
 */
export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  size = 'md',
  className = '',
}) => {
  const switchSize = size === 'sm' ? 'w-7 h-4' : 'w-9 h-5';
  const knobSize = size === 'sm' ? 'w-3 h-3' : 'w-4 h-4';
  const translateCls = size === 'sm' ? (checked ? 'translate-x-3' : 'translate-x-0.5') : (checked ? 'translate-x-4' : 'translate-x-0.5');

  return (
    <label
      className={`inline-flex items-center justify-between cursor-pointer select-none ${
        disabled ? 'opacity-50 pointer-events-none' : ''
      } ${className}`}
    >
      {(label || description) && (
        <div className="mr-3">
          {label && <span className="text-xs font-medium text-foreground block">{label}</span>}
          {description && <span className="text-[10px] text-secondary block">{description}</span>}
        </div>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex items-center shrink-0 rounded-full transition-colors duration-200 focus:outline-none ${switchSize} ${
          checked ? 'bg-primary' : 'bg-surface-3 border border-card-border/60'
        }`}
      >
        <span
          className={`inline-block rounded-full bg-white shadow-sm transform transition-transform duration-200 ${knobSize} ${translateCls}`}
        />
      </button>
    </label>
  );
};
