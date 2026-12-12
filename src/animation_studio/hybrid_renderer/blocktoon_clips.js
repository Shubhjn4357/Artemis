/**
 * BLOCKTOON STORYTIME 3D — 28+ Reusable Skeletal Animation Clips,
 * 9-Viseme Facial/Lip-Sync Controller, and 13 Native Vertical 9:16 Camera Presets.
 */
window.BlocktoonClips = (function () {
  const CLIP_LIST = [
    "idle", "walk", "run", "jump", "stop", "turn", "sit", "stand", "fall",
    "walk_toward", "walk_away", "point", "wave", "gesture", "arms_crossed",
    "shrug", "head_tilt", "look_around", "write", "nod", "shake_head", "hands_on_hips",
    "face_cover", "think", "happy", "sad", "angry", "surprised", "confused", "scared"
  ];

  // 9 Viseme Mouth Shapes: [scaleX, scaleY, posY_offset]
  const VISEMES = {
    Neutral: [1.0, 1.0, 0.0],
    A:       [1.25, 3.2, -0.015],
    E:       [1.45, 1.8, -0.005],
    I:       [1.35, 1.4, -0.004],
    O:       [0.82, 2.8, -0.012],
    U:       [0.65, 2.2, -0.010],
    MBP:     [1.15, 0.45, 0.004],
    FV:      [1.20, 0.85, 0.002],
    L:       [1.10, 1.9, -0.008],
  };

  // 13 Native Vertical 9:16 Camera Shot Presets (tight framing to eliminate empty space)
  const CAMERA_PRESETS = {
    extreme_close_up: { offset: [0.18, 1.32, 1.95], lookOffset: [0, 1.15, 0], fov: 36 },
    close_up:         { offset: [0.28, 1.24, 2.25], lookOffset: [0, 1.05, 0], fov: 38 },
    medium_close_up:  { offset: [0.36, 1.18, 2.65], lookOffset: [0, 0.98, 0], fov: 39 },
    medium:           { offset: [0.42, 1.12, 3.05], lookOffset: [0, 0.92, 0], fov: 40 },
    full_body:        { offset: [0.20, 1.08, 3.45], lookOffset: [0, 0.88, 0], fov: 41 },
    wide:             { offset: [0.35, 1.35, 4.10], lookOffset: [0, 0.92, 0], fov: 43 },
    establishing:     { offset: [-1.2, 2.10, 5.20], lookOffset: [0, 0.95, -1.0], fov: 45 },
    over_shoulder:    { offset: [-0.65, 1.30, 2.10], lookOffset: [0.2, 1.05, -0.8], fov: 40 },
    two_shot:         { offset: [0.0, 1.15, 4.65], lookOffset: [0, 0.92, 0], fov: 44 },
    low_angle:        { offset: [0.35, 0.60, 2.55], lookOffset: [0, 1.08, 0], fov: 41 },
    high_angle:       { offset: [0.4, 2.55, 2.80], lookOffset: [0, 0.95, 0], fov: 42 },
    side_profile:     { offset: [2.8, 1.22, 0.10], lookOffset: [0, 1.10, 0], fov: 38 },
    pov:              { offset: [0.0, 1.35, 0.35], lookOffset: [0, 1.25, -3.5], fov: 50 },
  };

  function applyFacialAndViseme(rig, emotion, viseme, speechEnergy, t, isSpeaking) {
    // Periodic Natural Blinking
    const blinkCycle = (t * 0.85 + (rig.dna.id === "maya" ? 1.2 : 0)) % 3.4;
    const isBlink = blinkCycle > 3.24;

    // Eye Scaling & Brow Placement per Emotion
    let eyeScaleY = 1.0;
    let browY = 0.14;
    let browTilt = 0.0;
    let lookX = Math.sin(t * 0.9) * 0.012;
    let lookY = 0.0;

    if (emotion === "happy") { eyeScaleY = 1.10; browY = 0.155; browTilt = 0.08; }
    else if (emotion === "sad") { eyeScaleY = 0.88; browY = 0.125; browTilt = -0.22; lookY = -0.012; }
    else if (emotion === "angry") { eyeScaleY = 0.85; browY = 0.115; browTilt = 0.28; }
    else if (emotion === "surprised" || emotion === "scared") { eyeScaleY = 1.24; browY = 0.175; browTilt = -0.10; }
    else if (emotion === "confused") { eyeScaleY = 1.02; browY = 0.145; browTilt = 0.18; }

    // Clean 2D Character dynamic face texture redraw (HybridFX.drawFaceCanvas)
    if (rig.is2D && rig.faceCtx && window.HybridFX && window.HybridFX.drawFaceCanvas) {
      const faceMap = { happy: "smiling", sad: "sad", angry: "angry", surprised: "shocked", scared: "scared", confused: "confused" };
      const pal = rig.dna.palette || {};
      const mOpen = isSpeaking ? Math.min(1, 0.35 + 0.65 * speechEnergy) : (emotion === "surprised" ? 0.6 : 0);
      window.HybridFX.drawFaceCanvas(rig.faceCtx, {
        eye_iris: pal.iris || "#3B2214",
        hair: pal.hair || "#1C1917",
        blush: "#FB7185",
      }, { face: faceMap[emotion] || "neutral", blink: isBlink ? 1.0 : 0.0, lookX: lookX * 18, lookY: lookY * 18, mouthOpen: mOpen });
      rig.faceTex.needsUpdate = true;
      return;
    }

    rig.eyes.forEach((e, idx) => {
      e.lid.visible = isBlink;
      e.eyeGroup.scale.set(1.0, isBlink ? 0.15 : eyeScaleY, 1.0);
      e.pupilGroup.position.x = lookX;
      e.pupilGroup.position.y = lookY;
      const b = rig.brows[idx];
      const side = idx === 0 ? -1 : 1;
      b.position.y = browY;
      b.rotation.z = emotion === "confused" ? (idx === 0 ? 0.22 : -0.08) : side * browTilt;
    });

    // Phoneme/Viseme Mouth Animation (synced strictly to dialogue, never random during silence!)
    const vKey = isSpeaking ? (viseme || "A") : "Neutral";
    const v = VISEMES[vKey] || VISEMES.Neutral;
    const eMod = isSpeaking ? (0.45 + 0.55 * Math.min(1, speechEnergy)) : 1.0;
    rig.mouth.scale.set(
      isSpeaking ? v[0] : (emotion === "happy" ? 1.25 : emotion === "surprised" ? 0.9 : 1.0),
      isSpeaking ? Math.max(0.45, v[1] * eMod) : (emotion === "surprised" ? 2.4 : 1.0),
      1.0
    );
    rig.mouth.position.y = -0.122 + (isSpeaking ? v[2] * eMod : 0);
  }

  function applyClip(rig, clipName, p, t, speed = 1.0) {
    const C = window.AnimCore;
    const h = rig.hScale || 1.0;
    const baseHipY = 0.66 * h;

    // Reset clean neutral transforms
    rig.hips.position.set(0, baseHipY, 0);
    rig.hips.rotation.set(0, 0, 0);
    rig.hips.scale.set(1, 1, 1);
    rig.torso.rotation.set(0, 0, 0);
    rig.headPivot.rotation.set(0, 0, 0);
    rig.armL.shoulder.rotation.set(0, 0, 0.12);
    rig.armL.elbow.rotation.set(-0.15, 0, 0);
    rig.armR.shoulder.rotation.set(0, 0, -0.12);
    rig.armR.elbow.rotation.set(-0.15, 0, 0);
    rig.legL.hip.rotation.set(0, 0, 0);
    rig.legR.hip.rotation.set(0, 0, 0);

    const ts = t * speed;
    const breath = Math.sin(ts * 2.2) * 0.015;
    rig.hips.position.y += breath;

    switch (clipName) {
      case "walk":
      case "walk_toward":
      case "walk_away":
      case "run": {
        const isRun = clipName === "run";
        const freq = isRun ? 9.5 : 5.4;
        const amp = isRun ? 0.72 : 0.44;
        const s = Math.sin(ts * freq);
        rig.legL.hip.rotation.x = s * amp;
        rig.legR.hip.rotation.x = -s * amp;
        rig.armL.shoulder.rotation.x = -s * amp * 0.85;
        rig.armR.shoulder.rotation.x = s * amp * 0.85;
        rig.hips.position.y += Math.abs(Math.cos(ts * freq)) * (isRun ? 0.08 : 0.035);
        rig.torso.rotation.y = -s * 0.08;
        break;
      }
      case "jump": {
        const j = Math.sin(C.clamp01(p) * Math.PI);
        rig.hips.position.y += j * 0.55;
        rig.armL.shoulder.rotation.z = 0.15 + j * 1.6;
        rig.armR.shoulder.rotation.z = -0.15 - j * 1.6;
        break;
      }
      case "sit": {
        rig.hips.position.y = 0.44 * h;
        rig.legL.hip.rotation.x = -1.35;
        rig.legR.hip.rotation.x = -1.35;
        break;
      }
      case "fall": {
        const k = C.evalEasing("ease_in", C.clamp01(p));
        rig.hips.position.y = C.lerp(baseHipY, 0.22 * h, k);
        rig.hips.rotation.x = k * 1.4;
        break;
      }
      case "turn": {
        rig.hips.rotation.y = C.evalEasing("ease_in_out", p) * Math.PI;
        break;
      }
      case "point": {
        rig.armR.shoulder.rotation.x = -1.45 * C.evalEasing("ease_out", Math.min(1, p * 2.5));
        break;
      }
      case "wave": {
        rig.armR.shoulder.rotation.z = -2.2 + Math.sin(ts * 6.5) * 0.32;
        rig.armR.elbow.rotation.z = Math.sin(ts * 6.5 - 0.5) * 0.22;
        break;
      }
      case "gesture": {
        rig.armL.shoulder.rotation.x = -0.65 + Math.sin(ts * 4.5) * 0.22;
        rig.armR.shoulder.rotation.x = -0.75 + Math.cos(ts * 4.5) * 0.22;
        break;
      }
      case "arms_crossed": {
        rig.armL.shoulder.rotation.set(-0.6, 0.6, -0.35);
        rig.armR.shoulder.rotation.set(-0.6, -0.6, 0.35);
        break;
      }
      case "shrug": {
        const up = Math.sin(Math.min(1, p * 2) * Math.PI) * 0.12;
        rig.armL.shoulder.position.y += up;
        rig.armR.shoulder.position.y += up;
        rig.armL.shoulder.rotation.z = 0.75;
        rig.armR.shoulder.rotation.z = -0.75;
        rig.headPivot.rotation.z = 0.18;
        break;
      }
      case "head_tilt":
      case "confused": {
        rig.headPivot.rotation.z = 0.24 * C.evalEasing("ease_in_out", Math.min(1, p * 2));
        break;
      }
      case "look_around": {
        rig.headPivot.rotation.y = Math.sin(ts * 2.4) * 0.52;
        break;
      }
      case "nod": {
        rig.headPivot.rotation.x = Math.sin(ts * 6.0) * 0.22;
        break;
      }
      case "shake_head": {
        rig.headPivot.rotation.y = Math.sin(ts * 7.0) * 0.32;
        break;
      }
      case "hands_on_hips": {
        rig.armL.shoulder.rotation.z = 0.55; rig.armL.elbow.rotation.z = -0.95;
        rig.armR.shoulder.rotation.z = -0.55; rig.armR.elbow.rotation.z = 0.95;
        break;
      }
      case "face_cover": {
        rig.armL.shoulder.rotation.x = -1.6; rig.armL.shoulder.rotation.z = -0.25;
        rig.armR.shoulder.rotation.x = -1.6; rig.armR.shoulder.rotation.z = 0.25;
        break;
      }
      case "think": {
        rig.armR.shoulder.rotation.x = -1.1; rig.armR.elbow.rotation.x = -1.1;
        rig.headPivot.rotation.z = 0.14;
        break;
      }
      case "write": {
        // Small alternating wrist/forearm strokes, held in front of the torso
        // so a nearby notebook or map reads as the object being edited.
        rig.armR.shoulder.rotation.x = -1.0;
        rig.armR.shoulder.rotation.z = -0.12;
        rig.armR.elbow.rotation.x = -0.72 + Math.sin(ts * 12.0) * 0.12;
        rig.armR.elbow.rotation.z = 0.2 + Math.sin(ts * 12.0) * 0.08;
        rig.headPivot.rotation.x = 0.08 + Math.sin(ts * 2.0) * 0.035;
        break;
      }
      case "happy": {
        rig.hips.position.y += Math.abs(Math.sin(ts * 6.0)) * 0.06;
        rig.armL.shoulder.rotation.z = 0.4 + Math.sin(ts * 6) * 0.2;
        rig.armR.shoulder.rotation.z = -0.4 - Math.sin(ts * 6) * 0.2;
        break;
      }
      case "sad": {
        rig.headPivot.rotation.x = 0.28;
        rig.torso.rotation.x = 0.12;
        break;
      }
      case "angry": {
        rig.torso.rotation.x = 0.14;
        rig.armL.shoulder.rotation.x = -0.4;
        rig.armR.shoulder.rotation.x = -0.4;
        break;
      }
      case "surprised":
      case "scared": {
        const back = C.evalEasing("ease_out", Math.min(1, p * 3));
        rig.hips.position.z = back * 0.15;
        rig.armL.shoulder.rotation.x = -0.9 * back;
        rig.armR.shoulder.rotation.x = -0.9 * back;
        if (clipName === "scared") rig.torso.rotation.y = Math.sin(ts * 26) * 0.04;
        break;
      }
      default:
        break;
    }
  }

  return { CLIP_LIST, VISEMES, CAMERA_PRESETS, applyClip, applyFacialAndViseme };
})();
