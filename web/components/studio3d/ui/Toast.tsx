'use client';

import React from 'react';
import { useToast, ToastType } from '@/lib/studio3d/hooks/useToast';
import {
  FaCircleCheck,
  FaCircleInfo,
  FaTriangleExclamation,
  FaCircleXmark,
  FaXmark,
} from 'react-icons/fa6';

const ICONS: Record<ToastType, React.ReactNode> = {
  success: <FaCircleCheck className="text-emerald-400 text-sm flex-shrink-0" />,
  info: <FaCircleInfo className="text-primary text-sm flex-shrink-0" />,
  warning: <FaTriangleExclamation className="text-amber-400 text-sm flex-shrink-0" />,
  error: <FaCircleXmark className="text-rose-400 text-sm flex-shrink-0" />,
};

/**
 * Global floating toast container for non-blocking notifications.
 */
export const ToastContainer: React.FC = () => {
  const { toasts, dismiss } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-9 right-6 z-[999] flex flex-col gap-2 max-w-sm pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex items-start gap-3 p-3 bg-surface/95 border border-card-border/80 rounded-xl shadow-2xl backdrop-blur-md text-foreground transition-all duration-200 animate-in slide-in-from-bottom-2 fade-in"
        >
          {ICONS[t.type || 'info']}
          <div className="flex-1 min-w-0 pr-1">
            <h4 className="text-xs font-semibold leading-tight text-foreground">{t.title}</h4>
            {t.description && (
              <p className="text-[11px] text-secondary mt-0.5 leading-snug break-words">
                {t.description}
              </p>
            )}
          </div>
          <button
            onClick={() => dismiss(t.id)}
            className="text-secondary/70 hover:text-foreground transition-colors p-0.5 rounded cursor-pointer"
            aria-label="Dismiss notification"
          >
            <FaXmark className="text-xs" />
          </button>
        </div>
      ))}
    </div>
  );
};
