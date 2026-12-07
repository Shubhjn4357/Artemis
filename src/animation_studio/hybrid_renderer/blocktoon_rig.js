/**
 * BLOCKTOON & WHAT-IF STUDIO — Clean Smooth 3D & 2D Character Rig Builder.
 * Supports:
 *  - Smooth 3D Stylized Characters (sculpted oval head, tapered capsule torso, spherical joints,
 *    recessed 3D eyes with dual catchlights, smooth sculpted hair, tailored hoodie/suit).
 *  - Clean 2D Vector-Style Characters (render_style: "2d_clean", 512x512 HybridFX.drawFaceCanvas
 *    expressive face, crisp dark silhouette outline, flat-shaded 2D limbs & garments).
 */
window.BlocktoonRig = (function () {
  function roundedBoxGeo(w, h, d, r = 0.04, segs = 4) {
    const safeR = Math.min(r, w * 0.45, h * 0.45, d * 0.45);
    const geo = new THREE.BoxGeometry(w, h, d, segs * 2, segs * 2, segs * 2);
    const pos = geo.attributes.position;
    const hw = w / 2 - safeR, hh = h / 2 - safeR, hd = d / 2 - safeR;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const cx = Math.max(-hw, Math.min(hw, v.x));
      const cy = Math.max(-hh, Math.min(hh, v.y));
      const cz = Math.max(-hd, Math.min(hd, v.z));
      const dx = v.x - cx, dy = v.y - cy, dz = v.z - cz;
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (len > 1e-5) {
        pos.setXYZ(i, cx + (dx / len) * safeR, cy + (dy / len) * safeR, cz + (dz / len) * safeR);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }

  function cleanMat(hex, opts = {}) {
    return new THREE.MeshStandardMaterial({
      color: hex,
      roughness: opts.roughness ?? 0.52,
      metalness: opts.metalness ?? 0.03,
      emissive: new THREE.Color(opts.emissiveColor || hex),
      emissiveIntensity: opts.emissive ?? 0.06,
      transparent: opts.opacity !== undefined && opts.opacity < 1.0,
      opacity: opts.opacity ?? 1.0,
    });
  }

  function flat2DMat(hex, opts = {}) {
    return new THREE.MeshBasicMaterial({
      color: hex,
      transparent: opts.opacity !== undefined && opts.opacity < 1.0,
      opacity: opts.opacity ?? 1.0,
      side: THREE.DoubleSide,
    });
  }

  function addSmoothHair(headMesh, hStyle, hairMat) {
    // Smooth sculpted dome cap (zero blocky edges)
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.258, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    cap.position.set(0, 0.025, -0.01);
    cap.scale.set(0.98, 1.0, 0.94);
    cap.castShadow = true;
    headMesh.add(cap);

    // Side temple locks
    [-1, 1].forEach((s) => {
      const lock = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), hairMat);
      lock.scale.set(0.75, 1.65, 1.15);
      lock.position.set(s * 0.225, 0.055, -0.02);
      headMesh.add(lock);
    });

    if (hStyle === "spiky" || hStyle === "mohawk") {
      // Soft sculpted bangs & rounded hair tufts
      [[-0.11, 0.19, 0.16, 0.082], [0.0, 0.21, 0.17, 0.092], [0.11, 0.185, 0.155, 0.08]].forEach(([bx, by, bz, br]) => {
        const bang = new THREE.Mesh(new THREE.SphereGeometry(br, 16, 12), hairMat);
        bang.scale.set(1.1, 0.85, 0.85);
        bang.position.set(bx, by, bz);
        headMesh.add(bang);
      });
      [[-0.08, 0.27, 0.02], [0.02, 0.295, 0.05], [0.10, 0.265, -0.01]].forEach(([tx, ty, tz]) => {
        const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 12), hairMat);
        tuft.scale.set(1.0, 1.15, 1.1);
        tuft.position.set(tx, ty, tz);
        headMesh.add(tuft);
      });
    } else if (hStyle === "long" || hStyle === "bob") {
      const len = hStyle === "long" ? 0.36 : 0.22;
      const back = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, len, 20), hairMat);
      back.scale.set(1.0, 1.0, 0.55);
      back.position.set(0, hStyle === "long" ? -0.06 : 0.02, -0.13);
      headMesh.add(back);
      const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 12), hairMat);
      fringe.scale.set(1.35, 0.55, 0.72);
      fringe.position.set(0, 0.20, 0.13);
      headMesh.add(fringe);
    } else if (hStyle === "curly" || hStyle === "afro") {
      const r = hStyle === "afro" ? 0.15 : 0.105;
      [[-0.17, 0.22, 0.04], [0, 0.27, 0.05], [0.17, 0.22, 0.04], [-0.21, 0.12, 0.01], [0.21, 0.12, 0.01], [0, 0.22, -0.12]].forEach(([cx, cy, cz]) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), hairMat);
        puff.position.set(cx, cy, cz);
        headMesh.add(puff);
      });
    } else if (hStyle === "pompadour") {
      const pomp = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14), hairMat);
      pomp.scale.set(1.18, 0.78, 1.35);
      pomp.position.set(0, 0.24, 0.08);
      pomp.rotation.x = -0.22;
      headMesh.add(pomp);
    } else {
      const quiff = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), hairMat);
      quiff.scale.set(1.25, 0.62, 0.95);
      quiff.position.set(0.02, 0.21, 0.12);
      headMesh.add(quiff);
    }
  }

  function addAccessory(headMesh, torso, acc, accCol) {
    if (!acc || acc === "none") return;
    const mat = cleanMat(accCol || "#0F172A", { roughness: 0.35, metalness: 0.25 });
    if (acc === "glasses" || acc === "sunglasses") {
      const lensMat = acc === "sunglasses" ? cleanMat("#090B10", { roughness: 0.15, metalness: 0.6 }) : cleanMat("#BAE6FD", { opacity: 0.38 });
      [-0.095, 0.095].forEach((lx) => {
        const rim = new THREE.Mesh(roundedBoxGeo(0.135, 0.095, 0.026, 0.024, 3), lensMat);
        rim.position.set(lx, 0.025, 0.235);
        headMesh.add(rim);
      });
      const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.06, 8), mat);
      bridge.rotation.z = Math.PI / 2;
      bridge.position.set(0, 0.032, 0.235);
      headMesh.add(bridge);
    } else if (acc === "headphones") {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.022, 10, 24, Math.PI), mat);
      band.position.y = 0.05;
      headMesh.add(band);
      [-1, 1].forEach((s) => {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.055, 16), mat);
        cup.rotation.z = Math.PI / 2;
        cup.position.set(s * 0.255, 0.01, 0);
        headMesh.add(cup);
      });
    } else if (acc === "backpack") {
      const pack = new THREE.Mesh(roundedBoxGeo(0.28, 0.34, 0.14, 0.05, 3), mat);
      pack.position.set(0, 0.24, -0.17);
      torso.add(pack);
    }
  }

  /**
   * Clean 2D Vector-Style Character Rig (What-If / Dusk-Lit Stylized 2D).
   * Uses 512x512 HybridFX.drawFaceCanvas for crisp expressive blinking, eyes & lip-sync.
   */
  function buildClean2DCharacter(dna) {
    const p = dna.proportions || {};
    const pal = dna.palette || {};
    const hScale = p.height || 1.0;
    const wScale = p.width || 1.0;
    const clothing = dna.clothing || "hoodie";

    const root = new THREE.Group();
    root.name = `clean2d_${dna.id}`;

    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.36 * wScale, 24),
      new THREE.MeshBasicMaterial({ color: "#090B10", transparent: true, opacity: 0.26, depthWrite: false })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.008;
    root.add(shadowDisc);

    const hips = new THREE.Group();
    hips.position.y = 0.66 * hScale;
    root.add(hips);
    const torso = new THREE.Group();
    hips.add(torso);

    const outlineMat = flat2DMat("#111827");
    const shirtMat = flat2DMat(pal.shirt || "#1E293B");
    const accentMat = flat2DMat(pal.accent || "#F59E0B");
    const skinMat = flat2DMat(pal.skin || "#F2C19E");
    const pantsMat = flat2DMat(pal.pants || "#0F172A");
    const hairMat = flat2DMat(pal.hair || "#1C1917");

    // 2D Tapered Torso + Outline
    const torsoBg = new THREE.Mesh(new THREE.PlaneGeometry(0.40 * wScale, 0.48 * hScale), outlineMat);
    torsoBg.position.set(0, 0.24 * hScale, -0.01);
    torso.add(torsoBg);
    const torsoFg = new THREE.Mesh(new THREE.PlaneGeometry(0.37 * wScale, 0.45 * hScale), shirtMat);
    torsoFg.position.set(0, 0.24 * hScale, 0.0);
    torso.add(torsoFg);

    if (clothing === "hoodie") {
      [-0.045, 0.045].forEach((dx) => {
        const str = new THREE.Mesh(new THREE.PlaneGeometry(0.018, 0.16), accentMat);
        str.position.set(dx, 0.36 * hScale, 0.01);
        torso.add(str);
      });
    } else if (clothing === "suit") {
      const vShirt = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.22), flat2DMat("#F8FAFC"));
      vShirt.position.set(0, 0.35 * hScale, 0.008);
      torso.add(vShirt);
      const tie = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.18), accentMat);
      tie.position.set(0, 0.34 * hScale, 0.012);
      torso.add(tie);
    }

    const headPivot = new THREE.Group();
    headPivot.position.y = 0.50 * hScale;
    torso.add(headPivot);

    const neck = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.10), skinMat);
    neck.position.set(0, 0.02, -0.005);
    headPivot.add(neck);

    const headMesh = new THREE.Group();
    headMesh.position.y = 0.26;
    headPivot.add(headMesh);

    const headOutline = new THREE.Mesh(new THREE.CircleGeometry(0.248, 32), outlineMat);
    headOutline.scale.set(0.95, 1.05, 1);
    headOutline.position.z = -0.006;
    headMesh.add(headOutline);

    const headBase = new THREE.Mesh(new THREE.CircleGeometry(0.234, 32), skinMat);
    headBase.scale.set(0.95, 1.05, 1);
    headMesh.add(headBase);

    // 2D Sculpted Hair Cap & Bangs
    const hairTop = new THREE.Mesh(new THREE.CircleGeometry(0.245, 28, 0, Math.PI), hairMat);
    hairTop.position.set(0, 0.05, 0.012);
    headMesh.add(hairTop);
    [[-0.12, 0.16], [0.0, 0.18], [0.12, 0.16]].forEach(([bx, by]) => {
      const bang = new THREE.Mesh(new THREE.CircleGeometry(0.085, 18), hairMat);
      bang.position.set(bx, by, 0.014);
      headMesh.add(bang);
    });

    // 512x512 HybridFX 2D Face Canvas Texture
    const faceCanvas = document.createElement("canvas");
    faceCanvas.width = 512;
    faceCanvas.height = 512;
    const faceCtx = faceCanvas.getContext("2d");
    const faceTex = new THREE.CanvasTexture(faceCanvas);
    faceTex.minFilter = THREE.LinearFilter;
    const facePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.42),
      new THREE.MeshBasicMaterial({ map: faceTex, transparent: true })
    );
    facePlane.position.set(0, 0.01, 0.016);
    headMesh.add(facePlane);

    if (window.HybridFX && window.HybridFX.drawFaceCanvas) {
      window.HybridFX.drawFaceCanvas(faceCtx, {
        eye_iris: pal.iris || "#3B2214",
        hair: pal.hair || "#1C1917",
        blush: "#FB7185",
      }, { face: "neutral", blink: 0, lookX: 0, lookY: 0, mouthOpen: 0 });
      faceTex.needsUpdate = true;
    }

    const make2DArm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * (0.22 * wScale), 0.43 * hScale, 0.045);
      torso.add(shoulder);
      const upper = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.21 * hScale), shirtMat);
      upper.position.y = -0.10 * hScale;
      shoulder.add(upper);
      const elbow = new THREE.Group();
      elbow.position.set(0, -0.20 * hScale, 0.004);
      shoulder.add(elbow);
      const fore = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.19 * hScale), shirtMat);
      fore.position.y = -0.09 * hScale;
      elbow.add(fore);
      const hand = new THREE.Mesh(new THREE.CircleGeometry(0.048, 16), skinMat);
      hand.position.set(0, -0.20 * hScale, 0.006);
      elbow.add(hand);
      return { shoulder, elbow, hand };
    };

    const make2DLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * (0.10 * wScale), 0, -0.005);
      hips.add(hip);
      const leg = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.56 * hScale), pantsMat);
      leg.position.y = -0.28 * hScale;
      hip.add(leg);
      const shoe = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.085), flat2DMat(pal.shoes || "#F8FAFC"));
      shoe.position.set(side * 0.02, -0.58 * hScale, 0.005);
      hip.add(shoe);
      return { hip, shoe };
    };

    return {
      root, hips, torso, headPivot, headMesh,
      armL: make2DArm(-1), armR: make2DArm(1),
      legL: make2DLeg(-1), legR: make2DLeg(1),
      eyes: [], brows: [], mouth: new THREE.Group(),
      faceCtx, faceTex, dna, hScale, is2D: true,
    };
  }

  function buildMonsterRig(dna) {
    const pal = dna.palette || {};
    const mtype = dna.entity_type || "slime";
    const root = new THREE.Group();
    const hips = new THREE.Group(); hips.position.y = 0.60; root.add(hips);
    const torso = new THREE.Group(); hips.add(torso);
    const headPivot = new THREE.Group(); headPivot.position.y = 0.45; torso.add(headPivot);

    const bodyMat = cleanMat(pal.shirt || "#22C55E", {
      roughness: mtype === "robot" ? 0.3 : 0.65,
      metalness: mtype === "robot" ? 0.65 : 0.05,
      opacity: mtype === "ghost" ? 0.78 : 1.0,
    });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 16), bodyMat);
    body.scale.set(0.95, 1.15, 0.85);
    body.position.y = 0.25; body.castShadow = true; torso.add(body);
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.25, 20, 16), bodyMat);
    headMesh.position.y = 0.16; headPivot.add(headMesh);

    const eyes = [], brows = [];
    const eyeXs = mtype === "alien" ? [-0.12, 0, 0.12] : [-0.09, 0.09];
    eyeXs.forEach((ex) => {
      const eg = new THREE.Group(); eg.position.set(ex, 0.03, 0.21); headMesh.add(eg);
      const sc = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), cleanMat("#FFFFFF", { emissive: 0.18 }));
      sc.scale.set(1.0, 1.05, 0.65); eg.add(sc);
      const pg = new THREE.Group(); pg.position.z = 0.040; eg.add(pg);
      pg.add(new THREE.Mesh(new THREE.CircleGeometry(0.035, 14), new THREE.MeshBasicMaterial({ color: pal.iris || "#0F172A" })));
      const lid = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 8), bodyMat); lid.visible = false; eg.add(lid);
      const br = new THREE.Mesh(roundedBoxGeo(0.11, 0.024, 0.022, 0.01), cleanMat(pal.accent || "#0F172A"));
      br.position.set(ex, 0.11, 0.22); headMesh.add(br);
      eyes.push({ eyeGroup: eg, pupilGroup: pg, lid, baseR: 0.062 }); brows.push(br);
    });
    const mouth = new THREE.Mesh(roundedBoxGeo(0.12, 0.028, 0.028, 0.012), new THREE.MeshBasicMaterial({ color: "#18181B" }));
    mouth.position.set(0, -0.09, 0.22); headMesh.add(mouth);

    const makeLimb = (side, isArm) => {
      const g = new THREE.Group(); g.position.set(side * (isArm ? 0.30 : 0.13), isArm ? 0.40 : 0.0, 0);
      (isArm ? torso : hips).add(g);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.052, 0.32, 12), bodyMat);
      m.position.y = -0.16; g.add(m);
      return isArm ? { shoulder: g, elbow: new THREE.Group() } : { hip: g };
    };
    return {
      root, hips, torso, headPivot, headMesh,
      armL: makeLimb(-1, true), armR: makeLimb(1, true),
      legL: makeLimb(-1, false), legR: makeLimb(1, false),
      eyes, brows, mouth, dna, hScale: 1.0,
    };
  }

  /**
   * Smooth Stylized 3D Character Rig (Zero Blocky Cubes!).
   */
  function buildBlocktoonCharacter(dna) {
    if (dna.render_style === "2d_clean") {
      return buildClean2DCharacter(dna);
    }
    if (dna.entity_type && dna.entity_type !== "human") {
      return buildMonsterRig(dna);
    }
    const p = dna.proportions || {};
    const pal = dna.palette || {};
    const hScale = p.height || 1.0;
    const wScale = p.width || 1.0;
    const clothing = dna.clothing || "hoodie";
    const longSleeve = ["hoodie", "jacket", "suit", "armor", "labcoat"].includes(clothing);

    const root = new THREE.Group();
    root.name = `smooth3d_${dna.id}`;

    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.36 * wScale, 24),
      new THREE.MeshBasicMaterial({ color: "#0F172A", transparent: true, opacity: 0.26, depthWrite: false })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.008;
    root.add(shadowDisc);

    const hips = new THREE.Group();
    hips.position.y = 0.66 * hScale;
    root.add(hips);
    const torso = new THREE.Group();
    hips.add(torso);

    const torsoH = 0.48 * hScale;
    const shirtMat = cleanMat(pal.shirt || "#1E293B", { roughness: 0.65 });
    const accentMat = cleanMat(pal.accent || "#F59E0B", { roughness: 0.50 });
    const skinMat = cleanMat(pal.skin || "#F2C19E", { roughness: 0.48 });
    const skinShadowMat = cleanMat(pal.skin_shadow || "#DFA37D", { roughness: 0.52 });

    // Smooth tapered capsule torso (no sharp cube edges)
    const bodyMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.175 * wScale, 0.205 * wScale, torsoH, 24), shirtMat);
    bodyMesh.scale.set(1.0, 1.0, 0.72);
    bodyMesh.position.y = torsoH * 0.5;
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    torso.add(bodyMesh);

    const chestDome = new THREE.Mesh(new THREE.SphereGeometry(0.176 * wScale, 20, 12), shirtMat);
    chestDome.scale.set(1.0, 0.45, 0.72);
    chestDome.position.y = torsoH;
    torso.add(chestDome);

    const hemMat = clothing === "suit" ? shirtMat : accentMat;
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.208 * wScale, 0.208 * wScale, 0.045, 24), hemMat);
    hem.scale.set(1.0, 1.0, 0.73);
    hem.position.y = 0.025;
    torso.add(hem);

    if (clothing === "hoodie") {
      const hood = new THREE.Mesh(new THREE.TorusGeometry(0.145 * wScale, 0.048, 12, 24), shirtMat);
      hood.rotation.x = Math.PI / 2;
      hood.position.set(0, torsoH + 0.01, -0.02);
      torso.add(hood);
      const pocket = new THREE.Mesh(roundedBoxGeo(0.22 * wScale, 0.13, 0.035, 0.016, 3), shirtMat);
      pocket.position.set(0, 0.13, 0.142 * wScale);
      torso.add(pocket);
      [-0.048, 0.048].forEach((dx) => {
        const string = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.16, 8), accentMat);
        string.position.set(dx, torsoH - 0.10, 0.145 * wScale);
        torso.add(string);
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), accentMat);
        tip.position.set(dx, torsoH - 0.18, 0.145 * wScale);
        torso.add(tip);
      });
    } else if (clothing === "suit") {
      const vShirt = new THREE.Mesh(roundedBoxGeo(0.13, torsoH * 0.52, 0.024, 0.01, 2), cleanMat("#F8FAFC"));
      vShirt.position.set(0, torsoH * 0.68, 0.138 * wScale);
      torso.add(vShirt);
      const tie = new THREE.Mesh(roundedBoxGeo(0.042, torsoH * 0.40, 0.028, 0.01, 2), accentMat);
      tie.position.set(0, torsoH * 0.64, 0.144 * wScale);
      torso.add(tie);
    } else if (clothing === "jacket") {
      const innerTee = new THREE.Mesh(roundedBoxGeo(0.14, torsoH * 0.80, 0.024, 0.01, 2), accentMat);
      innerTee.position.set(0, torsoH * 0.5, 0.14 * wScale);
      torso.add(innerTee);
    }

    const headPivot = new THREE.Group();
    headPivot.position.y = torsoH + 0.04;
    torso.add(headPivot);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.076, 0.10, 16), skinShadowMat);
    neck.position.y = 0.02;
    headPivot.add(neck);

    // Smooth Sculpted Oval Head (Zero Cube Corners!)
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.255, 28, 22), skinMat);
    headMesh.scale.set(0.95, 1.04, 0.90);
    headMesh.position.y = 0.28;
    headMesh.castShadow = true;
    headPivot.add(headMesh);

    [-1, 1].forEach((s) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.048, 14, 12), skinShadowMat);
      ear.scale.set(0.65, 1.15, 0.85);
      ear.position.set(s * 0.24, -0.01, 0);
      headMesh.add(ear);
      const cheek = new THREE.Mesh(
        new THREE.SphereGeometry(0.046, 12, 10),
        cleanMat("#FB7185", { opacity: 0.20, roughness: 0.85 })
      );
      cheek.scale.set(1.25, 0.65, 0.32);
      cheek.position.set(s * 0.125, -0.05, 0.215);
      headMesh.add(cheek);
    });

    // Recessed Pixar-Style 3D Eyes
    const eyeStyle = dna.eye_style || "large";
    const eyeR = eyeStyle === "wide" ? 0.070 : eyeStyle === "large" ? 0.064 : 0.054;
    const eyeSpread = eyeStyle === "wide" ? 0.105 : 0.095;
    const eyeZ = 0.205;
    const eyes = [], brows = [];
    const browMat = cleanMat(pal.hair || "#1E1B18", { roughness: 0.5 });

    [-1, 1].forEach((side) => {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 1.10, 16, 12), skinShadowMat);
      socket.scale.set(1.02, 1.08, 0.25);
      socket.position.set(side * eyeSpread, 0.022, eyeZ - 0.004);
      headMesh.add(socket);

      const eg = new THREE.Group();
      eg.position.set(side * eyeSpread, 0.024, eyeZ);
      headMesh.add(eg);

      const sclera = new THREE.Mesh(new THREE.SphereGeometry(eyeR, 20, 16), cleanMat("#FFFFFF", { emissive: 0.14, roughness: 0.22 }));
      sclera.scale.set(1.0, eyeStyle === "determined" ? 0.90 : 1.08, 0.68);
      eg.add(sclera);

      const pg = new THREE.Group();
      pg.position.z = eyeR * 0.63;
      eg.add(pg);
      pg.add(new THREE.Mesh(new THREE.CircleGeometry(eyeR * 0.58, 20), new THREE.MeshBasicMaterial({ color: pal.iris || "#3B2214" })));
      pg.add(new THREE.Mesh(new THREE.CircleGeometry(eyeR * 0.32, 16), new THREE.MeshBasicMaterial({ color: "#090B10" })).translateZ(0.002));

      const glint1 = new THREE.Mesh(new THREE.CircleGeometry(eyeR * 0.15, 10), new THREE.MeshBasicMaterial({ color: "#FFFFFF" }));
      glint1.position.set(-eyeR * 0.18, eyeR * 0.20, 0.004);
      pg.add(glint1);
      const glint2 = new THREE.Mesh(new THREE.CircleGeometry(eyeR * 0.07, 8), new THREE.MeshBasicMaterial({ color: "#FFFFFF" }));
      glint2.position.set(eyeR * 0.16, -eyeR * 0.15, 0.004);
      pg.add(glint2);

      const lash = new THREE.Mesh(roundedBoxGeo(eyeR * 2.0, 0.016, 0.036, 0.008), cleanMat("#18181B"));
      lash.position.set(0, eyeR * 0.92, 0.014);
      eg.add(lash);

      const lid = new THREE.Mesh(roundedBoxGeo(eyeR * 2.1, eyeR * 1.1, 0.045, 0.02), skinMat);
      lid.position.set(0, eyeR * 0.90, 0.022);
      lid.visible = false;
      eg.add(lid);

      const brow = new THREE.Mesh(roundedBoxGeo(eyeR * 1.85, 0.024, 0.030, 0.012), browMat);
      brow.position.set(side * eyeSpread, 0.024 + eyeR + 0.042, eyeZ + 0.020);
      headMesh.add(brow);

      eyes.push({ eyeGroup: eg, pupilGroup: pg, lid, baseR: eyeR });
      brows.push(brow);
    });

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.030, 14, 12), skinShadowMat);
    nose.scale.set(1.1, 0.85, 1.0);
    nose.position.set(0, -0.040, 0.238);
    headMesh.add(nose);

    const mStyle = dna.mouth_style || "smile";
    const mouthW = mStyle === "grin" ? 0.115 : mStyle === "tiny" ? 0.055 : 0.088;
    const mouth = new THREE.Group();
    mouth.position.set(0, -0.122, 0.220);
    headMesh.add(mouth);
    mouth.add(new THREE.Mesh(roundedBoxGeo(mouthW, 0.024, 0.024, 0.011), new THREE.MeshBasicMaterial({ color: "#3B1318" })));
    const teeth = new THREE.Mesh(roundedBoxGeo(mouthW * 0.72, 0.008, 0.015, 0.003), new THREE.MeshBasicMaterial({ color: "#F8FAFC" }));
    teeth.position.set(0, 0.006, 0.006);
    mouth.add(teeth);

    addSmoothHair(headMesh, dna.hair_style || "short", cleanMat(pal.hair || "#1E1B18", { roughness: 0.58 }));
    addAccessory(headMesh, torso, dna.accessory, pal.accessory);

    // Smooth Cylinder Arms + Spherical Shoulder/Elbow Joints
    const makeArm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * (0.215 * wScale), torsoH - 0.055, 0);
      torso.add(shoulder);
      shoulder.add(new THREE.Mesh(new THREE.SphereGeometry(0.058 * wScale, 14, 12), shirtMat));

      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.052 * wScale, 0.048 * wScale, 0.22 * hScale, 14), shirtMat);
      upper.position.y = -0.11 * hScale;
      upper.castShadow = true;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.y = -0.22 * hScale;
      shoulder.add(elbow);
      const foreMat = longSleeve ? shirtMat : skinMat;
      elbow.add(new THREE.Mesh(new THREE.SphereGeometry(0.048 * wScale, 12, 10), foreMat));

      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.046 * wScale, 0.042 * wScale, 0.19 * hScale, 14), foreMat);
      fore.position.y = -0.095 * hScale;
      fore.castShadow = true;
      elbow.add(fore);

      if (longSleeve) {
        const cuffMat = clothing === "suit" ? cleanMat("#F8FAFC") : accentMat;
        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.046 * wScale, 0.046 * wScale, 0.032, 14), cuffMat);
        cuff.position.y = -0.185 * hScale;
        elbow.add(cuff);
      }

      const hand = new THREE.Group();
      hand.position.y = -0.215 * hScale;
      elbow.add(hand);
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.046, 14, 12), skinMat);
      palm.scale.set(0.95, 1.15, 0.85);
      hand.add(palm);
      const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), skinMat);
      thumb.position.set(-side * 0.038, 0.01, 0.022);
      hand.add(thumb);

      return { shoulder, elbow, hand };
    };

    const pantsMat = cleanMat(pal.pants || "#1E293B", { roughness: 0.70 });
    const shoeUpperMat = cleanMat(pal.shoes || "#F8FAFC", { roughness: 0.45 });
    const soleMat = cleanMat("#E2E8F0", { roughness: 0.55 });
    const shoeH = dna.shoe_style === "boots" || dna.shoe_style === "hi_tops" ? 0.16 : 0.105;

    const makeLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * (0.105 * wScale), 0, 0);
      hips.add(hip);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.068 * wScale, 0.058 * wScale, 0.54 * hScale, 16), pantsMat);
      leg.position.y = -0.27 * hScale;
      leg.castShadow = true;
      hip.add(leg);

      const shoe = new THREE.Group();
      shoe.position.set(0, -0.575 * hScale + (shoeH - 0.105) * 0.4, 0.038);
      hip.add(shoe);
      const upperShoe = new THREE.Mesh(roundedBoxGeo(0.135 * wScale, shoeH, 0.22, 0.045, 3), shoeUpperMat);
      upperShoe.castShadow = true;
      shoe.add(upperShoe);
      const sole = new THREE.Mesh(roundedBoxGeo(0.142 * wScale, 0.032, 0.232, 0.014, 2), soleMat);
      sole.position.y = -shoeH * 0.5 + 0.01;
      shoe.add(sole);

      return { hip, shoe };
    };

    return {
      root, hips, torso, headPivot, headMesh,
      armL: makeArm(-1), armR: makeArm(1),
      legL: makeLeg(-1), legR: makeLeg(1),
      eyes, brows, mouth, dna, hScale,
    };
  }

  return { buildBlocktoonCharacter, roundedBoxGeo, cleanMat };
})();
