"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bookmark } from "lucide-react";
import {
  AtlasGroupOrder,
  AtlasSurfaceMode,
  CppStyleSummary,
  formatStyleNumber,
} from "@/lib/cpp-styles-types";
import {
  ProjectedNode,
  buildSpatialLayout,
  getThumbSrc,
  renderSpatialFrame,
} from "./atlas-layout-math";

interface AtlasSpatialCanvasProps {
  items: CppStyleSummary[];
  surface: Exclude<AtlasSurfaceMode, "grid">;
  groupOrder: AtlasGroupOrder;
  motionEnabled: boolean;
  zoom: number;
  resetSignal: number;
  bookmarkSet: Set<number>;
  onToggleBookmark: (num: number) => void;
  onSelectStyle: (style: CppStyleSummary) => void;
  onZoomChange: (next: number) => void;
}

export function AtlasSpatialCanvas({
  items,
  surface,
  groupOrder,
  motionEnabled,
  zoom,
  resetSignal,
  bookmarkSet,
  onToggleBookmark,
  onSelectStyle,
  onZoomChange,
}: AtlasSpatialCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imagesRef = useRef<Map<number, HTMLImageElement>>(new Map());
  const projectedRef = useRef<ProjectedNode[]>([]);

  const [hovered, setHovered] = useState<{ item: CppStyleSummary; x: number; y: number; w: number } | null>(null);

  const viewRef = useRef({
    yaw: 0.4,
    pitch: 0.12,
    panX: 0,
    panY: 0,
    vy: 0,
    vp: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    dragDist: 0,
  });

  useEffect(() => {
    viewRef.current.panX = 0;
    viewRef.current.panY = 0;
    viewRef.current.pitch = 0.12;
  }, [resetSignal, surface]);

  const layoutPoints = useMemo(
    () => buildSpatialLayout(items, surface, groupOrder),
    [items, surface, groupOrder]
  );

  useEffect(() => {
    const cache = imagesRef.current;
    let cancelled = false;
    // Load middle-of-sphere / visible equator styles first so the front globe populates immediately
    const prioritized = [...items].sort((a, b) => Math.abs(a.number - 315) - Math.abs(b.number - 315));
    let idx = 0;
    const batchSize = 20;

    const loadNext = () => {
      if (cancelled || idx >= prioritized.length) return;
      const end = Math.min(prioritized.length, idx + batchSize);
      for (let i = idx; i < end; i++) {
        const item = prioritized[i];
        if (!cache.has(item.number)) {
          const img = new Image();
          img.decoding = "async";
          img.src = getThumbSrc(item);
          cache.set(item.number, img);
        }
      }
      idx = end;
      if (idx < prioritized.length) window.setTimeout(loadNext, 75);
    };
    loadNext();
    return () => {
      cancelled = true;
    };
  }, [items]);

  const hitTest = useCallback((clientX: number, clientY: number): ProjectedNode | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const list = projectedRef.current;
    for (let i = list.length - 1; i >= 0; i--) {
      const node = list[i];
      if (
        node.alpha > 0.2 &&
        x >= node.sx - node.sw * 0.5 &&
        x <= node.sx + node.sw * 0.5 &&
        y >= node.sy - node.sh * 0.5 &&
        y <= node.sy + node.sh * 0.5
      ) {
        return node;
      }
    }
    return null;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let lastTs = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      if (cw > 0 && ch > 0) {
        if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
          canvas.width = Math.round(cw * dpr);
          canvas.height = Math.round(ch * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, cw, ch);
        projectedRef.current = renderSpatialFrame(
          ctx,
          cw,
          ch,
          now,
          dt,
          surface,
          layoutPoints,
          viewRef.current,
          motionEnabled,
          zoom,
          imagesRef.current,
          bookmarkSet
        );
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [layoutPoints, surface, motionEnabled, zoom, bookmarkSet]);

  return (
    <div className="atlas-stage-vignette relative h-dvh w-full overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        tabIndex={0}
        aria-label="Interactive C++ 3D Styles Atlas Canvas. Drag to rotate or explore, scroll to zoom, click any style to open."
        className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          viewRef.current.dragging = true;
          viewRef.current.lastX = e.clientX;
          viewRef.current.lastY = e.clientY;
          viewRef.current.dragDist = 0;
        }}
        onPointerMove={(e) => {
          const st = viewRef.current;
          if (st.dragging) {
            const dx = e.clientX - st.lastX;
            const dy = e.clientY - st.lastY;
            st.lastX = e.clientX;
            st.lastY = e.clientY;
            st.dragDist += Math.hypot(dx, dy);
            if (surface === "globe" && items.length >= 24) {
              st.yaw += dx * 0.0052;
              st.pitch = Math.max(-1.05, Math.min(1.05, st.pitch + dy * 0.0045));
              st.vy = dx * 0.003;
              st.vp = dy * 0.0025;
            } else {
              st.panX += dx;
              st.panY += dy;
            }
            if (st.dragDist > 8) setHovered(null);
            return;
          }
          const hit = hitTest(e.clientX, e.clientY);
          if (hit) {
            setHovered({ item: hit.item, x: hit.sx, y: hit.sy, w: Math.max(hit.sw * 1.45, 172) });
          } else if (hovered) {
            setHovered(null);
          }
        }}
        onPointerUp={(e) => {
          const st = viewRef.current;
          const wasClick = st.dragDist < 7;
          st.dragging = false;
          if (wasClick) {
            const hit = hitTest(e.clientX, e.clientY);
            if (hit) onSelectStyle(hit.item);
          }
        }}
        onPointerLeave={() => {
          viewRef.current.dragging = false;
          setHovered(null);
        }}
        onWheel={(e) => {
          const next = Math.max(0.65, Math.min(2.6, zoom * (e.deltaY < 0 ? 1.09 : 0.91)));
          onZoomChange(next);
        }}
      />

      {hovered && (
        <div
          className="pointer-events-none fixed z-20 -translate-x-1/2 -translate-y-1/2 transition-transform duration-150"
          style={{ left: hovered.x, top: hovered.y, width: hovered.w }}
        >
          <div className="pointer-events-auto relative overflow-hidden rounded-xl border border-white/25 bg-[#111114] shadow-[0_18px_50px_rgba(0,0,0,0.8)]">
            <button
              type="button"
              onClick={() => onSelectStyle(hovered.item)}
              className="block aspect-video w-full overflow-hidden focus:outline-none"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={getThumbSrc(hovered.item)} alt={hovered.item.name} className="h-full w-full object-cover" />
            </button>
            <button
              type="button"
              aria-label={bookmarkSet.has(hovered.item.number) ? "Remove bookmark" : "Bookmark style"}
              aria-pressed={bookmarkSet.has(hovered.item.number)}
              onClick={(e) => {
                e.stopPropagation();
                onToggleBookmark(hovered.item.number);
              }}
              className={`absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-black/65 transition ${
                bookmarkSet.has(hovered.item.number) ? "text-[#ffdb86]" : "text-white hover:text-[#ffdb86]"
              }`}
            >
              <Bookmark className={`h-4 w-4 ${bookmarkSet.has(hovered.item.number) ? "fill-current" : ""}`} />
            </button>
          </div>
          <div className="mt-1.5 flex items-baseline justify-center gap-1.5 whitespace-nowrap text-center text-[13px] font-medium text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
            <span className="text-[11px] font-normal text-[#ffdb86]">{formatStyleNumber(hovered.item.number)}</span>
            <span>{hovered.item.name}</span>
          </div>
        </div>
      )}

      <div className="pointer-events-none fixed bottom-24 left-1/2 z-10 -translate-x-1/2 rounded-full bg-[#0d0d10]/70 px-3.5 py-1.5 text-xs text-[#eeede7]/85 backdrop-blur-md">
        {surface === "globe" && items.length >= 24 ? "Drag to rotate" : "Drag to explore"} · Scroll to zoom · Click any tile to direct
      </div>
    </div>
  );
}
