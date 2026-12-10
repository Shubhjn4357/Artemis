"""Episode 1 ('The Forbidden Lever') Real Three.js 3D Train World + 2D Expressive Characters."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT_W, OUT_H = 1080, 1920


def _html_3d_scene() -> str:
    """Self-contained Three.js 3D train world + 2D character overlay driven by window.setTime(t)."""
    return """<!DOCTYPE html><html><head><meta charset="utf-8"/>
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body { width:1080px; height:1920px; overflow:hidden; background:#090d1a; font-family:Inter,sans-serif; }
  canvas { position:absolute; inset:0; width:1080px; height:1920px; }
  #char-layer { position:absolute; inset:0; pointer-events:none; display:flex; align-items:flex-end; justify-content:center; padding-bottom:270px; gap:40px; }
  #cap { position:absolute; bottom:155px; left:0; right:0; text-align:center; font-size:78px; font-weight:900; color:#fff; text-shadow:0 8px 28px rgba(0,0,0,0.9); }
</style></head><body>
<div id="char-layer"></div>
<div id="cap"></div>
<script>
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1026);
scene.fog = new THREE.FogExp2(0x0b1026, 0.028);

const camera = new THREE.PerspectiveCamera(48, 1080/1920, 0.1, 200);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(1080, 1920);
renderer.shadowMap.enabled = true;
document.body.prepend(renderer.domElement);

const amb = new THREE.AmbientLight(0x6366f1, 0.85);
scene.add(amb);
const dir = new THREE.DirectionalLight(0xfef3c7, 1.4);
dir.position.set(8, 16, 10);
dir.castShadow = true;
scene.add(dir);
const redLight = new THREE.PointLight(0xef4444, 0, 18);
redLight.position.set(0, 4, 4);
scene.add(redLight);

// Ground & 3D Railway Track (warm sandy ballast matching ref)
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(120, 120),
  new THREE.MeshStandardMaterial({ color: 0x8c6d46, roughness: 0.95 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.3 });
[-1.4, 1.4, 4.2, 7.0].forEach(rx => {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 100), railMat);
  rail.position.set(rx, 0.12, -20);
  scene.add(rail);
});
const tieMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.9 });
for (let z = -60; z < 20; z += 1.4) {
  const tie = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.14, 0.45), tieMat);
  tie.position.set(0, 0.07, z);
  scene.add(tie);
}

// 3D Stylized Train Car
function makeTrain(colorHex, xPos) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 3.6, 18),
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45, metalness: 0.2 })
  );
  body.position.y = 2.6;
  body.castShadow = true;
  g.add(body);
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(3.26, 0.28, 18.02),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
  );
  stripe.position.y = 1.4;
  g.add(stripe);
  const roof = new THREE.Mesh(
    new THREE.CylinderGeometry(1.6, 1.6, 18, 16, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 })
  );
  roof.rotation.z = Math.PI / 2;
  roof.rotation.y = Math.PI / 2;
  roof.position.y = 4.4;
  g.add(roof);
  const bogie = new THREE.Mesh(
    new THREE.BoxGeometry(3.35, 0.55, 14.5),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 })
  );
  bogie.position.y = 0.85;
  g.add(bogie);
  const winMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.55 });
  for (let wz = -6; wz <= 6; wz += 3.0) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(3.28, 1.2, 1.8), winMat);
    w.position.set(0, 3.1, wz);
    g.add(w);
  }
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, metalness: 0.4, roughness: 0.4 });
  const wheels = [];
  [-6, -3, 3, 6].forEach(wz => {
    const wg = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 3.42, 24), wheelMat);
    rim.rotation.z = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 3.48, 16), hubMat);
    hub.rotation.z = Math.PI / 2;
    wg.add(rim); wg.add(hub);
    wg.position.set(0, 0.72, wz);
    g.add(wg);
    wheels.push(wg);
  });
  g.position.x = xPos;
  scene.add(g);
  return { g, wheels };
}

const train1 = makeTrain(0xb91c1c, 0);
const train2 = makeTrain(0x1e293b, 5.6);

