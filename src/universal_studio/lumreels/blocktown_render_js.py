"""
Block Town Scene Assembler & Beat-Synced Render Loop (Three.js).
Coordinates 0-3s hook, 3-10s multi-cut setup, 10-16s house-swap twist,
and 16-20s seamless loop back to the exact t=0 opening street frame.
"""

from __future__ import annotations


def generate_render_loop_js() -> str:
    """Return Three.js scene assembly + deterministic VideoScene.render(t) JS."""
    return r"""
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("gl"), antialias: false, preserveDrawingBuffer: true });
const RW = window.innerWidth || 720, RH = window.innerHeight || 1280;
renderer.setSize(RW, RH, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#0b1938");
scene.fog = new THREE.FogExp2("#0d1e42", 0.015);

const camera = new THREE.PerspectiveCamera(48, RW / RH, 0.2, 160);

const hemiLight = new THREE.HemisphereLight("#8cb3ef", "#1e293b", 0.72);
scene.add(hemiLight);

const moonSun = new THREE.DirectionalLight("#e0ecff", 1.2);
moonSun.position.set(16, 26, 12);
moonSun.castShadow = true;
moonSun.shadow.mapSize.set(512, 512);
moonSun.shadow.camera.near = 2; moonSun.shadow.camera.far = 75;
moonSun.shadow.camera.left = -24; moonSun.shadow.camera.right = 24;
moonSun.shadow.camera.top = 24; moonSun.shadow.camera.bottom = -24;
scene.add(moonSun);

// Stars sphere
const starPos = [];
for (let i = 0; i < 260; i++) {
  const th = (i * 137.5) % (Math.PI * 2);
  const ph = 0.15 + ((i * 29) % 100) / 100 * 1.1;
  const r = 68;
  starPos.push(Math.cos(th) * Math.sin(ph) * r, Math.cos(ph) * r + 10, Math.sin(th) * Math.sin(ph) * r - 18);
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
const starMat = new THREE.PointsMaterial({ color: "#e2e8f0", size: 0.35, transparent: true, opacity: 0.9 });
scene.add(new THREE.Points(starGeo, starMat));

// Horizon snowy mountains
const mtnGroup = new THREE.Group();
[[-18, -48, 14, 15], [0, -52, 18, 19], [20, -49, 13, 14]].forEach(([mx, mz, mr, mh]) => {
  const m = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 5), makeMat("#475569", { roughness: 0.9 }));
  m.position.set(mx, mh * 0.45, mz);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(mr * 0.42, mh * 0.42, 5), makeMat("#e2e8f0", { roughness: 0.7 }));
  cap.position.set(mx, mh * 0.76, mz);
  mtnGroup.add(m, cap);
});
scene.add(mtnGroup);

// Ground + Studded Road
const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), makeMat("#1e3a28", { roughness: 0.92 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
scene.add(ground);

const road = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.04, 68), makeMat("#1e293b", { roughness: 0.85 }));
road.position.set(0, 0.02, -8); road.receiveShadow = true;
scene.add(road);

// Block studs along the road (InstancedMesh = 1 draw call)
const studGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.03, 10);
const studMat = makeMat("#334155", { roughness: 0.75 });
const studs = new THREE.InstancedMesh(studGeo, studMat, 340);
const dummy = new THREE.Object3D();
let sIdx = 0;
for (let sz = -34; sz <= 20; sz += 1.6) {
  for (let sx = -2.6; sx <= 2.6; sx += 1.3) {
    if (sIdx < 340 && Math.abs(sx) > 0.35) {
      dummy.position.set(sx, 0.045, sz);
      dummy.updateMatrix();
      studs.setMatrixAt(sIdx++, dummy.matrix);
    }
  }
}
studs.count = sIdx;
scene.add(studs);

// Dashed center stripes + Sidewalks
const stripeMat = makeMat("#e2e8f0", { roughness: 0.6 });
for (let z = -34; z <= 20; z += 3.0) {
  const s = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 1.35), stripeMat);
  s.position.set(0, 0.05, z);
  scene.add(s);
}
[-4.4, 4.4].forEach((sx) => {
  const sw = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.14, 68), makeMat("#64748b", { roughness: 0.82 }));
  sw.position.set(sx, 0.07, -8); sw.receiveShadow = true;
  scene.add(sw);
});

// Left block houses (including Hero Swapping Houses A & B)
const houseAOrigZ = -2.8;
const houseBOrigZ = -9.0;
const heroHouseA = buildBlockHouse({ wall: "#7c5841", roof: "#991b1b", h: 3.3, fence: true });
heroHouseA.position.set(-6.8, 0, houseAOrigZ);
const heroHouseB = buildBlockHouse({ wall: "#3f6212", roof: "#1e3a8a", h: 3.1, fence: true });
heroHouseB.position.set(-6.8, 0, houseBOrigZ);
const houseStatic1 = buildBlockHouse({ wall: "#475569", roof: "#7c2d12", h: 2.9, fence: false });
houseStatic1.position.set(-6.8, 0, 3.6);
const houseStatic2 = buildBlockHouse({ wall: "#92400e", roof: "#312e81", h: 3.5, fence: true });
houseStatic2.position.set(-6.8, 0, -15.4);
scene.add(heroHouseA, heroHouseB, houseStatic1, houseStatic2);

// Right colorful apartment blocks & stylized palms
[
  { z: 3.2, wall: "#1e3a8a", h: 7.4 },
  { z: -3.5, wall: "#0f766e", h: 6.8 },
  { z: -10.5, wall: "#4338ca", h: 7.8 },
  { z: -17.5, wall: "#7c2d12", h: 6.5 },
].forEach((ap) => {
  const b = buildApartmentBlock(ap);
  b.position.set(7.4, 0, ap.z);
  scene.add(b);
});
[5.0, -1.5, -8.2, -14.8].forEach((pz) => {
  const palm = buildPalmTree(1.05);
  palm.position.set(4.9, 0.12, pz);
  scene.add(palm);
});

// Streetlamps with warm glowing halos
for (let lz = -16; lz <= 8; lz += 6.0) {
  const lx = lz % 12 === 0 ? -3.7 : 3.7;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.8, 8), makeMat("#0f172a", { metalness: 0.4 }));
  pole.position.set(lx, 1.9, lz);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), makeMat("#fef3c7", { emissive: "#f59e0b", emissiveIntensity: 1.8 }));
  bulb.position.set(lx, 3.9, lz);
  const halo = makeGlowSprite("rgba(251, 191, 36, 0.72)", 3.4, 0.65);
  halo.position.set(lx, 3.9, lz);
  scene.add(pole, bulb, halo);
}

// Hero Street Clock Post (ref_5s.png)
const clockGroup = new THREE.Group();
clockGroup.position.set(-4.3, 0, -0.4);
const cPole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 3.2, 8), makeMat("#1e293b"));
cPole.position.y = 1.6;
const cRim = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.24, 24), makeMat("#334155"));
cRim.rotation.z = Math.PI / 2; cRim.position.y = 3.15;
const cFace = new THREE.Mesh(new THREE.CircleGeometry(0.74, 24), new THREE.MeshBasicMaterial({ map: makeClockTexture() }));
cFace.rotation.y = Math.PI / 2; cFace.position.set(0.13, 3.15, 0);
const hourPivot = new THREE.Group();
hourPivot.position.set(0.15, 3.15, 0);
const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.36, 0.06), makeMat("#0f172a"));
hourHand.position.y = 0.16;
hourPivot.add(hourHand);

const minPivot = new THREE.Group();
minPivot.position.set(0.17, 3.15, 0);
const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.56, 0.04), makeMat("#dc2626"));
minHand.position.y = 0.25;
minPivot.add(minHand);

clockGroup.add(cPole, cRim, cFace, hourPivot, minPivot);
scene.add(clockGroup);

// Hero Town Rules Wooden Billboard (ref_11s.png) on plaza corner
const signGroup = new THREE.Group();
signGroup.position.set(2.3, 0, -23.0);
signGroup.rotation.y = -0.22;
[-1.45, 1.45].forEach((px) => {
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.6, 0.24), makeMat("#5c3416"));
  post.position.set(px, 1.8, 0);
  signGroup.add(post);
});
const boardTex = makeSignTexture("TOWN RULES", ["1. COUNT EVERY DOOR", "2. CHECK AT 3:33 AM", "3. DON'T BLINK"], RULE_SHORT || "ONE HOUSE SWAPS PLACES");
const board = new THREE.Mesh(new THREE.BoxGeometry(2.85, 2.75, 0.18), new THREE.MeshBasicMaterial({ map: boardTex }));
board.position.set(0, 2.25, 0);
const signRoof = new THREE.Mesh(new THREE.ConeGeometry(2.5, 0.7, 4), makeMat("#991b1b"));
signRoof.rotation.y = Math.PI * 0.25; signRoof.position.set(0, 3.9, 0);
signGroup.add(board, signRoof);
scene.add(signGroup);

// Cones & Yellow Road Barrier
[[-0.9, -6.5], [0.8, -6.5], [1.4, -18.5]].forEach(([cx, cz]) => {
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.58, 10), makeMat("#ea580c", { emissive: "#c2410c", emissiveIntensity: 0.25 }));
  cone.position.set(cx, 0.29, cz);
  scene.add(cone);
});
const bar = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.24, 0.14), makeMat("#eab308"));
bar.position.set(0, 0.72, -6.5);
scene.add(bar);

// Animated R6 Blocky Cast
const cast = [
  buildBlockyPerson("#eab308", "#78350f", false),
  buildBlockyPerson("#38bdf8", "#1e293b", true),
  buildBlockyPerson("#ef4444", "#0f172a", true),
  buildBlockyPerson("#22c55e", "#451a03", false),
];
cast.forEach((p) => scene.add(p));

// Caption chunker (1-2 uppercase bold words)
const WORD_CUES = [];
(() => {
  for (const b of BEATS) {
    const words = String(b.text || "").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
    if (!words.length) continue;
    const chunks = [];
    for (let i = 0; i < words.length; i += 2) chunks.push(words.slice(i, i + 2).join(" ").toUpperCase());
    const span = Math.max(0.4, b.end - b.start);
    const step = span / chunks.length;
    chunks.forEach((txt, idx) => {
      WORD_CUES.push({ t0: b.start + idx * step, t1: b.start + (idx + 1) * step, text: txt });
    });
  }
})();

function clamp01(v) { return Math.max(0, Math.min(1, v)); }
function smoothstep(v) { const x = clamp01(v); return x * x * (3 - 2 * x); }
function easeOutBack(x) {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(clamp01(x) - 1, 3) + c1 * Math.pow(clamp01(x) - 1, 2);
}

const NIGHT_BG = new THREE.Color("#0b1938");
const DUSK_BG = new THREE.Color("#1d3b6f");
const SUNRISE_BG = new THREE.Color("#d97706");
const NIGHT_SUN = new THREE.Color("#e0ecff");
const WARM_SUN = new THREE.Color("#fde68a");
const CAP_EL = document.getElementById("caption");
const RULE_EL = document.getElementById("rule-card");

window.__LUMREELS_SCENE__ = {
  duration: DURATION,
  render(t) {
    const u = (t % DURATION) / DURATION;
    const hookEnd = Math.min(HOOK_SEC, DURATION * 0.22);
    const c2End = Math.min(hookEnd + 2.6, TWIST_SEC - 3.6);
    const c3End = Math.min(c2End + 2.5, TWIST_SEC - 1.2);
    const holdStart = Math.max(c3End, TWIST_SEC - 1.2);
    const payoffStart = Math.min(DURATION - 3.8, TWIST_SEC + 4.4);
    const loopBlendStart = Math.max(payoffStart + 1.4, DURATION - 2.2);

    // Day/dusk square cut + warm sunrise during payoff, blending cleanly back to night at t=DURATION
    const squareDay = smoothstep((t - c3End) / 0.4) * (1 - smoothstep((t - holdStart) / 0.4));
    const sunriseAmt = smoothstep((t - payoffStart) / 0.7) * (1 - smoothstep((t - loopBlendStart) / (DURATION - loopBlendStart)));
    scene.background.lerpColors(NIGHT_BG, DUSK_BG, squareDay * 0.85);
    scene.background.lerp(SUNRISE_BG, sunriseAmt * 0.65);
    scene.fog.color.copy(scene.background);
    moonSun.color.lerpColors(NIGHT_SUN, WARM_SUN, sunriseAmt);
    moonSun.intensity = 1.2 + squareDay * 0.85 + sunriseAmt * 1.1;

    // House Swap Kinematics: swapped cleanly at TWIST_SEC, then glides back inside final 2.0s for seamless loop
    const swapT = clamp01((t - TWIST_SEC) / 2.3);
    const resetT = smoothstep((t - loopBlendStart) / (DURATION - loopBlendStart));
    const lift = Math.sin(swapT * Math.PI) * 2.4 * (1 - resetT);
    const arc = (swapT < 1 ? easeOutBack(swapT) : 1.0) * (1 - resetT);
    const zDelta = (houseBOrigZ - houseAOrigZ) * arc;
    heroHouseA.position.set(-6.8 + Math.sin(arc * Math.PI) * 2.1, lift, houseAOrigZ + zDelta);
    heroHouseB.position.set(-6.8 - Math.sin(arc * Math.PI) * 1.6, lift * 0.7, houseBOrigZ - zDelta);
    const twistPulse = t >= TWIST_SEC && t <= TWIST_SEC + 0.7 ? Math.sin(((t - TWIST_SEC) / 0.7) * Math.PI) * 1.6 : 0;
    heroHouseA.userData.winMat.emissiveIntensity = 1.35 + twistPulse;

    // Animate R6 cast (walking pre-twist -> running panic post-twist -> smoothly loops back)
    const speed = t >= TWIST_SEC ? 9.5 : 4.6;
    const panic = clamp01((t - TWIST_SEC) / 0.35) * (1 - resetT);
    cast.forEach((p, idx) => {
      const phase = t * speed + idx * 1.4;
      const sw = Math.sin(phase) * (0.45 + panic * 0.35);
      p.userData.leftLeg.rotation.x = sw;
      p.userData.rightLeg.rotation.x = -sw;
      p.userData.leftArm.rotation.x = panic > 0.3 ? -2.2 + sw * 0.4 : -sw * 0.85;
      p.userData.rightArm.rotation.x = panic > 0.3 ? -2.2 - sw * 0.4 : sw * 0.85;
      p.userData.head.rotation.y = Math.sin(t * 2.2 + idx) * 0.28;
      if (idx === 0) {
        // Walks briskly past the 3:33 clock, then sprints forward after twist
        const walkZ = 2.8 - smoothstep(t / payoffStart) * 8.5 * (1 - resetT);
        p.position.set(-2.9 + Math.sin(t * 1.8) * 0.25, 0.14, walkZ);
        p.rotation.y = t >= TWIST_SEC ? 0.18 : Math.PI;
      } else if (idx === 1) {
        // Points at Town Rules during setup, then sprints toward camera
        const runZ = t >= TWIST_SEC ? -17.5 + clamp01((t - TWIST_SEC) / 4.8) * 19.0 * (1 - resetT) : -17.5 + Math.sin(t * 2.1) * 1.6;
        p.position.set(1.4, 0.04, runZ);
        p.rotation.y = t >= TWIST_SEC ? 0 : Math.PI * 0.85;
      } else if (idx === 2) {
        const runZ = t >= TWIST_SEC ? -16.8 + clamp01((t - TWIST_SEC) / 5.0) * 17.5 * (1 - resetT) : -16.8 + Math.cos(t * 2.0) * 1.5;
        p.position.set(-1.3, 0.04, runZ);
        p.rotation.y = t >= TWIST_SEC ? 0.1 : -Math.PI * 0.75;
      } else {
        p.position.set(3.2, 0.14, -2.5 - Math.sin(t * 1.5) * 3.8 * (1 - resetT));
        p.rotation.y = Math.cos(t * 1.5) >= 0 ? Math.PI : 0;
      }
    });

    // Camera choreography (always returning to EXACT opening pose at t=DURATION!)
    const startPos = [0.15, 3.2, 16.5], startLook = [0.0, 1.9, -12.0], startFov = 48;
    let camPos = startPos.slice(), camLook = startLook.slice(), fov = startFov;

    if (t < hookEnd) {
      const k = smoothstep(t / hookEnd);
      camPos = [0.15, 3.2 - k * 0.4, 16.5 - k * 6.5];
      camLook = [0.0, 1.9, -12.0];
    } else if (t < c2End) {
      const k = (t - hookEnd) / (c2End - hookEnd);
      camPos = [-0.6 + k * 0.5, 2.55, 2.4 - k * 0.9];
      camLook = [-4.3, 2.55, -0.4];
      fov = 40;
    } else if (t < c3End) {
      const k = (t - c2End) / (c3End - c2End);
      camPos = [2.4 - k * 1.8, 2.9, -1.5 - k * 4.5];
      camLook = [-6.2, 2.2, -5.8];
      fov = 46;
    } else if (t < holdStart) {
      // Snappy 2.5s sub-cuts during longer setup sections
      const setupSpan = holdStart - c3End;
      const subCut = Math.floor((t - c3End) / 2.6) % 2;
      const k = ((t - c3End) % 2.6) / 2.6;
      if (subCut === 0) {
        camPos = [-0.4 + k * 1.6, 2.05, -14.8 - k * 1.4];
        camLook = [2.0, 2.15, -22.5];
        fov = 44;
      } else {
        camPos = [3.1 - k * 1.4, 1.45, -6.0 + k * 2.2];
        camLook = [-6.5, 2.3, -8.5];
        fov = 45;
      }
    } else if (t < TWIST_SEC) {
      const k = smoothstep((t - holdStart) / (TWIST_SEC - holdStart));
      camPos = [2.4 - k * 1.2, 2.6, -5.8];
      camLook = [-6.8, 2.1, -5.8];
      fov = 45 - k * 6;
    } else if (t < payoffStart) {
      const k = clamp01((t - TWIST_SEC) / (payoffStart - TWIST_SEC));
      const shakeAmt = t - TWIST_SEC < 0.5 ? Math.exp(-(t - TWIST_SEC) * 8) * 0.24 : 0;
      const sx = Math.sin(t * 75) * shakeAmt;
      const sy = Math.cos(t * 62) * shakeAmt;
      camPos = [2.2 + sx, 1.65 + k * 1.0 + sy, -1.8 + k * 4.2];
      camLook = [-5.2, 2.4, -6.2];
      fov = 49;
    } else {
      const lowPos = [-0.6, 1.05, 5.5], lowLook = [-1.4, 2.1, -9.0], lowFov = 50;
      const k = smoothstep((t - loopBlendStart) / (DURATION - loopBlendStart));
      camPos = [
        lowPos[0] + (startPos[0] - lowPos[0]) * k,
        lowPos[1] + (startPos[1] - lowPos[1]) * k,
        lowPos[2] + (startPos[2] - lowPos[2]) * k,
      ];
      camLook = [
        lowLook[0] + (startLook[0] - lowLook[0]) * k,
        lowLook[1] + (startLook[1] - lowLook[1]) * k,
        lowLook[2] + (startLook[2] - lowLook[2]) * k,
      ];
      fov = lowFov + (startFov - lowFov) * k;
    }

    camera.fov = fov; camera.updateProjectionMatrix();
    const driftX = Math.sin(t * 1.65) * 0.035;
    const driftY = Math.cos(t * 1.25) * 0.025;
    camera.position.set(camPos[0] + driftX, camPos[1] + driftY, camPos[2]);
    camera.lookAt(camLook[0], camLook[1], camLook[2]);
    minPivot.rotation.x = -(3.3 + t * 0.65);
    hourPivot.rotation.x = -1.75;
    renderer.render(scene, camera);

    // Hook bold rule card (0:00 - 0:03.2)
    if (t < hookEnd + 0.35) {
      const fade = t < 0.2 ? t / 0.2 : clamp01((hookEnd + 0.35 - t) / 0.35);
      RULE_EL.style.opacity = fade.toFixed(3);
      RULE_EL.style.transform = `translateY(${((1 - fade) * 10).toFixed(1)}px)`;
    } else {
      RULE_EL.style.opacity = "0";
    }

    // Word-by-word bold outlined captions
    const cue = WORD_CUES.find((c) => t >= c.t0 && t < c.t1);
    if (cue) {
      const popAge = t - cue.t0;
      const sc = popAge < 0.1 ? 1.12 - (popAge / 0.1) * 0.12 : 1.0;
      CAP_EL.textContent = cue.text;
      CAP_EL.style.opacity = "1";
      CAP_EL.style.transform = `scale(${sc.toFixed(3)})`;
    } else {
      CAP_EL.style.opacity = "0";
    }
  }
};
"""
