'use client';

import React, { useRef, useState } from 'react';
import { VectorNode, VectorMeshBuilder } from '@/lib/studio3d/engine';

interface VectorWorkspaceCanvasProps {
  nodes: VectorNode[];
  closed: boolean;
  onUpdateNodes: (nodes: VectorNode[]) => void;
  activeTool: 'pen' | 'select';
}

/**
 * Interactive 2D vector canvas with Bézier handle manipulation and anchor node dragging.
 */
export const VectorWorkspaceCanvas: React.FC<VectorWorkspaceCanvasProps> = ({
  nodes,
  closed,
  onUpdateNodes,
  activeTool,
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [draggingHandle, setDraggingHandle] = useState<{ nodeId: string; type: 'in' | 'out' } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const getSvgCoordinates = (e: React.MouseEvent): { x: number; y: number } => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const rect = svgRef.current.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;
    const normX = ((clientX - rect.width / 2) / (rect.width / 2)) * 2;
    const normY = ((clientY - rect.height / 2) / (rect.height / 2)) * 2;
    return { x: normX, y: normY };
  };

  const handleCanvasClick = (e: React.MouseEvent) => {
    if (activeTool !== 'pen' || draggingNodeId || draggingHandle) return;
    const coords = getSvgCoordinates(e);
    const newNode: VectorNode = {
      id: `node_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      x: coords.x,
      y: coords.y,
      handleIn: [-0.2, 0],
      handleOut: [0.2, 0],
      type: 'smooth',
    };
    onUpdateNodes([...nodes, newNode]);
    setSelectedNodeId(newNode.id);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const coords = getSvgCoordinates(e);
    if (draggingNodeId) {
      onUpdateNodes(
        nodes.map((n) => (n.id === draggingNodeId ? { ...n, x: coords.x, y: coords.y } : n))
      );
    } else if (draggingHandle) {
      onUpdateNodes(
        nodes.map((n) => {
          if (n.id !== draggingHandle.nodeId) return n;
          const deltaX = coords.x - n.x;
          const deltaY = coords.y - n.y;
          return draggingHandle.type === 'in'
            ? { ...n, handleIn: [deltaX, deltaY] }
            : { ...n, handleOut: [deltaX, deltaY] };
        })
      );
    }
  };

  const handleMouseUp = () => {
    setDraggingNodeId(null);
    setDraggingHandle(null);
  };

  const pathData = VectorMeshBuilder.nodesToSvgPath(nodes, closed);

  return (
    <div
      className="relative w-full h-full bg-[#121217] rounded-xl overflow-hidden select-none border border-card-border/60"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      <svg
        ref={svgRef}
        onClick={handleCanvasClick}
        viewBox="-2 -2 4 4"
        className="w-full h-full cursor-crosshair"
      >
        {/* Drafting Grid */}
        <defs>
          <pattern id="grid" width="0.2" height="0.2" patternUnits="userSpaceOnUse">
            <path d="M 0.2 0 L 0 0 0 0.2" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="0.01" />
          </pattern>
        </defs>
        <rect x="-2" y="-2" width="4" height="4" fill="url(#grid)" />

        {/* Center Origin Axes */}
        <line x1="-2" y1="0" x2="2" y2="0" stroke="rgba(255,255,255,0.15)" strokeWidth="0.01" />
        <line x1="0" y1="-2" x2="0" y2="2" stroke="rgba(255,255,255,0.15)" strokeWidth="0.01" />

        {/* Drawn Bézier Path */}
        {pathData && (
          <path
            d={pathData}
            fill="rgba(99, 102, 241, 0.15)"
            stroke="#6366f1"
            strokeWidth="0.03"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Node Anchors and Handles */}
        {nodes.map((node) => {
          const isSelected = selectedNodeId === node.id;
          return (
            <g key={node.id}>
              {/* Handle Out */}
              {node.handleOut && (
                <>
                  <line
                    x1={node.x}
                    y1={node.y}
                    x2={node.x + node.handleOut[0]}
                    y2={node.y + node.handleOut[1]}
                    stroke="#ec4899"
                    strokeWidth="0.015"
                  />
                  <circle
                    cx={node.x + node.handleOut[0]}
                    cy={node.y + node.handleOut[1]}
                    r="0.04"
                    fill="#ec4899"
                    className="cursor-pointer hover:scale-125"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      setDraggingHandle({ nodeId: node.id, type: 'out' });
                    }}
                  />
                </>
              )}

              {/* Handle In */}
              {node.handleIn && (
                <>
                  <line
                    x1={node.x}
                    y1={node.y}
                    x2={node.x + node.handleIn[0]}
                    y2={node.y + node.handleIn[1]}
                    stroke="#ec4899"
                    strokeWidth="0.015"
                  />
                  <circle
                    cx={node.x + node.handleIn[0]}
                    cy={node.y + node.handleIn[1]}
                    r="0.04"
                    fill="#ec4899"
                    className="cursor-pointer hover:scale-125"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      setDraggingHandle({ nodeId: node.id, type: 'in' });
                    }}
                  />
                </>
              )}

              {/* Center Anchor Point */}
              <circle
                cx={node.x}
                cy={node.y}
                r="0.05"
                fill={isSelected ? '#38bdf8' : '#ffffff'}
                stroke="#6366f1"
                strokeWidth="0.02"
                className="cursor-move hover:scale-125"
                onMouseDown={(e) => {
                  e.stopPropagation();
                  setSelectedNodeId(node.id);
                  setDraggingNodeId(node.id);
                }}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
};
