"""
Block Town 3D World Builders (Three.js).
Provides stylized low-poly/blocky houses, apartments, studded asphalt street,
streetlamps, Hero Clock post, wooden Town Rules billboard, mountain ridge, and R6 cast.
"""

from __future__ import annotations


def generate_world_builders_js() -> str:
    """Return Three.js world & cast builder JS for Block Town scenes."""
    return r"""
function makeMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.72,
    metalness: opts.metalness ?? 0.05,
    emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts.emissiveIntensity ?? 0.0,
  });
}

function makeGlowSprite(hexColor, size = 3.2, opacity = 0.65) {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, "rgba(255, 244, 210, 0.95)");
  grad.addColorStop(0.32, hexColor);
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(size, size, 1);
  return sp;
}

function makeSignTexture(titleText, lines, subBanner) {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#efe3cc";
  g.fillRect(0, 0, 512, 340);
  g.strokeStyle = "#5c3416";
  g.lineWidth = 14;
  g.strokeRect(10, 10, 492, 320);

  g.fillStyle = "#5a2d12";
  g.font = "900 50px Impact, Arial Black, sans-serif";
  g.textAlign = "center";
  g.fillText(titleText, 256, 78);
  g.fillRect(72, 96, 368, 5);

  g.font = "800 30px system-ui, sans-serif";
  lines.forEach((ln, idx) => {
    g.fillText(ln, 256, 152 + idx * 54);
  });

  g.fillStyle = "#f4ebdc";
  g.fillRect(24, 366, 464, 132);
  g.strokeStyle = "#3b2313";
  g.lineWidth = 10;
  g.strokeRect(24, 366, 464, 132);
  g.fillStyle = "#dc2626";
  g.font = "900 32px Impact, Arial Black, sans-serif";
  g.fillText("WATCH EVERY NIGHT", 256, 418);
  g.fillStyle = "#111827";
  g.font = "900 34px Impact, Arial Black, sans-serif";
  g.fillText(subBanner.slice(0, 24), 256, 470);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function makeClockTexture() {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#f8fafc";
  g.beginPath(); g.arc(128, 128, 118, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#334155"; g.lineWidth = 18; g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.save();
    g.translate(128 + Math.sin(a) * 94, 128 - Math.cos(a) * 94);
    g.rotate(a);
    g.fillStyle = "#475569";
    g.fillRect(-5, -10, 10, 20);
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

function makeBlockFaceTex(bgHex, angry) {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = bgHex;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = "#111827";
  g.beginPath(); g.arc(44, 52, 9, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(84, 52, 9, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#ffffff";
  g.beginPath(); g.arc(41, 49, 3, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(81, 49, 3, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#111827";
  g.lineWidth = 6;
  g.lineCap = "round";
  if (angry) {
    g.beginPath(); g.arc(64, 92, 13, 0, Math.PI * 2); g.stroke();
  } else {
    g.beginPath(); g.moveTo(46, 86); g.quadraticCurveTo(64, 94, 82, 86); g.stroke();
  }
  return new THREE.CanvasTexture(c);
}

function buildBlockHouse(opts) {
  const g = new THREE.Group();
  const w = opts.w || 3.6, h = opts.h || 3.1, d = opts.d || 3.8;
  const wallMat = makeMat(opts.wall, { roughness: 0.78 });
  const trimMat = makeMat("#e2e8f0", { roughness: 0.65 });
  const roofMat = makeMat(opts.roof, { roughness: 0.72 });
  const winMat = makeMat("#ffe394", { emissive: "#ff9f1c", emissiveIntensity: 1.35, roughness: 0.25 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h * 0.5;
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);

  // Gabled roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 1.8, 4), roofMat);
  roof.position.y = h + 0.88;
  roof.rotation.y = Math.PI * 0.25;
  roof.castShadow = true;
  g.add(roof);

  // Chimney
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.2, 0.55), makeMat("#64748b"));
  chim.position.set(-w * 0.24, h + 1.25, -d * 0.16);
  g.add(chim);

  // Clapboard siding shadow grooves for crisp block house texture
  const trimDark = makeMat("#1e293b", { roughness: 0.9 });
  for (let sy = 0.55; sy < h - 0.25; sy += 0.55) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.05, d + 0.04), trimDark);
    slat.position.y = sy;
    g.add(slat);
  }

  // Warm glowing windows with cross-pane mullions (ref_1s / ref_5s style)
  const faceX = w * 0.5 + 0.03;
  [-0.95, 0.95].forEach((wz) => {
    [1.05, 2.25].forEach((wy) => {
      if (wy < h - 0.35) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.84, 0.8), trimMat);
        frame.position.set(faceX, wy, wz);
        g.add(frame);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.68, 0.64), winMat);
        glass.position.set(faceX + 0.01, wy, wz);
        g.add(glass);
        const mulV = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.68, 0.07), trimMat);
        mulV.position.set(faceX + 0.02, wy, wz);
        const mulH = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.64), trimMat);
        mulH.position.set(faceX + 0.02, wy, wz);
        g.add(mulV, mulH);
      }
    });
  });

  // Glowing front door
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.35, 0.76), makeMat("#b45309", { emissive: "#f59e0b", emissiveIntensity: 0.45 }));
  door.position.set(faceX, 0.68, 0.0);
  g.add(door);

  // White picket fence
  if (opts.fence) {
    const fPostMat = makeMat("#f1f5f9");
    for (let fz = -d * 0.52; fz <= d * 0.52; fz += 0.42) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.14), fPostMat);
      p.position.set(faceX + 0.95, 0.36, fz);
      g.add(p);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, d * 1.06), fPostMat);
    rail.position.set(faceX + 0.95, 0.48, 0);
    g.add(rail);
  }
  g.userData.winMat = winMat;
  return g;
}

function buildPalmTree(scale = 1.0) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.24 * scale, 3.8 * scale, 7), makeMat("#78350f"));
  trunk.position.y = 1.9 * scale; trunk.castShadow = true;
  g.add(trunk);
  const leafMat = makeMat("#15803d", { roughness: 0.78 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.BoxGeometry(1.7 * scale, 0.14 * scale, 0.42 * scale), leafMat);
    frond.position.set(Math.cos(a) * 0.8 * scale, 3.85 * scale, Math.sin(a) * 0.8 * scale);
    frond.rotation.y = -a;
    frond.rotation.z = -0.35;
    g.add(frond);
  }
  return g;
}

function buildApartmentBlock(opts) {
  const g = new THREE.Group();
  const h = opts.h || 7.2, w = 4.2, d = 5.4;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), makeMat(opts.wall, { roughness: 0.75 }));
  body.position.y = h * 0.5;
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);

  const winMat = makeMat("#fde68a", { emissive: "#f59e0b", emissiveIntensity: 1.25, roughness: 0.25 });
  const faceX = -w * 0.5 - 0.03;
  // Glowing ground shopfront
  const shop = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.6, d * 0.78), winMat);
  shop.position.set(faceX, 0.95, 0);
  g.add(shop);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.18, d * 0.82), makeMat("#991b1b"));
  awning.position.set(faceX - 0.35, 1.88, 0);
  awning.rotation.z = 0.28;
  g.add(awning);

  // Upper floor balconies & windows
  [3.4, 5.4].forEach((wy) => {
    const bal = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 2.2), makeMat("#0f172a"));
    bal.position.set(faceX - 0.28, wy - 0.2, 0);
    g.add(bal);
    [-1.4, 0, 1.4].forEach((wz) => {
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.7), winMat);
      glass.position.set(faceX, wy + 0.25, wz);
      g.add(glass);
    });
  });
  return g;
}

function buildBlockyPerson(shirtHex, hairHex, isShocked) {
  const root = new THREE.Group();
  const skinHex = "#f1c29b";
  const skinMat = makeMat(skinHex, { roughness: 0.6 });
  const shirtMat = makeMat(shirtHex, { roughness: 0.55 });
  const pantMat = makeMat("#cbd5e1", { roughness: 0.7 });
  const shoeMat = makeMat("#92400e", { roughness: 0.8 });

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.18, 0.78, 0);
  const lLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.78, 0.34), pantMat);
  lLegMesh.position.y = -0.39; lLegMesh.castShadow = true;
  const lShoe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.42), shoeMat);
  lShoe.position.set(0, -0.7, 0.04);
  leftLeg.add(lLegMesh, lShoe);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.18, 0.78, 0);
  const rLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.78, 0.34), pantMat);
  rLegMesh.position.y = -0.39; rLegMesh.castShadow = true;
  const rShoe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.42), shoeMat);
  rShoe.position.set(0, -0.7, 0.04);
  rightLeg.add(rLegMesh, rShoe);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.82, 0.4), shirtMat);
  torso.position.y = 1.19; torso.castShadow = true;

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.54, 1.54, 0);
  const lArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.76, 0.32), skinMat);
  lArmMesh.position.y = -0.34; lArmMesh.castShadow = true;
  leftArm.add(lArmMesh);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.54, 1.54, 0);
  const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.76, 0.32), skinMat);
  rArmMesh.position.y = -0.34; rArmMesh.castShadow = true;
  rightArm.add(rArmMesh);

  const head = new THREE.Group();
  head.position.set(0, 1.88, 0);
  const faceTex = makeBlockFaceTex(skinHex, isShocked);
  const headMats = [skinMat, skinMat, skinMat, skinMat, new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.55 }), skinMat];
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.52, 0.52), headMats);
  skull.castShadow = true;
  head.add(skull);

  const hairMat = makeMat(hairHex, { roughness: 0.75 });
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, 0.58), hairMat);
  cap.position.y = 0.24;
  const tuft = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.42), hairMat);
  tuft.position.set(0.05, 0.34, 0.04); tuft.rotation.z = -0.18;
  head.add(cap, tuft);

  root.add(leftLeg, rightLeg, torso, leftArm, rightArm, head);
  root.userData = { leftLeg, rightLeg, leftArm, rightArm, head };
  return root;
}
"""
