import {
  AtlasGroupOrder,
  AtlasSurfaceMode,
  CppSpriteSheetSpec,
  CppStyleSummary,
  getStyleGroupValue,
} from "@/lib/cpp-styles-types";
import { getBackendUrl } from "@/lib/backend-url-client";

export interface LayoutPoint {
  item: CppStyleSummary;
  x: number;
  y: number;
  z: number;
}

export interface ProjectedNode {
  item: CppStyleSummary;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  z: number;
  alpha: number;
}

export function getThumbSrc(item: CppStyleSummary): string {
  const base = getBackendUrl().replace(/\/$/, "");
  return `${base}${item.still_url}`;
}

export function buildSpatialLayout(
  items: CppStyleSummary[],
  surface: Exclude<AtlasSurfaceMode, "grid">,
  groupOrder: AtlasGroupOrder
): LayoutPoint[] {
  const n = Math.max(1, items.length);
  const useGlobe = surface === "globe" && n >= 24;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  const groups = new Map<string, number>();
  if (!useGlobe) {
    let idx = 0;
    for (const item of items) {
      const g =
        groupOrder === "number" || groupOrder === "name" || groupOrder === "shuffle"
          ? item.collection || "All"
          : getStyleGroupValue(item, groupOrder) || "Other";
      if (!groups.has(g)) groups.set(g, idx++);
    }
  }
  const groupCount = Math.max(1, groups.size);

  return items.map((item, i) => {
    if (useGlobe) {
      const y = 1 - (i / Math.max(1, n - 1)) * 2;
      const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;
      return {
        item,
        x: Math.cos(theta) * radiusAtY,
        y,
        z: Math.sin(theta) * radiusAtY,
      };
    }
    if (surface === "bubbles" && groupCount > 1) {
      const gKey =
        groupOrder === "number" || groupOrder === "name" || groupOrder === "shuffle"
          ? item.collection || "All"
          : getStyleGroupValue(item, groupOrder) || "Other";
      const gIdx = groups.get(gKey) ?? 0;
      const angle = (gIdx / groupCount) * Math.PI * 2;
      const cx = Math.cos(angle) * 0.56;
      const cy = Math.sin(angle) * 0.56;
      const subA = i * goldenAngle;
      const subR = 0.08 * Math.sqrt((i % 37) + 1);
      return { item, x: cx + Math.cos(subA) * subR, y: cy + Math.sin(subA) * subR * 0.85, z: 0 };
    }
    const r = 0.92 * Math.sqrt((i + 0.5) / n);
    const a = i * goldenAngle;
    return { item, x: Math.cos(a) * r * 1.35, y: Math.sin(a) * r * 0.85, z: 0 };
  });
}

export interface CanvasViewState {
  yaw: number;
  pitch: number;
  panX: number;
  panY: number;
  vy: number;
  vp: number;
  dragging: boolean;
}

