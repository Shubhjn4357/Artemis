/**
 * Centralized Rational-Timebase Keyframe & Interpolation Engine.
 * Supports: linear, ease_in, ease_out, ease_in_out, cubic_bezier, step, hold, spring.
 * 100% deterministic and stateless for arbitrary frame seeking and parallel export.
 */
window.AnimCore = (function () {
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function solveCubicBezier(x, x1, y1, x2, y2) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 6; i++) {
      const mt = 1 - t;
      const bx = 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t - x;
      const dx = 3 * mt * mt * x1 + 6 * mt * t * (x2 - x1) + 3 * t * t * (1 - x2);
      if (Math.abs(dx) < 1e-6) break;
      t = clamp01(t - bx / dx);
    }
    const mt = 1 - t;
    return 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t;
  }

  function evalEasing(mode, u, params) {
    u = clamp01(u);
    switch (mode) {
      case "linear": return u;
      case "ease_in": return u * u * u;
      case "ease_out": return 1 - Math.pow(1 - u, 3);
      case "ease_in_out": return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      case "cubic_bezier": {
        const p = params || [0.42, 0, 0.58, 1];
        return solveCubicBezier(u, p[0], p[1], p[2], p[3]);
      }
      case "step": return u >= 1 ? 1 : 0;
      case "hold": return 0;
      case "spring": {
        const damping = (params && params.damping) || 0.72;
        const freq = (params && params.frequency) || 2.8;
        const omega = freq * Math.PI * 2;
        const env = Math.exp(-damping * omega * u);
        return clamp01(1 - env * (Math.cos(omega * u) + (damping / Math.sqrt(Math.max(0.05, 1 - damping * damping))) * Math.sin(omega * u)));
      }
      default: return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    }
  }

  function interpolateValue(a, b, alpha) {
    if (Array.isArray(a) && Array.isArray(b)) {
      return a.map((v, i) => lerp(v, b[i] ?? v, alpha));
    }
    return lerp(a, b, alpha);
  }

  /**
   * Evaluates a sorted array of keyframes: [{t, v, interp, params}]
   */
  function evaluateKeyframes(keyframes, timeSec) {
    if (!keyframes || keyframes.length === 0) return 0;
    if (keyframes.length === 1 || timeSec <= keyframes[0].t) return keyframes[0].v;
    const last = keyframes[keyframes.length - 1];
    if (timeSec >= last.t) return last.v;

    for (let i = 0; i < keyframes.length - 1; i++) {
      const k0 = keyframes[i];
      const k1 = keyframes[i + 1];
      if (timeSec >= k0.t && timeSec <= k1.t) {
        const span = k1.t - k0.t;
        if (span <= 1e-6) return k1.v;
        const u = (timeSec - k0.t) / span;
        const mode = k0.outInterp || k0.interp || "ease_in_out";
        const alpha = evalEasing(mode, u, k0.params);
        return interpolateValue(k0.v, k1.v, alpha);
      }
    }
    return last.v;
  }

  function frameToExactTime(frameIndex, fps) {
    return frameIndex / Math.max(1, fps);
  }

  // Animation Style Presets
  const PRESETS = {
    cinematic: { camInterp: "ease_in_out", bezier: [0.33, 0.0, 0.25, 1.0], breathAmp: 0.014 },
    organic: { camInterp: "ease_in_out", bezier: [0.45, 0.05, 0.35, 1.0], breathAmp: 0.020 },
    dynamic: { camInterp: "spring", damping: 0.78, frequency: 2.2, breathAmp: 0.018 },
    clean: { camInterp: "ease_out", bezier: [0.22, 1.0, 0.36, 1.0], breathAmp: 0.008 },
    minimal: { camInterp: "linear", breathAmp: 0.004 },
  };

  return { clamp01, lerp, evalEasing, evaluateKeyframes, frameToExactTime, PRESETS };
})();
