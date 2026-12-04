'use client';

import { useState, useCallback, useEffect } from 'react';
import { StudioSceneConfig } from '@/lib/studio3d/engine';
import { saveProjectToDB, loadProjectFromDB } from '@/lib/studio3d/engine/indexedDBStorage';

/**
 * Manages undo/redo transaction history stack and IndexedDB auto-persistence.
 */
export function useSceneHistory(initialScene: StudioSceneConfig) {
  const [sceneConfig, setSceneConfig] = useState<StudioSceneConfig>(initialScene);
  const [history, setHistory] = useState<StudioSceneConfig[]>([initialScene]);
  const [historyIndex, setHistoryIndex] = useState(0);

  useEffect(() => {
    let mounted = true;
    loadProjectFromDB().then((saved) => {
      if (mounted && saved?.objects) {
        setSceneConfig(saved);
        setHistory([saved]);
        setHistoryIndex(0);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const commitScene = useCallback(
    (newConfig: StudioSceneConfig) => {
      setSceneConfig(newConfig);
      setHistory((prev) => [...prev.slice(0, historyIndex + 1), newConfig]);
      setHistoryIndex((prev) => prev + 1);
      saveProjectToDB(newConfig);
    },
    [historyIndex]
  );

  const undo = useCallback(() => {
    if (historyIndex > 0) {
      setHistoryIndex((i) => i - 1);
      setSceneConfig(history[historyIndex - 1]);
    }
  }, [historyIndex, history]);

  const redo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      setHistoryIndex((i) => i + 1);
      setSceneConfig(history[historyIndex + 1]);
    }
  }, [historyIndex, history]);

  return {
    sceneConfig,
    setSceneConfig,
    commitScene,
    undo,
    redo,
    canUndo: historyIndex > 0,
    canRedo: historyIndex < history.length - 1,
  };
}
