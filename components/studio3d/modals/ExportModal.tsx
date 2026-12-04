'use client';

import React, { useState } from 'react';
import { EmbedCodeGenerator, StudioSceneConfig } from '@/lib/studio3d/engine';
import { FaCheck, FaCode, FaCopy, FaCube, FaDownload } from 'react-icons/fa6';
import { Dialog, Button, Tabs, TabItem } from '@/components/studio3d/ui';

interface ExportModalProps {
  isOpen: boolean;
  sceneConfig: StudioSceneConfig;
  onExportGLTF?: (binary: boolean) => Promise<void>;
  onClose: () => void;
}

type ExportTab = 'react' | 'html' | 'json' | 'glb';

const EXPORT_TABS: TabItem<ExportTab>[] = [
  { id: 'react', label: 'React / Next.js' },
  { id: 'html', label: 'Vanilla HTML' },
  { id: 'json', label: 'Scene JSON' },
  { id: 'glb', label: 'glTF / GLB 3D', icon: <FaCube className="text-primary text-[10px]" /> },
];

/**
 * Modal dialog for generating copy-paste ready embed code across React, Vanilla HTML, JSON, and glTF/GLB 3D assets.
 */
export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  sceneConfig,
  onExportGLTF,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ExportTab>('react');
  const [copied, setCopied] = useState<boolean>(false);
  const [isExportingGLTF, setIsExportingGLTF] = useState<boolean>(false);

  const reactCode = EmbedCodeGenerator.toReact(sceneConfig);
  const htmlCode = EmbedCodeGenerator.toVanillaHTML(sceneConfig);
  const jsonCode = EmbedCodeGenerator.toJSON(sceneConfig);

  const getCode = () => {
    switch (activeTab) {
      case 'react':
        return reactCode;
      case 'html':
        return htmlCode;
      case 'json':
        return jsonCode;
      case 'glb':
        return `// Binary glTF (.GLB) / glTF Scene Export\n// Includes ${sceneConfig.objects.length} meshes, ${sceneConfig.lights?.length || 0} lights, PBR materials, and scene graph hierarchy.\n// Compatible with Blender, Unreal Engine, Unity, WebGL, and Apple Reality Composer.\n\nClick "Download .GLB" below to export the compiled binary asset directly.`;
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(getCode());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = async () => {
    if (activeTab === 'glb') {
      if (onExportGLTF) {
        setIsExportingGLTF(true);
        try {
          await onExportGLTF(true);
        } finally {
          setIsExportingGLTF(false);
        }
      }
      return;
    }

    const content = getCode();
    const ext = activeTab === 'react' ? 'tsx' : activeTab === 'html' ? 'html' : 'json';
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Studio3DScene.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadGLTFJson = async () => {
    if (onExportGLTF) {
      setIsExportingGLTF(true);
      try {
        await onExportGLTF(false);
      } finally {
        setIsExportingGLTF(false);
      }
    }
  };

  const footerActions = (
    <div className="flex items-center justify-between w-full text-xs">
      <span className="text-secondary text-[11px]">
        {activeTab === 'react' && 'Zero-dependency inline Canvas embed with OrbitControls.'}
        {activeTab === 'html' && 'Standalone single-file HTML embed via CDN bundle.'}
        {activeTab === 'json' && 'Raw portable schema specification.'}
        {activeTab === 'glb' && 'Industry standard 3D asset with geometries and PBR materials.'}
      </span>

      <div className="flex items-center space-x-2">
        {activeTab === 'glb' && (
          <Button
            variant="secondary"
            size="sm"
            onClick={handleDownloadGLTFJson}
            disabled={isExportingGLTF}
            leftIcon={<FaDownload className="text-[10px]" />}
          >
            JSON .gltf
          </Button>
        )}
        <Button
          variant="secondary"
          size="sm"
          onClick={handleDownload}
          disabled={isExportingGLTF}
          isLoading={isExportingGLTF}
          leftIcon={<FaDownload className="text-[10px]" />}
        >
          {activeTab === 'glb' ? 'Download .GLB' : 'Download'}
        </Button>
        {activeTab !== 'glb' && (
          <Button
            variant="primary"
            size="sm"
            onClick={handleCopy}
            leftIcon={copied ? <FaCheck className="text-[10px]" /> : <FaCopy className="text-[10px]" />}
          >
            {copied ? 'Copied!' : 'Copy Code'}
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Export & Embed 3D Scene"
      icon={<FaCode />}
      maxWidth="2xl"
      footerActions={footerActions}
    >
      <Tabs tabs={EXPORT_TABS} activeTab={activeTab} onChange={setActiveTab} />
      <div className="p-4 rounded-xl bg-black/50 border border-card-border/50 font-mono text-xs max-h-72 overflow-y-auto">
        <pre className="text-secondary/90 leading-relaxed whitespace-pre-wrap select-text">
          <code>{getCode()}</code>
        </pre>
      </div>
    </Dialog>
  );
};
