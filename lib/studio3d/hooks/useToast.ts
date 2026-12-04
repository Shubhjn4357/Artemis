'use client';

import { useState, useEffect } from 'react';

export type ToastType = 'info' | 'success' | 'warning' | 'error';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  type?: ToastType;
  duration?: number;
}

type ToastListener = (toasts: ToastMessage[]) => void;

let toastsState: ToastMessage[] = [];
const listeners = new Set<ToastListener>();

const notify = () => {
  listeners.forEach((l) => l([...toastsState]));
};

/**
 * Dispatches a toast notification globally across the application.
 */
export const toast = {
  show: (msg: Omit<ToastMessage, 'id'>) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const fullMsg: ToastMessage = { id, duration: 3500, type: 'info', ...msg };
    toastsState = [...toastsState, fullMsg];
    notify();

    if (fullMsg.duration && fullMsg.duration > 0) {
      setTimeout(() => {
        toast.dismiss(id);
      }, fullMsg.duration);
    }
    return id;
  },
  success: (title: string, description?: string) => {
    return toast.show({ title, description, type: 'success' });
  },
  info: (title: string, description?: string) => {
    return toast.show({ title, description, type: 'info' });
  },
  warning: (title: string, description?: string) => {
    return toast.show({ title, description, type: 'warning' });
  },
  error: (title: string, description?: string) => {
    return toast.show({ title, description, type: 'error' });
  },
  dismiss: (id: string) => {
    toastsState = toastsState.filter((t) => t.id !== id);
    notify();
  },
};

/**
 * React hook to subscribe to toast notifications
 */
export function useToast() {
  const [toasts, setToasts] = useState<ToastMessage[]>(toastsState);

  useEffect(() => {
    listeners.add(setToasts);
    return () => {
      listeners.delete(setToasts);
    };
  }, []);

  return { toasts, dismiss: toast.dismiss };
}
