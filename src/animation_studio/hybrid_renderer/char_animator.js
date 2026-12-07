/**
 * Pose-to-Pose Character & Shadow Animator.
 * Implements Animation Principles: Squash & Stretch, Anticipation, Staging,
 * Follow-Through, Overlapping Action, Ease In/Out, and Natural Arcs.
 */
window.CharAnimator = (function () {
  function animateActor(rig, actorSpec, p, t, isTalking, speechEnergy) {
    const C = window.AnimCore;
    const easeP = C.evalEasing("ease_in_out", p);

    const pos = actorSpec.pos || [0, 0, 0];
    const toPos = actorSpec.to_pos || pos;
    rig.root.position.set(
      C.lerp(pos[0], toPos[0], easeP),
      C.lerp(pos[1], toPos[1], easeP),
      C.lerp(pos[2], toPos[2], easeP)
    );
    rig.root.rotation.y = actorSpec.rot_y || 0;
    rig.root.visible = true;

    if (actorSpec.flash_sec) {
      const [s0, s1] = actorSpec.flash_sec;
      rig.root.visible = (t >= s0 && t <= s1);
    }

    Object.values(rig.props).forEach((pr) => { pr.visible = false; });
    if (actorSpec.prop && rig.props[actorSpec.prop]) rig.props[actorSpec.prop].visible = true;

    const act = actorSpec.action || "idle";

    // Reset neutral base pose
    const baseHipY = 0.72 * rig.hRatio;
    rig.hips.position.set(0, baseHipY, 0);
    rig.hips.scale.set(1, 1, 1);
    rig.torso.rotation.set(0, 0, 0);
    rig.headPivot.rotation.set(0, 0, 0);
    rig.armL.shoulder.rotation.set(0, 0, 0.14);
    rig.armL.elbow.rotation.set(-0.18, 0, 0);
    rig.armR.shoulder.rotation.set(0, 0, -0.14);
    rig.armR.elbow.rotation.set(-0.18, 0, 0);
    rig.legL.hip.rotation.set(0, 0, 0);
    rig.legL.knee.rotation.set(0, 0, 0);
    rig.legR.hip.rotation.set(0, 0, 0);
    rig.legR.knee.rotation.set(0, 0, 0);

    // Subtle organic breathing
    const breath = Math.sin(t * 2.1);
    rig.torso.position.y = breath * 0.012;
    rig.torso.scale.set(1 - breath * 0.01, 1 + breath * 0.015, 1 - breath * 0.01);

    if (act === "walk" || act === "run" || act === "wade" || act === "walk_flashlight" || act === "walk_sad") {
      const isRun = act === "run";
      const freq = isRun ? 9.2 : act === "walk_sad" ? 3.8 : 5.2;
      const amp = isRun ? 0.68 : act === "walk_sad" ? 0.28 : 0.42;
      const phase = t * freq;
      const s = Math.sin(phase);
      const sFollow = Math.sin(phase - 0.38); // Overlapping follow-through on forearms

      // Legs with natural knee bend on passing step
      rig.legL.hip.rotation.x = s * amp;
      rig.legR.hip.rotation.x = -s * amp;
      rig.legL.knee.rotation.x = Math.max(0, -Math.cos(phase)) * (isRun ? 0.95 : 0.55);
      rig.legR.knee.rotation.x = Math.max(0, Math.cos(phase)) * (isRun ? 0.95 : 0.55);

      // Counter-rotating torso & squash/stretch on foot impact
      const impact = Math.abs(Math.cos(phase));
      rig.hips.position.y = baseHipY + (1 - impact) * (isRun ? 0.065 : 0.032);
      const sq = 1 - impact * (isRun ? 0.045 : 0.02);
      rig.hips.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
      rig.torso.rotation.y = -s * (isRun ? 0.16 : 0.08);
      rig.torso.rotation.x = isRun ? 0.16 : act === "walk_sad" ? 0.12 : 0.04;
      rig.headPivot.rotation.y = s * 0.06;

      // Arms with elbow follow-through
      rig.armL.shoulder.rotation.x = -s * amp * 0.85;
      rig.armL.elbow.rotation.x = -0.25 - Math.max(0, sFollow) * 0.45;
      if (act === "walk_flashlight") {
        rig.armR.shoulder.rotation.x = -1.12 + s * 0.05;
        rig.armR.elbow.rotation.x = -0.28;
      } else {
        rig.armR.shoulder.rotation.x = s * amp * 0.85;
        rig.armR.elbow.rotation.x = -0.25 - Math.max(0, -sFollow) * 0.45;
      }
    } else if (act === "raise_lower_back") {
      // Pose-to-pose keyframes: anticipation crouch -> lift arm -> hold -> lower -> step back
      const lift = C.evaluateKeyframes([
        { t: 0.0, v: 0.0, interp: "ease_in_out" },
        { t: 0.12, v: -0.15, interp: "ease_out" },
        { t: 0.36, v: 1.0, interp: "hold" },
        { t: 0.52, v: 1.0, interp: "ease_in_out" },
        { t: 0.72, v: 0.0, interp: "hold" },
        { t: 1.0, v: 0.0 },
      ], p);
      rig.armR.shoulder.rotation.x = -lift * 1.95;
      rig.armR.elbow.rotation.x = -0.2 - lift * 0.25;
      const stepBack = C.evaluateKeyframes([
        { t: 0.0, v: 0.0 }, { t: 0.72, v: 0.0, interp: "ease_in_out" }, { t: 0.92, v: 0.45 },
      ], p);
      rig.root.position.z += stepBack;
    } else if (act === "raise_hand") {
      const lift = C.evalEasing("ease_in_out", Math.min(1, p * 1.8));
      rig.armR.shoulder.rotation.x = -lift * 1.85;
      rig.armR.elbow.rotation.x = -0.25;
    } else if (act === "wave" || act === "wave_back") {
      const lift = C.evalEasing("ease_out", Math.min(1, p * 3.0));
      rig.armR.shoulder.rotation.x = -2.1 * lift;
      rig.armR.shoulder.rotation.z = (-0.42 + Math.sin(t * 5.8) * 0.28) * lift;
      // Wrist/forearm overlapping arc!
      rig.armR.elbow.rotation.z = Math.sin(t * 5.8 - 0.55) * 0.26 * lift;
      rig.headPivot.rotation.z = 0.06 * Math.sin(t * 2.5);
    } else if (act === "kneel_pickup" || act === "kneel_draw" || act === "kneel_reach" || act === "kneel_touch") {
      const k = C.evalEasing("ease_in_out", Math.min(1, p * 2.5));
      rig.hips.position.y = C.lerp(baseHipY, 0.40 * rig.hRatio, k);
      rig.legL.hip.rotation.x = -1.2 * k; rig.legL.knee.rotation.x = 1.9 * k;
      rig.legR.hip.rotation.x = -1.2 * k; rig.legR.knee.rotation.x = 1.9 * k;
      rig.torso.rotation.x = 0.22 * k;
      if (act === "kneel_reach" || act === "kneel_touch") {
        rig.armR.shoulder.rotation.x = -1.15 * k;
      }
    } else if (act === "sit" || act === "sit_sketch" || act === "sit_cry" || act === "sit_window" || act === "laugh" || act === "open_box") {
      rig.hips.position.y = 0.46 * rig.hRatio;
      rig.legL.hip.rotation.x = -1.38; rig.legL.knee.rotation.x = 1.38;
      rig.legR.hip.rotation.x = -1.38; rig.legR.knee.rotation.x = 1.38;
      if (act === "laugh") {
        rig.headPivot.rotation.x = -0.12 + Math.sin(t * 9.5) * 0.07;
        rig.torso.rotation.x = Math.sin(t * 9.5) * 0.04;
      } else if (act === "sit_cry") {
        rig.headPivot.rotation.x = 0.22;
        rig.torso.rotation.x = 0.10;
      } else if (act === "sit_sketch") {
        rig.armR.shoulder.rotation.x = -0.75;
        rig.armR.elbow.rotation.x = -0.65 + Math.sin(t * 6.0) * 0.06;
      }
    } else if (act === "look_down") {
      rig.headPivot.rotation.x = 0.36 * C.evalEasing("ease_in_out", Math.min(1, p * 2.2));
    } else if (act === "look_up") {
      rig.headPivot.rotation.x = -0.34 * C.evalEasing("ease_in_out", Math.min(1, p * 2.2));
    } else if (act === "spin_look") {
      const turn = C.evaluateKeyframes([
        { t: 0.0, v: 0.0, interp: "ease_in_out" },
        { t: 0.25, v: 1.45, interp: "hold" },
        { t: 0.65, v: 1.45, interp: "ease_in_out" },
        { t: 0.90, v: 0.0 },
      ], p);
      rig.headPivot.rotation.y = turn * 0.45;
      rig.root.rotation.y += turn * 0.65;
    } else if (act === "touch_screen" || act === "extend_hand" || act === "reach_up" || act === "push_up") {
      const ext = C.evalEasing("ease_in_out", Math.min(1, p * 2.0));
      rig.armR.shoulder.rotation.x = -1.38 * ext;
      rig.armL.shoulder.rotation.x = act === "push_up" ? -1.38 * ext : 0;
    } else if (act === "climb") {
      rig.armL.shoulder.rotation.x = -2.1 + Math.sin(t * 5.8) * 0.35;
      rig.armR.shoulder.rotation.x = -2.1 - Math.sin(t * 5.8) * 0.35;
      rig.legL.hip.rotation.x = -0.8 - Math.sin(t * 5.8) * 0.3;
      rig.legR.hip.rotation.x = -0.8 + Math.sin(t * 5.8) * 0.3;
    }

    const blinkCycle = (t * 0.9 + (actorSpec.char === "MIRA" ? 1.1 : 0)) % 3.2;
    const blink = blinkCycle > 3.05 ? Math.sin(((blinkCycle - 3.05) / 0.15) * Math.PI) : 0;
    rig.updateFace({
      face: actorSpec.face || "neutral",
      blink,
      speech: isTalking ? speechEnergy : 0,
      lookX: Math.sin(t * 0.65) * 0.22,
      tearPhase: (t * 0.6) % 1.0,
    });
  }

  function animateShadow(rig, spec, ariSpec, p, t) {
    if (!spec || spec.mode === "hidden" || spec.visible === false) {
      rig.root.visible = false; return;
    }
    if (spec.flash_sec && (t < spec.flash_sec[0] || t > spec.flash_sec[1])) {
      rig.root.visible = false; return;
    }
    const C = window.AnimCore;
    const easeP = C.evalEasing("ease_in_out", p);

    rig.root.visible = true;
    const pos = spec.pos || (ariSpec ? [ariSpec.pos[0], 0.015, ariSpec.pos[2] - 1.1] : [0, 0.015, 0]);
    const toPos = spec.to_pos || pos;
    rig.root.position.set(C.lerp(pos[0], toPos[0], easeP), C.lerp(pos[1], toPos[1], easeP), C.lerp(pos[2], toPos[2], easeP));
    rig.inkMat.opacity = spec.pose === "merge_in" ? C.lerp(0.86, 0.0, easeP) : (spec.opacity ?? 0.85);
    rig.headPivot.rotation.set(0, 0, 0);
    rig.armR.rotation.set(0, 0, 0);
    rig.armL.rotation.set(0, 0, 0);

    const pose = spec.pose || "idle";
    if (pose === "turn_head_late" && p > 0.40) {
      rig.headPivot.rotation.y = C.evalEasing("ease_in_out", Math.min(1, (p - 0.40) * 2.5)) * 0.65;
    }
    if (pose === "wave" || pose === "wave_window" || pose === "wave_gentle") {
      rig.armR.rotation.y = 1.35 + Math.sin(t * 4.8) * 0.42;
    }
    if (pose === "point_forward" || pose === "point_door" || pose === "point_swing") {
      rig.armR.rotation.x = -0.35;
    }
    if (pose === "draw_wall") {
      rig.root.rotation.x = -Math.PI * 0.46;
      rig.armR.rotation.y = Math.sin(t * 4.2) * 0.55;
    } else if (pose === "wall_stand" || pose === "wave_window") {
      rig.root.rotation.x = -Math.PI * 0.48;
    } else {
      rig.root.rotation.x = 0;
    }
    if (pose === "shake_head_then_screen") {
      rig.headPivot.rotation.y = Math.sin(t * 5.2) * 0.38;
    }
  }

  return { animateActor, animateShadow };
})();
