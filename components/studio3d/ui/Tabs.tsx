'use client';

import React from 'react';

export interface TabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
}

export interface TabsProps<T extends string = string> {
  tabs: TabItem<T>[];
  activeTab: T;
  onChange: (id: T) => void;
  variant?: 'pill' | 'underline' | 'compact';
  className?: string;
}

/**
 * Reusable segmented control tabs matching Spline & Wise UI styles.
 */
export function Tabs<T extends string = string>({
  tabs,
  activeTab,
  onChange,
  variant = 'pill',
  className = '',
}: TabsProps<T>) {
  if (variant === 'underline') {
    return (
      <div className={`flex border-b border-card-border/60 ${className}`}>
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              onClick={() => onChange(tab.id)}
              className={`flex items-center space-x-1.5 px-3 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                isActive
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-secondary hover:text-foreground'
              }`}
            >
              {tab.icon && <span className="text-xs">{tab.icon}</span>}
              <span>{tab.label}</span>
              {tab.badge}
            </button>
          );
        })}
      </div>
    );
  }

  const containerCls =
    variant === 'compact'
      ? 'p-0.5 bg-surface-3/80 rounded-md gap-0.5'
      : 'p-1 bg-surface-3 rounded-lg gap-1';

  return (
    <div className={`inline-flex items-center ${containerCls} ${className}`}>
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={`flex items-center space-x-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-all cursor-pointer ${
              isActive
                ? 'bg-surface text-foreground shadow-xs font-semibold'
                : 'text-secondary hover:text-foreground hover:bg-surface/50'
            }`}
          >
            {tab.icon && <span className="text-xs">{tab.icon}</span>}
            <span>{tab.label}</span>
            {tab.badge}
          </button>
        );
      })}
    </div>
  );
}