function charSVG(role, prop) {
  const coat = role === 'toby' ? '#d97706' : '#166534';
  const hat = role === 'toby' ? '#92400e' : '#14532d';
  const extra = prop === 'key'
    ? '<circle cx="88" cy="112" r="8" fill="#facc15" stroke="#713f12" stroke-width="2.5"/><rect x="94" y="109" width="18" height="5" fill="#facc15"/>'
    : (prop === 'fired' ? '<g transform="rotate(-10 85 110)"><rect x="64" y="92" width="50" height="34" rx="4" fill="#fff" stroke="#111" stroke-width="3"/><text x="69" y="113" font-size="10" font-weight="900" fill="#dc2626">FIRED</text></g>' : '');
  return `<svg width="480" height="660" viewBox="0 0 120 170" style="filter:drop-shadow(0 18px 24px rgba(0,0,0,0.65));">
    <ellipse cx="60" cy="162" rx="28" ry="6" fill="rgba(0,0,0,0.45)"/>
    <path d="M50 122 Q46 142 42 160" fill="none" stroke="#111" stroke-width="5.5" stroke-linecap="round"/>
    <path d="M70 122 Q74 142 78 160" fill="none" stroke="#111" stroke-width="5.5" stroke-linecap="round"/>
    <rect x="36" y="76" width="48" height="48" rx="16" fill="${coat}" stroke="#111" stroke-width="4.5"/>
    <circle cx="60" cy="92" r="2.2" fill="#facc15"/><circle cx="60" cy="104" r="2.2" fill="#facc15"/>
    <path d="M36 92 Q20 102 18 116" fill="none" stroke="#111" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M84 92 Q96 102 100 112" fill="none" stroke="#111" stroke-width="4.5" stroke-linecap="round"/>
    <circle cx="60" cy="46" r="28" fill="#ffffff" stroke="#111" stroke-width="4.5"/>
    <path d="M32 30 Q60 12 88 30 Z" fill="${hat}" stroke="#111" stroke-width="4"/>
    <ellipse cx="49" cy="44" rx="5.5" ry="6.5" fill="#fff" stroke="#111" stroke-width="2.5"/>
    <ellipse cx="71" cy="44" rx="5.5" ry="6.5" fill="#fff" stroke="#111" stroke-width="2.5"/>
    <circle cx="50" cy="45" r="2.5" fill="#111"/><circle cx="70" cy="45" r="2.5" fill="#111"/>
    <path d="M43 35 L54 37 M66 37 L77 35" stroke="#111" stroke-width="3" stroke-linecap="round"/>
    <path d="M48 54 Q60 50 72 54" fill="none" stroke="#111" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M52 60 Q60 57 68 60" fill="none" stroke="#111" stroke-width="2.5" stroke-linecap="round"/>
    ${extra}
  </svg>`;
}

window.setTime = function(t) {
  const ch = document.getElementById('char-layer');
  const cap = document.getElementById('cap');
  train1.wheels.forEach(w => w.rotation.x = t * 8);
  train2.wheels.forEach(w => w.rotation.x = t * 8);
  redLight.intensity = 0;

  if (t < 2.5) {
    // Tight wheel-level 3D tracking shot + red strobe
    camera.position.set(-3.4, 1.05, 5.2 - t * 1.4);
    camera.lookAt(0, 1.0, -1);
    redLight.intensity = (Math.floor(t * 8) % 2 === 0) ? 4.5 : 0.4;
    ch.innerHTML = '';
    cap.textContent = t < 1.3 ? '12:13 AM' : 'RULE BROKEN';
  } else if (t < 10.0) {
    // Tight medium close-up platform shot beside train with 2D Toby & Conductor
    camera.position.set(-4.6, 2.5, 6.2 - (t - 2.5) * 0.2);
    camera.lookAt(-0.6, 2.5, 0);
    ch.innerHTML = charSVG('toby', 'key') + charSVG('cond', 'fired');
    cap.textContent = t < 6.2 ? 'GOLDEN KEY' : "YOU'RE FIRED";
  } else if (t < 22.0) {
    // Parallel 2-train 3D shot
    camera.position.set(2.8, 3.2, 12.0 - (t - 10.0) * 0.45);
    camera.lookAt(2.8, 2.6, -4);
    train2.g.position.z = Math.sin(t * 0.8) * 2.0;
    ch.innerHTML = '';
    cap.textContent = t < 15.5 ? 'CARRIAGE 13' : 'GHOST TRAIN';
  } else if (t < 32.0) {
    // High-angle dramatic 3D train speed shot
    camera.position.set(-6.5, 6.2, 9.0 - (t - 22.0) * 0.4);
    camera.lookAt(1.5, 1.8, -3);
    redLight.intensity = 3.5;
    ch.innerHTML = charSVG('toby', '');
    cap.textContent = t < 27.0 ? 'RED LEVER!' : '2 SECONDS';
  } else {
    // Cliffhanger dark reveal
    camera.position.set(0, 8.0, 14.0);
    camera.lookAt(0, 1.0, 0);
    ch.innerHTML = '';
    cap.textContent = 'PART 2? COMMENT "13"';
  }
  renderer.render(scene, camera);
};
</script></body></html>"""


def build_ep1_storyboard_16(out_path: str, duration: float = 38.0) -> str:
    """Render 16-frame (4x4) Three.js 3D + 2D character storyboard."""
    import cv2, numpy as np
    tmp = Path(out_path).parent / "_ml13_3d_tmp"
    tmp.mkdir(parents=True, exist_ok=True)
    html_path = tmp / "scene.html"
    html_path.write_text(_html_3d_scene(), encoding="utf-8")

    tiles = []
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader"])
        page = browser.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
        page.goto(html_path.as_uri())
        page.wait_for_timeout(400)
        for i in range(16):
            t = (i / 15.0) * (duration - 0.2)
            page.evaluate(f"window.setTime({t:.3f})")
            fp = str(tmp / f"f_{i:02d}.jpg")
            page.screenshot(path=fp, type="jpeg", quality=88)
            img = cv2.resize(cv2.imread(fp), (270, 480), interpolation=cv2.INTER_AREA)
            cv2.rectangle(img, (0, 0), (270, 28), (15, 18, 28), -1)
            cv2.putText(img, f"F{i+1:02d} {t:.1f}s", (8, 20), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA)
            tiles.append(img)
        browser.close()
    grid = np.vstack([np.hstack(tiles[r * 4:(r + 1) * 4]) for r in range(4)])
    cv2.imwrite(out_path, grid)
    return out_path
