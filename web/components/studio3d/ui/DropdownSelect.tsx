'use client';

import React, { useState, useRef, useEffect } from 'react';
import { FaChevronDown, FaCheck } from 'react-icons/fa6';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  description?: string;
}

export interface DropdownSelectProps<T extends string = string> {
  options: SelectOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}

/**
 * Reusable dark-themed custom select dropdown replacing native HTML select.
 */
export function DropdownSelect<T extends string = string>({
  options,
  value,
  onChange,
  label,
  placeholder = 'Select option...',
  className = '',
  disabled = false,
}: DropdownSelectProps<T>) {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {label && <label className="block text-[11px] font-medium text-secondary mb-1">{label}</label>}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-2.5 py-1.5 bg-surface-3 border border-card-border/60 hover:border-card-border rounded-lg text-xs text-foreground cursor-pointer focus:outline-none focus:border-primary/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <span className="flex items-center space-x-2 truncate">
          {selectedOption?.icon && <span className="text-secondary">{selectedOption.icon}</span>}
          <span>{selectedOption ? selectedOption.label : placeholder}</span>
        </span>
        <FaChevronDown className={`text-[10px] text-secondary ml-2 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute z-50 left-0 right-0 mt-1 bg-surface-1 border border-card-border shadow-xl rounded-lg py-1 max-h-56 overflow-y-auto animate-in fade-in-50 zoom-in-95 duration-100">
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs text-left cursor-pointer transition-colors ${
                  isSelected ? 'bg-primary/10 text-primary font-medium' : 'text-foreground hover:bg-surface-2'
                }`}
              >
                <div className="flex items-center space-x-2 truncate">
                  {opt.icon && <span className="text-secondary">{opt.icon}</span>}
                  <div>
                    <div className="truncate">{opt.label}</div>
                    {opt.description && <div className="text-[10px] text-secondary">{opt.description}</div>}
                  </div>
                </div>
                {isSelected && <FaCheck className="text-xs text-primary shrink-0 ml-2" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
