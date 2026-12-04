'use client';

import { useEffect } from 'react';
import { TransformGizmoMode } from '@/lib/studio3d/types/editorTypes';

interface UseEditorKeyboardShortcutsParams {
  selectedId: string | null;
  isPlaying: boolean;
  onFocusSelected: () => void;
  setTransformMode: (mode: TransformGizmoMode) => void;
  setIsPlaying: (playing: boolean) => void;
  removeObject: (id: string) => void;
  duplicateObject: (id: string) => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  undo: () => void;
  redo: () => void;
}

/**
 * Listens for hotkeys (W/E/R gizmo modes, F focus, Space play, Ctrl+G group, Ctrl+Z undo/redo).
 */
export function useEditorKeyboardShortcuts({
  selectedId,
  isPlaying,
  onFocusSelected,
  setTransformMode,
  setIsPlaying,
  removeObject,
  duplicateObject,
  groupSelected,
  ungroupSelected,
  undo,
  redo,
}: UseEditorKeyboardShortcutsParams) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return;

      if ((e.key === 'f' || e.key === 'F') && selectedId) {
        onFocusSelected();
      } else if (e.key === 'w' || e.key === 'W') {
        setTransformMode('translate');
      } else if (e.key === 'e' || e.key === 'E') {
        setTransformMode('rotate');
      } else if (e.key === 'r' || e.key === 'R') {
        setTransformMode('scale');
      } else if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying(!isPlaying);
      } else if ((e.key === 'Delete' || e.key === 'x' || e.key === 'X') && selectedId) {
        removeObject(selectedId);
      } else if (e.shiftKey && (e.key === 'd' || e.key === 'D') && selectedId) {
        e.preventDefault();
        duplicateObject(selectedId);
      } else if ((e.metaKey || e.ctrlKey) && (e.key === 'g' || e.key === 'G')) {
        e.preventDefault();
        if (e.shiftKey) ungroupSelected();
        else groupSelected();
      } else if ((e.metaKey || e.ctrlKey) && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isPlaying,
    selectedId,
    setTransformMode,
    setIsPlaying,
    removeObject,
    duplicateObject,
    groupSelected,
    ungroupSelected,
    undo,
    redo,
    onFocusSelected,
  ]);
}
