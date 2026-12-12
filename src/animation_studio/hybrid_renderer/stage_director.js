/**
 * Master Stage Director (Stateless Deterministic Frame Evaluator).
 * Evaluates scene graph, eased camera paths, LightingSystem, CharAnimator,
 * deterministic rain/particles, and Rec.709 HUD compositing at any timestamp.
 */
window.HybridDirector = (function () {
  let renderer, scene, camera, lightRig, envBundle, blocktoonEnvs, chars = {}, blocktoonChars = {}, shadowAri, shadowMira;
  let rainGeo, rainPoints, rainBasePositions, isAnimatic = false, studioPreset = "hybrid";
  let weatherFX = null, procWorldGroup = null, procWorldKey = "", vehicleGroup = null, lastMatKey = "";
  let glbCache = {};
  const INDOOR_ENVS = new Set(["classroom", "house_interior", "bedroom", "kitchen", "restaurant", "office", "lighthouse_interior", "archive_room", "map_room", "workshop"]);

  function _registerGltf(key, gltf) {
    const model = gltf.scene;
    model.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
    model.visible = false;
    if (scene) scene.add(model);
    const anims = gltf.animations || [];
    const mixer = anims.length > 0 ? new THREE.AnimationMixer(model) : null;
    const rawBox = new THREE.Box3().setFromObject(model);
    const rawSize = rawBox.getSize(new THREE.Vector3());
    const rawH = Math.max(0.001, rawSize.x, rawSize.y, rawSize.z);
    const normScale = 1.55 / rawH;
    glbCache[key] = { model, mixer, anims, activeName: "", normScale };
  }

  function _pickGlbClip(entry, desiredClip) {
    if (!entry.mixer || !entry.anims || entry.anims.length === 0) return;
    const want = String(desiredClip || "walk").toLowerCase();
    const prefs = want.includes("walk") ? ["walk", "run", "survey", "idle"]
      : want.includes("run") ? ["run", "walk", "idle"]
      : want.includes("scared") || want.includes("surprised") ? ["jump", "no", "idle", "survey"]
      : want.includes("happy") || want.includes("wave") ? ["wave", "thumbsup", "yes", "walk", "idle"]
      : ["idle", "survey", "standing", "walk"];
    let chosen = entry.anims.find((a) => !a.name.toLowerCase().includes("dance") && !a.name.toLowerCase().includes("samba")) || entry.anims[0];
    for (const kw of prefs) {
      const m = entry.anims.find((a) => a.name.toLowerCase().includes(kw));
      if (m) { chosen = m; break; }
    }
    if (entry.activeName !== chosen.name) {
      entry.mixer.stopAllAction();
      entry.mixer.clipAction(chosen).play();
      entry.activeName = chosen.name;
    }
  }

  function preloadGlbBase64(key, b64) {
    if (!window.THREE || !THREE.GLTFLoader || glbCache[key]) return Promise.resolve(key);
    const bin = atob(b64);
    const buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    return new Promise((resolve) => {
      new THREE.GLTFLoader().parse(buf.buffer, "", (gltf) => { _registerGltf(key, gltf); resolve(key); }, () => resolve(null));
    });
  }

  function preloadGlbAssets(urls) {
    if (!window.THREE || !THREE.GLTFLoader || !Array.isArray(urls)) return Promise.resolve([]);
    const loader = new THREE.GLTFLoader();
    return Promise.all(urls.map((url) => new Promise((resolve) => {
      if (glbCache[url]) return resolve(url);
      loader.load(url, (gltf) => { _registerGltf(url, gltf); resolve(url); }, undefined, () => resolve(null));
    })));
  }

  function init(bibleOrCast, width, height, animaticMode = false, preset = "hybrid") {
    isAnimatic = animaticMode;
    studioPreset = preset;
    const webglCanvas = document.getElementById("webgl");
    renderer = new THREE.WebGLRenderer({ canvas: webglCanvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(width, height);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);

    lightRig = window.LightingSystem.createRig(renderer, scene);

    if (preset === "blocktoon") {
      blocktoonEnvs = window.BlocktoonEnvs.createAllBlocktoonEnvs(scene);
      weatherFX = window.WorldVehiclesFX.createWeatherFX(scene);
      vehicleGroup = new THREE.Group();
      scene.add(vehicleGroup);
      const castList = Array.isArray(bibleOrCast) ? bibleOrCast : (bibleOrCast.cast || []);
      castList.forEach((dna) => {
        const rig = window.BlocktoonRig.buildBlocktoonCharacter(dna);
        rig.root.visible = false;
        scene.add(rig.root);
        blocktoonChars[dna.id] = rig;
      });
      return;
    }

    envBundle = window.HybridEnvs.createAllEnvironments(scene);

    Object.entries(bibleOrCast.characters).forEach(([cid, spec]) => {
      const rig = window.HybridChars.buildCharacterRig(cid, spec, animaticMode);
      rig.root.visible = false;
      scene.add(rig.root);
      chars[cid] = rig;
    });

    shadowAri = window.HybridChars.buildSentientShadowRig(1.0, false);
    shadowMira = window.HybridChars.buildSentientShadowRig(0.86, true);
    scene.add(shadowAri.root, shadowMira.root);

    // Deterministic Seeded Rain Particle Field (LCG PRNG — 100% reproducible)
    const count = 650;
    const pos = new Float32Array(count * 3);
    rainBasePositions = new Float32Array(count * 3);
    let seed = 1337;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let i = 0; i < count; i++) {
      const x = (rand() - 0.5) * 18;
      const y = rand() * 10;
      const z = (rand() - 0.5) * 26 - 6;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      rainBasePositions[i * 3] = x; rainBasePositions[i * 3 + 1] = y; rainBasePositions[i * 3 + 2] = z;
    }
    rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    rainPoints = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: "#BAE6FD", size: 0.065, transparent: true, opacity: 0.52 }));
    scene.add(rainPoints);
  }

  function renderBlocktoonFrame(shot, localTime, dialogueLine, speechEnergy, viseme) {
    const C = window.AnimCore;
    const BC = window.BlocktoonClips;
    const WV = window.WorldVehiclesFX;
    const p = C.clamp01(localTime / Math.max(0.1, shot.dur || 4.0));
    const easeP = C.evalEasing("ease_in_out", p);

    window.LightingSystem.applyMood(lightRig, shot.mood || "blocktoon_daylight", shot.env || "suburban_street", localTime, false);

    // Procedural World vs Named Preset Environment (hidden on pure space/kurzgesagt shots)
    const useProc = Boolean(shot.world && shot.world.enabled);
    Object.entries(blocktoonEnvs).forEach(([k, g]) => { g.visible = (!shot.hide_env && !useProc && k === (shot.env || "suburban_street")); });
    if (useProc) {
      const wKey = JSON.stringify(shot.world);
      if (wKey !== procWorldKey) {
        procWorldKey = wKey;
        if (procWorldGroup) scene.remove(procWorldGroup);
        procWorldGroup = WV.buildProceduralWorld(shot.world);
        scene.add(procWorldGroup);
      }
      procWorldGroup.visible = true;
    } else if (procWorldGroup) {
      procWorldGroup.visible = false;
    }

    // Visual Physics & Weather (Rain, Snow, Water, Sun)
    WV.updateWeatherFX(weatherFX, shot.weather, localTime, lightRig);
    // The procedural sun sprite is an outdoor background cue; indoors it read
    // as a huge cropped prop at the top of the frame. Keep indoor locations
    // lit by the scene rig without drawing the outdoor sun orb.
    if (weatherFX?.sunOrb && INDOOR_ENVS.has(shot.env || "")) weatherFX.sunOrb.visible = false;

    // Spawned 3D Transport Vehicles & Context-Aware Story Props
    while (vehicleGroup.children.length > 0) vehicleGroup.remove(vehicleGroup.children[0]);
    (shot.vehicles || []).forEach((vSpec) => {
      const vm = WV.buildVehicle(vSpec.type || "car", vSpec.color || "#EF4444");
      const vp = vSpec.pos || [1.8, 0, -1.2];
      vm.position.set(vp[0], vp[1], vp[2]);
      vm.rotation.y = vSpec.rot_y || 0;
      if (vm.userData.propeller) vm.userData.propeller.rotation.z = localTime * 18.0;
      vehicleGroup.add(vm);
    });
    (shot.story_props || []).forEach((sp) => {
      const propMesh = WV.buildStoryProp(sp.type, localTime, sp);
      const pp = sp.pos || [0, 0, -0.8];
      propMesh.position.set(pp[0], pp[1], pp[2]);
      if (sp.scale) propMesh.scale.set(sp.scale, sp.scale, sp.scale);
      vehicleGroup.add(propMesh);
    });

    // Optional Node-Based Custom PBR Material Override
    if (shot.pbr_node) {
      const mk = JSON.stringify(shot.pbr_node);
      if (mk !== lastMatKey) {
        lastMatKey = mk;
        const customMat = WV.compileNodePBRMaterial(shot.pbr_node);
        const targetRig = blocktoonChars[(shot.actors && shot.actors[0]?.char) || ""];
        if (targetRig && customMat && targetRig.torso.children[0]) {
          targetRig.torso.children[0].material = customMat;
        }
      }
    }

    Object.values(glbCache).forEach((entry) => { if (entry.model) entry.model.visible = false; });
    const dynamicObjects = [];
    (shot.glb_assets || []).forEach((gSpec) => {
      const entry = glbCache[gSpec.url];
      if (!entry || !entry.model) return;
      entry.model.visible = true;
      const gp = gSpec.pos || [0, 0, 0];
      const gto = gSpec.to_pos || gp;
      const gs = (entry.normScale || 1.0) * (gSpec.userScale || 1.0);
      entry.model.position.set(C.lerp(gp[0], gto[0], easeP), C.lerp(gp[1], gto[1], easeP), C.lerp(gp[2], gto[2], easeP));
      entry.model.scale.set(gs, gs, gs);
      entry.model.rotation.set(gSpec.rot_x || 0, gSpec.rot_y || 0, gSpec.rot_z || 0);
      _pickGlbClip(entry, gSpec.clip || "walk");
      if (entry.mixer) entry.mixer.setTime(localTime * (gSpec.speed || 1.0));
      dynamicObjects.push(entry.model);
    });

    Object.values(blocktoonChars).forEach((r) => { r.root.visible = false; });
    const actors = shot.actors || [];
    actors.forEach((a) => {
      const rig = blocktoonChars[a.char];
      if (!rig) return;
      if (shot.flat_character) {
        if (!rig.root.userData.paperCutoutReady) {
          rig.root.traverse((node) => {
            if (!node.isMesh || !node.material) return;
            const source = Array.isArray(node.material) ? node.material[0] : node.material;
            const color = source.color ? source.color.clone() : new THREE.Color("#e8dfd0");
            const toon = new THREE.MeshToonMaterial({ color, side: THREE.DoubleSide });
            node.material = Array.isArray(node.material) ? node.material.map(() => toon.clone()) : toon;
            node.castShadow = false;
          });
          rig.root.userData.paperCutoutReady = true;
        }
        // A thin, flat-shaded rig keeps the cast visually illustrated while
        // leaving the location, props, parallax and camera fully 3D.
        rig.root.scale.set(1, 1, 0.09);
      } else {
        rig.root.scale.set(1, 1, 1);
      }
      rig.root.visible = true;
      const pos = a.pos || [0, 0, 0];
      const toPos = a.to_pos || pos;
      rig.root.position.set(C.lerp(pos[0], toPos[0], easeP), C.lerp(pos[1], toPos[1], easeP), C.lerp(pos[2], toPos[2], easeP));
      rig.root.rotation.y = a.rot_y || 0;
      BC.applyClip(rig, a.clip || "idle", p, localTime, a.speed || 1.0);
      const isSpeaking = Boolean(dialogueLine && dialogueLine.char === a.char);
      BC.applyFacialAndViseme(rig, a.emotion || "neutral", viseme, speechEnergy, localTime, isSpeaking);
      dynamicObjects.push(rig.root);
    });

    // Deterministic Box3 Ground-Snapping, Boundary Clamp & AABB Collision Separation
    const bounds = { minX: -3.2, maxX: 3.2, minZ: -2.4, maxZ: 2.2 };
    const boxes = dynamicObjects.map((obj) => {
      const b = new THREE.Box3().setFromObject(obj);
      if (isFinite(b.min.y)) obj.position.y -= b.min.y;
      obj.position.x = Math.max(bounds.minX, Math.min(bounds.maxX, obj.position.x));
      obj.position.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, obj.position.z));
      return new THREE.Box3().setFromObject(obj);
    });
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        if (a.max.x > b.min.x && a.min.x < b.max.x && a.max.z > b.min.z && a.min.z < b.max.z) {
          const penX = Math.min(a.max.x - b.min.x, b.max.x - a.min.x);
          const penZ = Math.min(a.max.z - b.min.z, b.max.z - a.min.z);
          if (penX <= penZ * 1.8) {
            const dir = dynamicObjects[i].position.x <= dynamicObjects[j].position.x ? -1 : 1;
            dynamicObjects[i].position.x += dir * (penX * 0.5 + 0.08);
            dynamicObjects[j].position.x -= dir * (penX * 0.5 + 0.08);
          } else {
            const dir = dynamicObjects[i].position.z <= dynamicObjects[j].position.z ? -1 : 1;
            dynamicObjects[i].position.z += dir * (penZ * 0.5 + 0.08);
            dynamicObjects[j].position.z -= dir * (penZ * 0.5 + 0.08);
          }
        }
      }
    }

    // Dynamic Moving Camera tracking character's live position across the shot
    const preset = BC.CAMERA_PRESETS[shot.camera_preset || "medium"] || BC.CAMERA_PRESETS.medium;
    // Keep dialogue actor as the camera target when Forma/GLB props are staged
    // before the character in the scene graph.
    const primaryObj = (actors.length && blocktoonChars[actors[0].char])
      ? blocktoonChars[actors[0].char].root
      : dynamicObjects[0];
    const focus = shot.focus || (
      shot.camera_preset === "two_shot"
        ? [0, 0, 0]
        : (primaryObj ? [primaryObj.position.x, 0, primaryObj.position.z] : (actors[0]?.pos || [0, 0, 0]))
    );
    const baseOff = [focus[0] + preset.offset[0], focus[1] + preset.offset[1], focus[2] + preset.offset[2]];
    const camName = shot.camera_preset || "medium";
    const defaultSweep = camName.includes("close") ? [-0.20, 0.03, 0.14, 0.20, -0.02, -0.14]
      : camName === "low_angle" ? [-0.18, -0.06, 0.18, 0.18, 0.10, -0.12]
      : camName === "wide" || camName === "two_shot" ? [-0.26, 0.06, 0.18, 0.26, 0.0, -0.10]
      : [-0.24, 0.04, 0.18, 0.24, -0.02, -0.16];
    const cameraMoves = {
      dolly_in: [[0.0, 0.0, 0.55], [0.0, 0.0, -0.32]],
      // Close-up presets are already tight; keep the push subtle so faces and
      // subtitle-safe margins remain inside the vertical frame.
      push_in: [[0.0, 0.0, 0.16], [0.0, 0.0, -0.05]],
      pull_back: [[0.0, 0.0, -0.30], [0.0, 0.0, 0.62]],
      tracking: [[-0.52, 0.0, 0.08], [0.52, 0.0, -0.08]],
      tilt: [[0.0, -0.28, 0.02], [0.0, 0.36, 0.02]],
      pan_left: [[0.48, 0.0, 0.0], [-0.48, 0.0, 0.0]],
      pan_right: [[-0.48, 0.0, 0.0], [0.48, 0.0, 0.0]],
      orbit: [[0.42, 0.0, 0.20], [-0.42, 0.0, 0.20]],
      static: [[0.0, 0.0, 0.0], [0.0, 0.0, 0.0]],
    };
    const movement = String(shot.camera_movement || "gentle_pan").toLowerCase();
    const move = cameraMoves[movement];
    const fromDelta = move ? move[0] : defaultSweep.slice(0, 3);
    const toDelta = move ? move[1] : defaultSweep.slice(3, 6);
    const fromOff = shot.cam?.from || [baseOff[0] + fromDelta[0], baseOff[1] + fromDelta[1], baseOff[2] + fromDelta[2]];
    const toOff = shot.cam?.to || [baseOff[0] + toDelta[0], baseOff[1] + toDelta[1], baseOff[2] + toDelta[2]];
    const look = shot.cam?.look || [focus[0] + preset.lookOffset[0], focus[1] + preset.lookOffset[1], focus[2] + preset.lookOffset[2]];

    const punchBoost = shot.punch_in ? (1.0 + 0.12 * C.evalEasing("spring", Math.min(1, localTime * 3.0))) : 1.0;
    camera.fov = (shot.cam?.fov || preset.fov || 40) / punchBoost;
    camera.updateProjectionMatrix();
    camera.position.set(C.lerp(fromOff[0], toOff[0], easeP), C.lerp(fromOff[1], toOff[1], easeP), C.lerp(fromOff[2], toOff[2], easeP));
    camera.lookAt(look[0], look[1], look[2]);

    renderer.render(scene, camera);

    const out = document.getElementById("composite");
    const octx = out.getContext("2d");
    octx.drawImage(renderer.domElement, 0, 0);
    const hud = document.getElementById("hud");
    window.HybridFX.renderStorytimeSubtitles(hud.getContext("2d"), hud.width, hud.height, dialogueLine, localTime, shot.sub_config, shot);
    octx.drawImage(hud, 0, 0);
    return out.toDataURL("image/jpeg", 0.90);
  }

  function renderFrame(shot, localTime, dialogueLine, speechEnergy, viseme) {
    if (studioPreset === "blocktoon") {
      return renderBlocktoonFrame(shot, localTime, dialogueLine, speechEnergy, viseme);
    }
    const C = window.AnimCore;
    const p = C.clamp01(localTime / Math.max(0.1, shot.dur));
    const easeP = C.evalEasing("ease_in_out", p);

    window.LightingSystem.applyMood(lightRig, shot.mood, shot.env, localTime, Boolean(shot.lightning));

    Object.entries(envBundle.envs).forEach(([k, g]) => { g.visible = (k === shot.env); });
    const activeEnv = envBundle.envs[shot.env];

    if (activeEnv && activeEnv.userData.swingPivot) {
      activeEnv.userData.swingPivot.rotation.x = shot.swing_active ? Math.sin(localTime * 2.1) * 0.30 : 0;
    }
    if (activeEnv && activeEnv.userData.water) {
      activeEnv.userData.water.position.y = (shot.water_level || 0.08) + Math.sin(localTime * 2.8) * 0.025;
    }
    if (activeEnv && activeEnv.userData.beam) {
      activeEnv.userData.beam.visible = Boolean(shot.projector_on);
    }
    if (activeEnv && activeEnv.userData.wallProj) {
      activeEnv.userData.wallProj.visible = Boolean(shot.screen_mode);
    }
    if (shot.screen_mode) {
      window.HybridFX.drawHomeMovieScreen(envBundle.screenCtx, shot.screen_mode, localTime);
      envBundle.screenTex.needsUpdate = true;
    }
    if (shot.draw_letters) {
      const ctx = envBundle.wallLumCtx;
      ctx.clearRect(0, 0, 512, 256);
      ctx.font = "bold 96px Georgia, serif";
      ctx.fillStyle = "#F8FAFC";
      const shown = shot.draw_letters.slice(0, Math.floor(easeP * (shot.draw_letters.length + 2)));
      ctx.fillText(shown, 40, 150);
      envBundle.wallLumTex.needsUpdate = true;
    }

    // Stateless deterministic rain evaluation
    rainPoints.visible = Boolean(shot.rain && shot.rain > 0);
    if (rainPoints.visible) {
      const arr = rainGeo.attributes.position.array;
      const dropSpeed = 7.2 * (shot.rain || 0.7);
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] = ((rainBasePositions[i + 1] - localTime * dropSpeed) % 10 + 10) % 10;
      }
      rainGeo.attributes.position.needsUpdate = true;
    }

    // Smooth Ease-In-Out Camera Path + Controlled Handheld Motion
    const camSpec = shot.cam || { from: [0, 1.5, 5], to: [0, 1.5, 5], look: [0, 1.1, 0], fov: 42 };
    const shake = camSpec.shake || 0.005;
    camera.fov = camSpec.fov || 42;
    camera.updateProjectionMatrix();
    camera.position.set(
      C.lerp(camSpec.from[0], camSpec.to[0], easeP) + Math.sin(localTime * 2.6) * shake,
      C.lerp(camSpec.from[1], camSpec.to[1], easeP) + Math.cos(localTime * 2.1) * shake,
      C.lerp(camSpec.from[2], camSpec.to[2], easeP)
    );
    const look = camSpec.look || [0, 1.0, 0];
    camera.lookAt(look[0], look[1], look[2]);

    // Update Actors & Sentient Shadows via CharAnimator
    Object.values(chars).forEach((r) => { r.root.visible = false; });
    const ariActor = (shot.actors || []).find((a) => a.char === "ARI" || a.char === "YOUNG_ARI");
    (shot.actors || []).forEach((a) => {
      const rig = chars[a.char];
      if (!rig) return;
      const talking = Boolean(dialogueLine && dialogueLine.char === a.char);
      window.CharAnimator.animateActor(rig, a, p, localTime, talking, speechEnergy);
    });
    window.CharAnimator.animateShadow(shadowAri, shot.shadows?.ari, ariActor, p, localTime);
    window.CharAnimator.animateShadow(shadowMira, shot.shadows?.mira, ariActor, p, localTime);

    renderer.render(scene, camera);

    const out = document.getElementById("composite");
    const octx = out.getContext("2d");
    octx.drawImage(renderer.domElement, 0, 0);
    const hud = document.getElementById("hud");
    window.HybridFX.renderHudOverlay(hud.getContext("2d"), hud.width, hud.height, shot, localTime, dialogueLine, isAnimatic);
    octx.drawImage(hud, 0, 0);
    return out.toDataURL("image/jpeg", 0.90);
  }

  return { init, renderFrame, preloadGlbAssets, preloadGlbBase64 };
})();
