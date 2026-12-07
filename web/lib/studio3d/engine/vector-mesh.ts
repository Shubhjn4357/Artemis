import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { Vec2, VectorExtrudeConfig, VectorNode } from './types';
import { VectorShapes } from './vector';

/**
 * Converts 2D vector shapes, Bézier curves, and SVG paths into real-time 3D extruded meshes.
 */
export class VectorMeshBuilder {
  /**
   * Generates a THREE.Shape from a series of 2D coordinate points
   */
  public static pointsToShape(points: Vec2[]): THREE.Shape {
    const shape = new THREE.Shape();
    if (points.length === 0) return shape;

    shape.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
      shape.lineTo(points[i][0], points[i][1]);
    }
    shape.closePath();
    return shape;
  }

  /**
   * Generates a THREE.Shape from Bézier path nodes with cubic control handles.
   */
  public static nodesToShape(nodes: VectorNode[], closed = true): THREE.Shape {
    const shape = new THREE.Shape();
    if (!nodes || nodes.length === 0) return shape;

    shape.moveTo(nodes[0].x, nodes[0].y);

    for (let i = 0; i < nodes.length - 1; i++) {
      const current = nodes[i];
      const next = nodes[i + 1];

      const cp1X = current.handleOut ? current.x + current.handleOut[0] : current.x;
      const cp1Y = current.handleOut ? current.y + current.handleOut[1] : current.y;
      const cp2X = next.handleIn ? next.x + next.handleIn[0] : next.x;
      const cp2Y = next.handleIn ? next.y + next.handleIn[1] : next.y;

      if (current.handleOut || next.handleIn) {
        shape.bezierCurveTo(cp1X, cp1Y, cp2X, cp2Y, next.x, next.y);
      } else {
        shape.lineTo(next.x, next.y);
      }
    }

    if (closed && nodes.length > 2) {
      const last = nodes[nodes.length - 1];
      const first = nodes[0];
      const cp1X = last.handleOut ? last.x + last.handleOut[0] : last.x;
      const cp1Y = last.handleOut ? last.y + last.handleOut[1] : last.y;
      const cp2X = first.handleIn ? first.x + first.handleIn[0] : first.x;
      const cp2Y = first.handleIn ? first.y + first.handleIn[1] : first.y;

      if (last.handleOut || first.handleIn) {
        shape.bezierCurveTo(cp1X, cp1Y, cp2X, cp2Y, first.x, first.y);
      } else {
        shape.closePath();
      }
    }

    return shape;
  }

  /**
   * Serializes vector nodes into a standard SVG path data string.
   */
  public static nodesToSvgPath(nodes: VectorNode[], closed = true): string {
    if (!nodes || nodes.length === 0) return '';
    let d = `M ${nodes[0].x.toFixed(2)} ${nodes[0].y.toFixed(2)}`;

    for (let i = 0; i < nodes.length - 1; i++) {
      const curr = nodes[i];
      const next = nodes[i + 1];
      if (curr.handleOut || next.handleIn) {
        const c1x = (curr.handleOut ? curr.x + curr.handleOut[0] : curr.x).toFixed(2);
        const c1y = (curr.handleOut ? curr.y + curr.handleOut[1] : curr.y).toFixed(2);
        const c2x = (next.handleIn ? next.x + next.handleIn[0] : next.x).toFixed(2);
        const c2y = (next.handleIn ? next.y + next.handleIn[1] : next.y).toFixed(2);
        d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${next.x.toFixed(2)} ${next.y.toFixed(2)}`;
      } else {
        d += ` L ${next.x.toFixed(2)} ${next.y.toFixed(2)}`;
      }
    }

    if (closed) d += ' Z';
    return d;
  }

  /**
   * Converts 2D point array into editable VectorNode structure.
   */
  public static pointsToNodes(points: Vec2[]): VectorNode[] {
    return points.map(([x, y], idx) => ({
      id: `node_${idx}_${Math.random().toString(36).substring(2, 6)}`,
      x,
      y,
      type: 'corner',
    }));
  }

  /**
   * Parses an SVG path string or SVG XML snippet into THREE.Shape list
   */
  public static svgToShapes(svgInput: string): THREE.Shape[] {
    const loader = new SVGLoader();
    const cleanSvg = svgInput.trim().startsWith('<svg')
      ? svgInput
      : `<svg xmlns="http://www.w3.org/2000/svg"><path d="${svgInput}" /></svg>`;

    try {
      const parsed = loader.parse(cleanSvg);
      const shapes: THREE.Shape[] = [];
      for (const path of parsed.paths) {
        shapes.push(...SVGLoader.createShapes(path));
      }
      return shapes;
    } catch {
      return [this.pointsToShape(VectorShapes.star())];
    }
  }

  /**
   * Builds an ExtrudeGeometry based on VectorExtrudeConfig
   */
  public static createGeometry(config: VectorExtrudeConfig): THREE.BufferGeometry {
    let shapes: THREE.Shape[] = [];

    if (config.nodes && config.nodes.length > 2) {
      shapes = [this.nodesToShape(config.nodes, config.closed ?? true)];
    } else if (config.svgPath) {
      shapes = this.svgToShapes(config.svgPath);
    } else if (config.points && config.points.length > 2) {
      shapes = [this.pointsToShape(config.points)];
    } else {
      const preset = config.shapeType || 'star';
      let pts: Vec2[];
      switch (preset) {
        case 'heart':
          pts = VectorShapes.heart();
          break;
        case 'gear':
          pts = VectorShapes.gear();
          break;
        case 'polygon':
          pts = VectorShapes.polygon(5, 1);
          break;
        case 'triangle':
          pts = VectorShapes.polygon(3, 1);
          break;
        case 'ellipse':
          pts = VectorShapes.polygon(32, 1);
          break;
        case 'lightning':
          pts = VectorShapes.lightning();
          break;
        case 'star':
        default:
          pts = VectorShapes.star(5, 1, 0.5);
          break;
      }
      shapes = [this.pointsToShape(pts)];
    }

    if (shapes.length === 0) {
      return new THREE.BoxGeometry(1, 1, 1);
    }

    const extrudeSettings: THREE.ExtrudeGeometryOptions = {
      depth: config.depth ?? 0.35,
      bevelEnabled: config.bevelEnabled ?? true,
      bevelThickness: config.bevelThickness ?? 0.05,
      bevelSize: config.bevelSize ?? 0.04,
      bevelSegments: config.bevelSegments ?? 3,
      curveSegments: config.curveSegments ?? 12,
    };

    const geometry = new THREE.ExtrudeGeometry(shapes, extrudeSettings);
    geometry.center();
    geometry.computeVertexNormals();
    return geometry;
  }
}
