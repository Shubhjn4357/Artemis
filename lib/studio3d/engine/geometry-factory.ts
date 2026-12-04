import * as THREE from 'three';
import { Font, FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { GeometryParams, GeometryType } from './types';
import { VectorMeshBuilder } from './vector-mesh';
import fontData from './fonts/helvetiker.json';

let cachedFont: Font | null = null;

function getCachedFont(): Font {
  if (!cachedFont) {
    cachedFont = new FontLoader().parse(fontData);
  }
  return cachedFont;
}

class HelixCurve extends THREE.Curve<THREE.Vector3> {
  constructor(
    public radius: number = 0.6,
    public height: number = 1.6,
    public turns: number = 3
  ) {
    super();
  }
  public getPoint(t: number, optionalTarget = new THREE.Vector3()): THREE.Vector3 {
    const angle = 2 * Math.PI * this.turns * t;
    const x = this.radius * Math.cos(angle);
    const z = this.radius * Math.sin(angle);
    const y = (t - 0.5) * this.height;
    return optionalTarget.set(x, y, z);
  }
}

/**
 * Factory for creating buffer geometries across standard primitives, vector extrusions, and 3D typography.
 */
export class GeometryFactory {
  /**
   * Instantiates a Three.js buffer geometry based on type and parameters
   */
  public static create(type: GeometryType, params: GeometryParams = {}): THREE.BufferGeometry {
    switch (type) {
      case 'box':
        return new THREE.BoxGeometry(
          params.width ?? 1,
          params.height ?? 1,
          params.depth ?? 1
        );
      case 'sphere':
        return new THREE.SphereGeometry(
          params.radius ?? 0.75,
          params.radialSegments ?? 32,
          params.heightSegments ?? 24
        );
      case 'cylinder':
        return new THREE.CylinderGeometry(
          params.radius ?? 0.5,
          params.radius ?? 0.5,
          params.height ?? 1.5,
          params.radialSegments ?? 32
        );
      case 'torus':
        return new THREE.TorusGeometry(
          params.radius ?? 0.8,
          params.tubeRadius ?? 0.25,
          params.radialSegments ?? 24,
          params.heightSegments ?? 48
        );
      case 'cone':
        return new THREE.ConeGeometry(
          params.radius ?? 0.7,
          params.height ?? 1.4,
          params.radialSegments ?? 32
        );
      case 'helix': {
        const curve = new HelixCurve(
          params.radius ?? 0.6,
          params.height ?? 1.6,
          params.turns ?? 3
        );
        return new THREE.TubeGeometry(
          curve,
          params.tubularSegments ?? 64,
          params.tubeRadius ?? 0.08,
          params.radialSegments ?? 12,
          false
        );
      }
      case 'pyramid':
        return new THREE.ConeGeometry(
          params.radius ?? 0.8,
          params.height ?? 1.4,
          4
        );
      case 'icosahedron':
        return new THREE.IcosahedronGeometry(
          params.radius ?? 0.8,
          params.detail ?? 0
        );
      case 'dodecahedron':
        return new THREE.DodecahedronGeometry(
          params.radius ?? 0.8,
          params.detail ?? 0
        );
      case 'torus-knot':
        return new THREE.TorusKnotGeometry(
          params.radius ?? 0.7,
          params.tubeRadius ?? 0.2,
          params.tubularSegments ?? 64,
          params.radialSegments ?? 16,
          params.p ?? 2,
          params.q ?? 3
        );
      case 'plane':
        return new THREE.PlaneGeometry(
          params.width ?? 2,
          params.height ?? 2
        );
      case 'text-3d': {
        const font = getCachedFont();
        let textStr = params.text || 'Studio 3D';
        if (params.textCase === 'uppercase') {
          textStr = textStr.toUpperCase();
        } else if (params.textCase === 'lowercase') {
          textStr = textStr.toLowerCase();
        } else if (params.textCase === 'capitalize') {
          textStr = textStr.replace(/\b\w/g, (c) => c.toUpperCase());
        }

        const textSize = params.fontSize ? params.fontSize * 0.05 : (params.size ?? 0.7);
        const depth = Math.max(0.001, params.depth ?? 0.2);
        const bevelEnabled = depth > 0.02 ? (params.bevelEnabled ?? true) : false;

        const textGeom = new TextGeometry(textStr, {
          font,
          size: textSize,
          depth,
          curveSegments: params.curveSegments ?? 6,
          bevelEnabled,
          bevelThickness: bevelEnabled ? (params.bevelThickness ?? 0.03) : 0,
          bevelSize: bevelEnabled ? (params.bevelSize ?? 0.02) : 0,
          bevelOffset: 0,
          bevelSegments: params.bevelSegments ?? 2,
        });

        textGeom.computeBoundingBox();
        const bbox = textGeom.boundingBox;
        if (bbox) {
          let transX = -(bbox.max.x + bbox.min.x) / 2;
          let transY = -(bbox.max.y + bbox.min.y) / 2;
          const transZ = -(bbox.max.z + bbox.min.z) / 2;

          if (params.textAlign === 'left') {
            transX = -bbox.min.x;
          } else if (params.textAlign === 'right') {
            transX = -bbox.max.x;
          }

          if (params.textVerticalAlign === 'top') {
            transY = -bbox.max.y;
          } else if (params.textVerticalAlign === 'bottom') {
            transY = -bbox.min.y;
          }

          textGeom.translate(transX, transY, transZ);
        }

        textGeom.computeVertexNormals();
        return textGeom;
      }
      case 'vector-shape':
      case 'svg-extrusion':
        return VectorMeshBuilder.createGeometry(
          params.vectorConfig ?? {
            shapeType: 'star',
            depth: 0.3,
            bevelEnabled: true,
            bevelThickness: 0.04,
            bevelSize: 0.03,
            bevelSegments: 3,
            curveSegments: 12,
          }
        );
      case 'group':
        return new THREE.BufferGeometry();
      default:
        return new THREE.BoxGeometry(1, 1, 1);
    }
  }
}
