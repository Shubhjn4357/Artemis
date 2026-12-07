/**
 * BLOCKTOON 3D — Transport Vehicles (Car, Truck, Plane, Tank, Boat, Ship),
 * Procedural Landscape/World Map Generator, Visual Physics (Rain, Snow, Sun, Water),
 * and Node-Based Custom PBR Material Compiler.
 */
window.WorldVehiclesFX = (function () {
  function mat(hex, roughness = 0.65, metalness = 0.05) {
    return new THREE.MeshStandardMaterial({ color: hex, roughness, metalness });
  }

  function buildVehicle(type, colorHex = "#EF4444") {
    const g = new THREE.Group();
    const bodyMat = mat(colorHex, 0.42, 0.15);
    const wheelMat = mat("#0F172A", 0.85, 0.05);
    const glassMat = new THREE.MeshStandardMaterial({ color: "#BAE6FD", roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.78 });

    if (type === "car" || type === "truck") {
      const len = type === "truck" ? 3.2 : 2.1;
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.55, len), bodyMat);
      chassis.position.y = 0.45; chassis.castShadow = true; g.add(chassis);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.48, type === "truck" ? 0.95 : 1.15), type === "truck" ? bodyMat : glassMat);
      cab.position.set(0, 0.92, type === "truck" ? len * 0.25 : -0.05); cab.castShadow = true; g.add(cab);
      [[-0.58, -len * 0.3], [0.58, -len * 0.3], [-0.58, len * 0.3], [0.58, len * 0.3]].forEach(([wx, wz]) => {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 12), wheelMat);
        w.rotation.z = Math.PI / 2; w.position.set(wx, 0.24, wz); w.castShadow = true; g.add(w);
      });
    } else if (type === "plane") {
      const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 2.8, 12), bodyMat);
      fuse.rotation.x = Math.PI / 2; fuse.position.y = 1.4; fuse.castShadow = true; g.add(fuse);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.08, 0.7), mat("#F8FAFC", 0.4));
      wing.position.set(0, 1.4, 0.1); wing.castShadow = true; g.add(wing);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.65, 0.5), bodyMat);
      tail.position.set(0, 1.75, -1.2); g.add(tail);
      const prop = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.09, 0.04), mat("#FACC15", 0.3, 0.4));
      prop.position.set(0, 1.4, 1.45); g.add(prop);
      g.userData.propeller = prop;
    } else if (type === "tank") {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.65, 2.5), mat("#4D7C0F", 0.75, 0.2));
      hull.position.y = 0.48; hull.castShadow = true; g.add(hull);
      const turret = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.48, 1.15), mat("#3F6212", 0.7, 0.25));
      turret.position.set(0, 1.02, 0.0); turret.castShadow = true; g.add(turret);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6, 10), mat("#1E293B", 0.4, 0.6));
      barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 1.04, 1.25); g.add(barrel);
      const treads = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.36, 2.6), wheelMat);
      treads.position.y = 0.20; g.add(treads);
    } else if (type === "boat" || type === "ship") {
      const s = type === "ship" ? 1.8 : 1.0;
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.3 * s, 0.55 * s, 2.8 * s), bodyMat);
      hull.position.y = 0.25 * s; hull.castShadow = true; g.add(hull);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.95 * s, 0.65 * s, 1.1 * s), mat("#F8FAFC"));
      cabin.position.set(0, 0.78 * s, -0.2 * s); g.add(cabin);
      if (type === "ship") {
        const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.9, 10), mat("#F59E0B"));
        stack.position.set(0, 1.9, -0.4); g.add(stack);
      }
    }
    return g;
  }

  function compileNodePBRMaterial(nodeSpec) {
    if (!nodeSpec) return null;
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const ctx = c.getContext("2d");
    const base = nodeSpec.baseColor || "#3B82F6";
    const sec = nodeSpec.secondaryColor || "#1E293B";
    const pat = nodeSpec.pattern || "solid";

    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);

    if (pat === "checker") {
      ctx.fillStyle = sec;
      for (let y = 0; y < 256; y += 32) {
        for (let x = 0; x < 256; x += 32) {
          if (((x / 32) + (y / 32)) % 2 === 0) ctx.fillRect(x, y, 32, 32);
        }
      }
    } else if (pat === "stripes") {
      ctx.fillStyle = sec;
      for (let y = 0; y < 256; y += 32) ctx.fillRect(0, y, 256, 16);
    } else if (pat === "noise") {
      for (let i = 0; i < 600; i++) {
        ctx.fillStyle = i % 2 ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.12)";
        ctx.fillRect((i * 73) % 250, (i * 137) % 250, 8, 8);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: nodeSpec.roughness ?? 0.5,
      metalness: nodeSpec.metalness ?? 0.1,
      emissive: new THREE.Color(nodeSpec.emissiveColor || base),
      emissiveIntensity: nodeSpec.emissive ?? 0.05,
    });
  }

  function buildProceduralWorld(cfg) {
    const g = new THREE.Group();
    const seed = Number(cfg?.seed ?? 42) || 42;
    const biome = cfg?.biome || "suburbs";
    const treeCount = Math.min(40, Number(cfg?.trees ?? 14));
    const bldCount = Math.min(20, Number(cfg?.buildings ?? 6));

    let s = seed;
    const rand = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

    const gndCols = {
      suburbs: "#4ADE80", city: "#64748B", forest: "#15803D",
      ocean_coast: "#FDE68A", desert: "#F59E0B", snowy_peaks: "#E2E8F0",
    };
    const terrainGeo = new THREE.PlaneGeometry(46, 46, 20, 20);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const dist = Math.sqrt(x * x + z * z);
      // Keep center stage flat for clean character walking, hills in outer ring
      const hill = dist > 5.5 ? (Math.sin(x * 0.25 + seed) * Math.cos(z * 0.25) * 1.4 + 0.6) : 0;
      pos.setY(i, biome === "city" ? 0 : Math.max(0, hill));
    }
    terrainGeo.computeVertexNormals();
    const terrain = new THREE.Mesh(terrainGeo, mat(gndCols[biome] || "#4ADE80", 0.85));
    terrain.receiveShadow = true; g.add(terrain);

    // Procedural Buildings
    const bCols = ["#FEF08A", "#BAE6FD", "#FBCFE8", "#DDD6FE", "#FED7AA"];
    for (let i = 0; i < bldCount; i++) {
      const ang = (i / Math.max(1, bldCount)) * Math.PI * 2 + rand() * 0.4;
      const rad = 7.5 + rand() * 6.0;
      const bh = biome === "city" ? 4.5 + rand() * 5.0 : 2.4 + rand() * 1.4;
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, bh, 2.6),
        mat(bCols[Math.floor(rand() * bCols.length)])
      );
      b.position.set(Math.cos(ang) * rad, bh / 2, Math.sin(ang) * rad - 2);
      b.castShadow = true; b.receiveShadow = true; g.add(b);
    }

    // Procedural Trees
    const leafCol = biome === "snowy_peaks" ? "#F8FAFC" : biome === "desert" ? "#65A30D" : "#22C55E";
    for (let i = 0; i < treeCount; i++) {
      const ang = rand() * Math.PI * 2;
      const rad = 4.8 + rand() * 11.0;
      const tx = Math.cos(ang) * rad, tz = Math.sin(ang) * rad - 1.5;
      const sc = 0.8 + rand() * 0.7;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * sc, 0.18 * sc, 1.0 * sc, 6), mat("#78350F"));
      trunk.position.set(tx, 0.5 * sc, tz); trunk.castShadow = true; g.add(trunk);
      const top = new THREE.Mesh(new THREE.ConeGeometry(0.75 * sc, 1.7 * sc, 7), mat(leafCol));
      top.position.set(tx, 1.7 * sc, tz); top.castShadow = true; g.add(top);
    }
    return g;
  }

  function createWeatherFX(scene) {
    // Snow & Rain particle buffer + Animated Water + Glowing Sun Orb
    const count = 500;
    const base = new Float32Array(count * 3);
    const pos = new Float32Array(count * 3);
    let s = 9001;
    const rand = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let i = 0; i < count; i++) {
      base[i * 3] = (rand() - 0.5) * 20;
      base[i * 3 + 1] = rand() * 11;
      base[i * 3 + 2] = (rand() - 0.5) * 20;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const rainMat = new THREE.PointsMaterial({ color: "#BAE6FD", size: 0.06, transparent: true, opacity: 0.65 });
    const snowMat = new THREE.PointsMaterial({ color: "#FFFFFF", size: 0.14, transparent: true, opacity: 0.9 });
    const particles = new THREE.Points(geo, rainMat);
    particles.visible = false;
    scene.add(particles);

    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 46),
      new THREE.MeshStandardMaterial({ color: "#0EA5E9", roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.72 })
    );
    water.rotation.x = -Math.PI / 2; water.visible = false; scene.add(water);

    const sunOrb = new THREE.Mesh(
      new THREE.SphereGeometry(2.2, 20, 20),
      new THREE.MeshBasicMaterial({ color: "#FEF08A" })
    );
    sunOrb.position.set(10, 14, -28); scene.add(sunOrb);

    // Soft Additive Bloom Halo Sprite for Sun & Dusk Glow
    const bc = document.createElement("canvas");
    bc.width = 128; bc.height = 128;
    const bctx = bc.getContext("2d");
    const bg = bctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    bg.addColorStop(0, "rgba(254, 240, 138, 0.85)");
    bg.addColorStop(0.35, "rgba(251, 146, 60, 0.35)");
    bg.addColorStop(1, "rgba(251, 146, 60, 0.0)");
    bctx.fillStyle = bg; bctx.fillRect(0, 0, 128, 128);
    const bloomSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(bc),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }));
    bloomSprite.scale.set(14, 14, 1);
    sunOrb.add(bloomSprite);

    return { particles, geo, base, rainMat, snowMat, water, sunOrb, bloomSprite };
  }

  function updateWeatherFX(fx, weather, t, lightRig) {
    if (!fx) return;
    const w = weather || {};
    const hasSnow = (w.snow || 0) > 0.05;
    const hasRain = !hasSnow && (w.rain || 0) > 0.05;
    fx.particles.visible = hasSnow || hasRain;
    if (fx.particles.visible) {
      fx.particles.material = hasSnow ? fx.snowMat : fx.rainMat;
      const arr = fx.geo.attributes.position.array;
      const spd = hasSnow ? 1.8 * (w.snow || 1) : 7.8 * (w.rain || 1);
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] = fx.base[i] + (hasSnow ? Math.sin(t * 1.5 + i) * 0.45 : 0);
        arr[i + 1] = ((fx.base[i + 1] - t * spd) % 11 + 11) % 11;
        arr[i + 2] = fx.base[i + 2];
      }
      fx.geo.attributes.position.needsUpdate = true;
    }

    const wLvl = Number(w.waterLevel ?? 0);
    fx.water.visible = wLvl > 0.02 || hasRain;
    if (fx.water.visible) {
      fx.water.position.y = wLvl > 0.02 ? (wLvl + Math.sin(t * 2.5) * 0.03) : 0.015;
      fx.water.material.opacity = wLvl > 0.02 ? 0.72 : 0.22;
      fx.water.material.roughness = 0.08;
      fx.water.material.metalness = 0.45;
    }

    const sunInt = Number(w.sunIntensity ?? 1.35);
    const sunElev = Number(w.sunElevation ?? 8);
    fx.sunOrb.visible = sunInt > 0.3;
    fx.sunOrb.position.y = sunElev;
    if (fx.bloomSprite) {
      const pulse = 13.5 + Math.sin(t * 2.0) * 0.8;
      fx.bloomSprite.scale.set(pulse, pulse, 1);
    }
    if (lightRig?.key && w.sunIntensity !== undefined) {
      lightRig.key.intensity = sunInt;
      lightRig.key.position.y = Math.max(3, sunElev * 0.8);
    }
  }

  function buildStoryProp(type, t, spec = {}) {
    const g = new THREE.Group();
    if (type === "earth_spin" || type === "earth_stop") {
      // Procedural Earth with ocean, continents & atmosphere glow
      const c = document.createElement("canvas");
      c.width = 256; c.height = 128;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#1D4ED8"; ctx.fillRect(0, 0, 256, 128);
      ctx.fillStyle = "#22C55E";
      [[40, 35, 34, 24], [110, 45, 42, 32], [185, 30, 38, 28], [75, 85, 28, 20], [200, 82, 26, 22]].forEach(([x, y, rw, rh]) => {
        ctx.beginPath(); ctx.ellipse(x, y, rw, rh, 0.3, 0, Math.PI * 2); ctx.fill();
      });
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.fillRect(0, 0, 256, 12); ctx.fillRect(0, 116, 256, 12);
      const earthMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(c), roughness: 0.45, metalness: 0.05 });
      const earth = new THREE.Mesh(new THREE.SphereGeometry(0.95, 28, 22), earthMat);
      const isStop = type === "earth_stop";
      // Spin smoothly, then brake to a halt at t=0.6s with red shockwave ripple!
      const spinAngle = isStop ? (t < 0.6 ? t * 4.5 : 0.6 * 4.5) : t * 2.2;
      earth.rotation.y = spinAngle;
      earth.rotation.z = 0.41;
      earth.position.y = 1.15;
      g.add(earth);
      const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.03, 24, 18), new THREE.MeshBasicMaterial({ color: "#38BDF8", transparent: true, opacity: 0.24, side: THREE.BackSide }));
      atmo.position.y = 1.15; g.add(atmo);
      // Deep-space 3D starfield dome surrounding the camera (kurzgesagt skill)
      const starCount = 360;
      const starPos = new Float32Array(starCount * 3);
      let stSeed = 4242;
      const sRand = () => { stSeed = (stSeed * 16807) % 2147483647; return (stSeed - 1) / 2147483646; };
      for (let i = 0; i < starCount; i++) {
        const theta = sRand() * Math.PI * 2;
        const phi = Math.acos(2 * sRand() - 1);
        const rad = 16 + sRand() * 14;
        starPos[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
        starPos[i * 3 + 1] = rad * Math.cos(phi) + 1.2;
        starPos[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
      const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: "#F8FAFC", size: 0.22, transparent: true, opacity: 0.92 }));
      g.add(stars);
      if (isStop && t >= 0.55) {
        const rp = ((t - 0.55) * 1.8) % 1.0;
        const ripple = new THREE.Mesh(new THREE.RingGeometry(0.95 + rp * 1.4, 1.05 + rp * 1.4, 32), new THREE.MeshBasicMaterial({ color: "#EF4444", transparent: true, opacity: 1.0 - rp, side: THREE.DoubleSide }));
        ripple.position.y = 1.15; g.add(ripple);
      }
    } else if (type === "moon_close") {
      const moon = new THREE.Mesh(new THREE.SphereGeometry(1.15, 24, 18), mat("#CBD5E1", 0.9, 0.02));
      moon.position.set(0, 2.2 - Math.min(0.8, t * 0.35), -1.8);
      g.add(moon);
    } else if (type === "sun_vanish") {
      const s = Math.max(0.05, 1.0 - Math.max(0, t - 0.8) * 0.9);
      const sun = new THREE.Mesh(new THREE.SphereGeometry(0.85 * s, 24, 18), new THREE.MeshBasicMaterial({ color: "#FDE047" }));
      sun.position.set(0, 1.85, -1.2); g.add(sun);
    } else if (type === "sound_waves") {
      for (let i = 0; i < 3; i++) {
        const rp = (t * 1.2 + i * 0.33) % 1.0;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.35 + rp * 1.4, 0.03, 10, 32), new THREE.MeshBasicMaterial({ color: "#38BDF8", transparent: true, opacity: 1.0 - rp }));
        ring.position.set(0, 1.15, 0.1); g.add(ring);
      }
    } else if (type === "time_clock" || type === "time_reverse") {
      const face = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.08, 28), mat("#F8FAFC", 0.3));
      face.rotation.x = Math.PI / 2; face.position.y = 1.45; g.add(face);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.73, 0.045, 10, 28), mat("#F59E0B", 0.3, 0.5));
      rim.position.y = 1.45; g.add(rim);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.48, 0.04), mat("#EF4444"));
      hand.position.set(0, 1.45, 0.06);
      hand.rotation.z = type === "time_reverse" ? t * 3.5 : -t * 2.5;
      g.add(hand);
    } else if (type === "teleport_portal") {
      const portal = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.08, 14, 32), new THREE.MeshBasicMaterial({ color: "#A855F7" }));
      portal.position.set(0, 1.15, -0.35); portal.rotation.z = t * 3.0; g.add(portal);
      const core = new THREE.Mesh(new THREE.CircleGeometry(0.78, 28), new THREE.MeshBasicMaterial({ color: "#38BDF8", transparent: true, opacity: 0.45 + Math.sin(t * 6) * 0.15, side: THREE.DoubleSide }));
      core.position.set(0, 1.15, -0.35); g.add(core);
    } else if (type === "gravity_float") {
      [[-0.7, 0.4], [0.65, 0.8], [-0.3, 1.1], [0.4, 0.3]].forEach(([rx, spd], idx) => {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18), mat("#94A3B8", 0.8));
        rock.position.set(rx, 0.35 + ((t * spd + idx * 0.4) % 1.8), -0.3);
        rock.rotation.set(t * 1.5, t * 2.0, 0);
        g.add(rock);
      });
    } else if (type === "electricity_off") {
      const bolt = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.95, 4), new THREE.MeshBasicMaterial({ color: t < 1.0 ? "#FACC15" : "#334155" }));
      bolt.position.set(0, 1.55, 0.1); bolt.rotation.z = 0.25; g.add(bolt);
    } else if (type === "brain_waves") {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 18, 14), new THREE.MeshStandardMaterial({ color: "#EC4899", emissive: "#EC4899", emissiveIntensity: 0.45 + Math.sin(t * 8) * 0.25, roughness: 0.3 }));
      orb.position.set(0, 1.75, 0.0); g.add(orb);
    } else if (type === "tech_schematic" || type === "signal_rings" || type === "binary_packets") {
      // Dark-grid technical explainer schematic inspired by TechSimplified
      const grid = new THREE.GridHelper(8, 16, 0x84cc16, 0x1e293b);
      grid.position.y = 0.02; g.add(grid);
      const hub = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 0.65), new THREE.MeshStandardMaterial({ color: "#111827", emissive: "#84CC16", emissiveIntensity: 0.28, roughness: 0.3, metalness: 0.5 }));
      hub.position.set(0, 0.95, 0); hub.rotation.y = t * 0.9; g.add(hub);
      for (let i = 0; i < 3; i++) {
        const rp = (t * 1.1 + i * 0.33) % 1.0;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55 + rp * 1.35, 0.025, 10, 32), new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? "#A3E635" : "#38BDF8", transparent: true, opacity: 1.0 - rp }));
        ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.95, 0); g.add(ring);
      }
      if (type === "binary_packets") {
        for (let k = 0; k < 6; k++) {
          const ang = t * 2.2 + (k * Math.PI) / 3;
          const pkt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), new THREE.MeshBasicMaterial({ color: k % 2 === 0 ? "#A3E635" : "#FFFFFF" }));
          pkt.position.set(Math.cos(ang) * 1.15, 0.95 + Math.sin(t * 3 + k) * 0.18, Math.sin(ang) * 1.15);
          g.add(pkt);
        }
      }
    }
    return g;
  }

  return { buildVehicle, buildStoryProp, compileNodePBRMaterial, buildProceduralWorld, createWeatherFX, updateWeatherFX };
})();
