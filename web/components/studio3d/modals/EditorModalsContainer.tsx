'use client';

import React from 'react';
import { ExportModal } from './ExportModal';
import { VectorWorkspaceModal } from './VectorWorkspaceModal';
import { ShaderEditorModal } from './ShaderEditorModal';
import { ToastContainer } from '@/components/studio3d/ui/Toast';
import { MaterialConfig, StudioSceneConfig, VectorNode } from '@/lib/studio3d/engine';

interface EditorModalsContainerProps {
  exportModalOpen: boolean;
  onCloseExport: () => void;
  sceneConfig: StudioSceneConfig;
  onExportGLTF: (binary: boolean) => Promise<void>;
  vectorWorkspaceOpen: boolean;
  onCloseVector: () => void;
  onExtrudeVector: (nodes: VectorNode[], closed: boolean, name?: string) => void;
  initialVectorNodes?: VectorNode[];
  shaderModalOpen: boolean;
  onCloseShader: () => void;
  selectedObjectName?: string;
  initialMaterial?: MaterialConfig;
  onApplyShader: (mat: Partial<MaterialConfig>) => void;
}

/**
 * Encapsulates global modal dialogues (Export, Vector workspace, GLSL shader editor, Toasts).
 */
export const EditorModalsContainer: React.FC<EditorModalsContainerProps> = ({
  exportModalOpen,
  onCloseExport,
  sceneConfig,
  onExportGLTF,
  vectorWorkspaceOpen,
  onCloseVector,
  onExtrudeVector,
  initialVectorNodes,
  shaderModalOpen,
  onCloseShader,
  selectedObjectName,
  initialMaterial,
  onApplyShader,
}) => {
  return (
    <>
      <ExportModal
        isOpen={exportModalOpen}
        sceneConfig={sceneConfig}
        onExportGLTF={onExportGLTF}
        onClose={onCloseExport}
      />
      <VectorWorkspaceModal
        isOpen={vectorWorkspaceOpen}
        onClose={onCloseVector}
        onExtrudeToScene={onExtrudeVector}
        initialNodes={initialVectorNodes}
      />
      <ShaderEditorModal
        isOpen={shaderModalOpen}
        selectedObjectName={selectedObjectName}
        initialMaterial={initialMaterial}
        onApplyShader={onApplyShader}
        onClose={onCloseShader}
      />
      <ToastContainer />
    </>
  );
};
