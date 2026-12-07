import * as THREE from 'three';
import { TexturePatternType } from './types';

interface ProceduralTextureOptions {
  pattern: TexturePatternType;
  colors?: string[];
  angle?: number;
  scale?: number;
}

/**
 * Procedural texture generator for linear/radial gradients, checkerboards, grids, noise, and patterns.
 */
export class ProceduralTextureGenerator {
  private static cache = new Map<string, THREE.CanvasTexture>();

  /**
   * Generates or retrieves a cached CanvasTexture matching the specified procedural pattern.
   */
  public static getTexture(options: ProceduralTextureOptions): THREE.CanvasTexture | null {
    if (options.pattern === 'none') return null;

    const colors = options.colors && options.colors.length > 0 ? options.colors : ['#6366f1', '#ec4899'];
    const angle = options.angle ?? 45;
    const scale = options.scale ?? 2;
    const key = `${options.pattern}_${colors.join('-')}_${angle}_${scale}`;

    const existing = this.cache.get(key);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    switch (options.pattern) {
      case 'linear-gradient':
        this.renderLinearGradient(ctx, canvas.width, canvas.height, colors, angle);
        break;
      case 'radial-gradient':
        this.renderRadialGradient(ctx, canvas.width, canvas.height, colors);
        break;
      case 'checker':
        this.renderChecker(ctx, canvas.width, canvas.height, colors, scale);
        break;
      case 'noise':
        this.renderNoise(ctx, canvas.width, canvas.height, colors);
        break;
      case 'grid':
        this.renderGrid(ctx, canvas.width, canvas.height, colors, scale);
        break;
      case 'dots':
        this.renderDots(ctx, canvas.width, canvas.height, colors, scale);
        break;
      case 'stripes':
        this.renderStripes(ctx, canvas.width, canvas.height, colors, scale, angle);
        break;
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.needsUpdate = true;
    this.cache.set(key, texture);
    return texture;
  }

  private static renderLinearGradient(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    colors: string[],
    angle: number
  ): void {
    const rad = (angle * Math.PI) / 180;
    const x0 = w / 2 - (Math.cos(rad) * w) / 2;
    const y0 = h / 2 - (Math.sin(rad) * h) / 2;
    const x1 = w / 2 + (Math.cos(rad) * w) / 2;
    const y1 = h / 2 + (Math.sin(rad) * h) / 2;

    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    colors.forEach((col, idx) => {
      grad.addColorStop(idx / (colors.length - 1 || 1), col);
    });

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  private static renderRadialGradient(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    colors: string[],
  ): void {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
    colors.forEach((col, idx) => {
      grad.addColorStop(idx / (colors.length - 1 || 1), col);
    });

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  private static renderChecker(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    colors: string[],
    scale: number
  ): void {
    const colorA = colors[0] || '#ffffff';
    const colorB = colors[1] || '#111827';
    const tiles = Math.max(2, Math.round(scale * 4));
    const size = w / tiles;

    for (let x = 0; x < tiles; x++) {
      for (let y = 0; y < tiles; y++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? colorA : colorB;
        ctx.fillRect(x * size, y * size, size, size);
      }
    }
  }

  private static renderNoise(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    colors: string[]
  ): void {
    const imgData = ctx.createImageData(w, h);
    const data = imgData.data;
    const colA = new THREE.Color(colors[0] || '#6366f1');
    const colB = new THREE.Color(colors[1] || '#0f172a');

    for (let i = 0; i < data.length; i += 4) {
      const v = Math.random();
      data[i] = Math.round((colA.r * v + colB.r * (1 - v)) * 255);
      data[i + 1] = Math.round((colA.g * v + colB.g * (1 - v)) * 255);
      data[i + 2] = Math.round((colA.b * v + colB.b * (1 - v)) * 255);
      data[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  private static renderGrid(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    colors: string[],
    scale: number
  ): void {
    ctx.fillStyle = colors[1] || '#0f172a';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = colors[0] || '#38bdf8';
    ctx.lineWidth = 4;
    const step = w / Math.max(2, Math.round(scale * 4));

    for (let x = 0; x <= w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }

  private static renderDots(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    colors: string[],
    scale: number
  ): void {
    ctx.fillStyle = colors[1] || '#1e1e24';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = colors[0] || '#f43f5e';
    const step = w / Math.max(2, Math.round(scale * 4));
    const radius = step * 0.25;

    for (let x = step / 2; x < w; x += step) {
      for (let y = step / 2; y < h; y += step) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private static renderStripes(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    colors: string[],
    scale: number,
    angle: number
  ): void {
    ctx.fillStyle = colors[1] || '#111827';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate((angle * Math.PI) / 180);
    ctx.translate(-w, -h);

    ctx.fillStyle = colors[0] || '#fbbf24';
    const stripeWidth = (w / Math.max(2, Math.round(scale * 4))) * 0.5;
    for (let x = 0; x < w * 2; x += stripeWidth * 2) {
      ctx.fillRect(x, 0, stripeWidth, h * 2);
    }
    ctx.restore();
  }

  public static clearCache(): void {
    for (const tex of this.cache.values()) {
      tex.dispose();
    }
    this.cache.clear();
  }
}