export function renderSpatialFrame(
  ctx: CanvasRenderingContext2D,
  cw: number,
  ch: number,
  now: number,
  dt: number,
  surface: Exclude<AtlasSurfaceMode, "grid">,
  layoutPoints: LayoutPoint[],
  st: CanvasViewState,
  motionEnabled: boolean,
  zoom: number,
  spriteImg: HTMLImageElement | null,
  spriteSpec: CppSpriteSheetSpec | null,
  bookmarkSet: Set<number>
): ProjectedNode[] {
  const useGlobe = surface === "globe" && layoutPoints.length >= 24;
  if (!st.dragging) {
    st.yaw += st.vy + (motionEnabled && useGlobe ? dt * 0.095 : 0);
    st.pitch = Math.max(-1.05, Math.min(1.05, st.pitch + st.vp));
    st.vy *= 0.92;
    st.vp *= 0.92;
  }

  const cx = cw * 0.5 + st.panX;
  const cy = ch * 0.5 + st.panY;
  const radius = Math.min(cw, ch) * (useGlobe ? 0.36 : 0.42) * zoom;
  const cosY = Math.cos(st.yaw);
  const sinY = Math.sin(st.yaw);
  const cosP = Math.cos(st.pitch);
  const sinP = Math.sin(st.pitch);

  const list: ProjectedNode[] = [];
  const baseTileW = useGlobe
    ? Math.max(38, Math.min(92, ((radius * 2.2) / Math.sqrt(Math.max(12, layoutPoints.length))) * 2.35))
    : Math.max(48, Math.min(110, ((Math.min(cw, ch) * zoom) / Math.sqrt(Math.max(9, layoutPoints.length))) * 1.45));

  for (const pt of layoutPoints) {
    if (useGlobe) {
      const rx = pt.x * cosY - pt.z * sinY;
      const rz1 = pt.x * sinY + pt.z * cosY;
      const ry = pt.y * cosP - rz1 * sinP;
      const rz = pt.y * sinP + rz1 * cosP;
      const depth = 2.4 / (2.4 - rz * 0.72);
      const sx = cx + rx * radius * depth;
      const sy = cy + ry * radius * depth;
      const scale = (0.58 + 0.55 * Math.max(0, rz + 1) * 0.5) * depth;
      const sw = baseTileW * scale;
      const sh = sw * (9 / 16);
      const alpha = rz < -0.25 ? Math.max(0.08, 0.28 + rz * 0.25) : Math.min(1, 0.45 + (rz + 0.25) * 0.65);
      list.push({ item: pt.item, sx, sy, sw, sh, z: rz, alpha });
    } else {
      const floatX = motionEnabled ? Math.sin(now * 0.0005 + pt.item.number) * 3 : 0;
      const floatY = motionEnabled ? Math.cos(now * 0.00045 + pt.item.number * 0.7) * 3 : 0;
      const sx = cx + pt.x * radius + floatX;
      const sy = cy + pt.y * radius + floatY;
      const dist = Math.hypot((sx - cw * 0.5) / Math.max(1, cw * 0.6), (sy - ch * 0.5) / Math.max(1, ch * 0.6));
      const curve = 1 / Math.sqrt(1 + dist * dist * 0.45);
      const sw = baseTileW * curve;
      const sh = sw * (9 / 16);
      list.push({ item: pt.item, sx, sy, sw, sh, z: curve, alpha: 0.96 });
    }
  }

  list.sort((a, b) => a.z - b.z);
  for (const node of list) {
    if (
      node.sx + node.sw * 0.5 < -40 ||
      node.sx - node.sw * 0.5 > cw + 40 ||
      node.sy + node.sh * 0.5 < -40 ||
      node.sy - node.sh * 0.5 > ch + 40
    ) {
      continue;
    }
    const x0 = node.sx - node.sw * 0.5;
    const y0 = node.sy - node.sh * 0.5;
    const r = Math.min(7, node.sw * 0.1);
    ctx.save();
    ctx.globalAlpha = node.alpha;
    ctx.beginPath();
    ctx.roundRect(x0, y0, node.sw, node.sh, r);
    ctx.clip();

    if (spriteImg && spriteSpec && spriteImg.complete && spriteImg.naturalWidth > 0 && node.item.number >= 1) {
      const idx = node.item.number - 1;
      const col = idx % spriteSpec.cols;
      const row = Math.floor(idx / spriteSpec.cols);
      ctx.drawImage(
        spriteImg,
        col * spriteSpec.tile_w,
        row * spriteSpec.tile_h,
        spriteSpec.tile_w,
        spriteSpec.tile_h,
        x0,
        y0,
        node.sw,
        node.sh
      );
    } else {
      ctx.fillStyle = node.item.palette[0] ?? "#1b1b20";
      ctx.fillRect(x0, y0, node.sw, node.sh);
      ctx.fillStyle = node.item.palette[2] ?? "#ffdb86";
      ctx.globalAlpha = node.alpha * 0.35;
      ctx.fillRect(x0, y0 + node.sh * 0.72, node.sw, node.sh * 0.28);
    }
    ctx.restore();

    if (bookmarkSet.has(node.item.number)) {
      ctx.save();
      ctx.strokeStyle = "#ffdb86";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x0, y0, node.sw, node.sh, r);
      ctx.stroke();
      ctx.restore();
    }
  }
  return list;
}
