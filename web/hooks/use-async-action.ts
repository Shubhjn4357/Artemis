"use client";

import { useCallback, useRef, useState } from "react";

export type ReplyTone = "success" | "error" | "info";

export interface ActionReply {
  tone: ReplyTone;
  message: string;
}

export interface AsyncActionState<TArgs extends unknown[], TResult> {
  running: boolean;
  progress: number;
  reply: ActionReply | null;
  run: (...args: TArgs) => Promise<TResult | undefined>;
  setProgress: (value: number) => void;
  setReply: (reply: ActionReply | null) => void;
  clearReply: () => void;
}

/**
 * Reusable hook for interactive actions with live progress tracking and minimal reply feedback.
 */
export function useAsyncAction<TArgs extends unknown[] = [], TResult = unknown>(
  action: (helpers: { setProgress: (v: number) => void }, ...args: TArgs) => Promise<TResult>,
  options?: {
    successMessage?: string | ((result: TResult) => string);
    errorMessage?: string;
    autoClearMs?: number;
  },
): AsyncActionState<TArgs, TResult> {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [reply, setReply] = useState<ActionReply | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearReply = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setReply(null);
  }, []);

  const run = useCallback(
    async (...args: TArgs): Promise<TResult | undefined> => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setRunning(true);
      setProgress(15);
      setReply(null);

      try {
        const result = await action({ setProgress }, ...args);
        setProgress(100);
        const msg =
          typeof options?.successMessage === "function"
            ? options.successMessage(result)
            : options?.successMessage;
        if (msg) {
          setReply({ tone: "success", message: msg });
        }
        if (options?.autoClearMs && msg) {
          timerRef.current = setTimeout(() => setReply(null), options.autoClearMs);
        }
        return result;
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : options?.errorMessage || "Action could not be completed.";
        setReply({ tone: "error", message });
        return undefined;
      } finally {
        setRunning(false);
      }
    },
    [action, options],
  );

  return { running, progress, reply, run, setProgress, setReply, clearReply };
}
