/**
 * Stylized 3D/2D Hybrid Environments:
 * 1) old_town_night (cobblestones, flickering lanterns, clock tower, LUMEN CINEMA)
 * 2) kitchen_morning (breakfast table, 2 cups, shelf with scratched photo)
 * 3) bedroom_evening (desk lamp, floor papers, L-U-M animated shadow wall)
 * 4) playground_night (rainy playground, swaying swing, glowing shell)
 * 5) cinema_hall (vintage seats, dust volumetric cone, 8mm cinema screen, booth)
 * 6) projection_booth (amber workbench & LAST SUMMER film canister)
 * 7) cinema_basement & storm_memory (height marks MIRA-11/ARI-4, flood water, exit slit)
 * 8) sunrise_street (golden dawn dome, rooftops, puddles)
 */
window.HybridEnvs = (function () {
  function makeProceduralTex(width, height, drawFn) {
    const c = document.createElement("canvas");
    c.width = width; c.height = height;
    drawFn(c.getContext("2d"), width, height);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function createCobbleTex() {
    return makeProceduralTex(512, 512, (ctx, w, h) => {
      ctx.fillStyle = "#111827";
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 32) {
        const off = (y / 32) % 2 === 0 ? 0 : 20;
        for (let x = -20; x < w; x += 44) {
          const shade = 28 + ((x * 13 + y * 7) % 20);
          ctx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 20})`;
          ctx.beginPath();
          ctx.roundRect(x + off + 2, y + 2, 38, 26, 6);
          ctx.fill();
        }
      }
    });
  }

  function createWoodTex() {
    return makeProceduralTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = "#523424";
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 8) {
        ctx.fillStyle = (y / 8) % 2 === 0 ? "rgba(25,12,6,0.16)" : "rgba(255,220,180,0.05)";
        ctx.fillRect(0, y, w, 4);
      }
    });
  }

  function createHeightMarksTex() {
    return makeProceduralTex(512, 512, (ctx, w, h) => {
      ctx.fillStyle = "#1E293B"; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#334155"; ctx.lineWidth = 4;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath(); ctx.moveTo(0, i * 90); ctx.lineTo(w, i * 90); ctx.stroke();
      }
      ctx.fillStyle = "#E2E8F0"; ctx.font = "bold 40px monospace";
      ctx.fillText("MIRA — 11", 110, 160);
      ctx.fillRect(90, 175, 220, 6);
      ctx.fillStyle = "#FDE68A";
      ctx.fillText("ARI — 4", 110, 340);
      ctx.fillRect(90, 355, 200, 6);
    });
  }

  function createAllEnvironments(scene) {
    const envs = {};
    const cobbleTex = createCobbleTex();
    cobbleTex.repeat.set(6, 18);
    const woodTex = createWoodTex();
    woodTex.repeat.set(2, 2);

    // Shared Screen Canvas for Cinema & Living Room
    const screenCanvas = document.createElement("canvas");
    screenCanvas.width = 640; screenCanvas.height = 360;
    const screenCtx = screenCanvas.getContext("2d");
    const screenTex = new THREE.CanvasTexture(screenCanvas);

    // Wall Letters Canvas ("L - U - M")
    const wallLumCanvas = document.createElement("canvas");
    wallLumCanvas.width = 512; wallLumCanvas.height = 256;
    const wallLumCtx = wallLumCanvas.getContext("2d");
    const wallLumTex = new THREE.CanvasTexture(wallLumCanvas);

    // 1. OLD TOWN STREET (NIGHT) + SUNRISE REUSE
    const buildStreet = (isSunrise) => {
      const g = new THREE.Group();
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(24, 60),
        new THREE.MeshStandardMaterial({
          map: cobbleTex,
          roughness: isSunrise ? 0.25 : 0.18,
          metalness: 0.25,
          color: isSunrise ? "#9A7B68" : "#64748B",
        })
      );
      ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);

      // Puddles
      const puddleMat = new THREE.MeshStandardMaterial({
        color: isSunrise ? "#F59E0B" : "#1E3A5F",
        roughness: 0.04, metalness: 0.8, transparent: true, opacity: 0.65,
      });
      [[0.2, -5.0], [-0.4, -2.0], [0.5, -10.5]].forEach(([px, pz]) => {
        const p = new THREE.Mesh(new THREE.CircleGeometry(1.1, 20), puddleMat);
        p.rotation.x = -Math.PI / 2; p.position.set(px, 0.01, pz); g.add(p);
      });

      // Crooked Stylized Town Houses along left/right
      const houseColors = isSunrise ? ["#D97706", "#B45309", "#92400E"] : ["#334155", "#1E293B", "#273549"];
      const lamps = [];
      for (let i = 0; i < 6; i++) {
        const z = 4 - i * 4.5;
        [-4.2, 4.2].forEach((x, sideIdx) => {
          const h = 5.2 + ((i + sideIdx) % 3) * 1.1;
          const b = new THREE.Mesh(
            new THREE.BoxGeometry(3.4, h, 4.0),
            new THREE.MeshToonMaterial({ color: houseColors[(i + sideIdx) % houseColors.length] })
          );
          b.position.set(x, h / 2, z); b.castShadow = true; b.receiveShadow = true; g.add(b);
          const roof = new THREE.Mesh(new THREE.ConeGeometry(2.7, 2.0, 4), new THREE.MeshToonMaterial({ color: isSunrise ? "#7C2D12" : "#3F2E2A" }));
          roof.position.set(x, h + 1.0, z); roof.rotation.y = Math.PI / 4; g.add(roof);

          // Glowing warm windows
          const win = new THREE.Mesh(
            new THREE.PlaneGeometry(0.9, 1.1),
            new THREE.MeshBasicMaterial({ color: isSunrise ? "#FDE68A" : (i % 2 === 0 ? "#FBBF24" : "#334155") })
          );
          win.position.set(x + (sideIdx === 0 ? 1.72 : -1.72), 2.4, z);
          win.rotation.y = sideIdx === 0 ? Math.PI / 2 : -Math.PI / 2;
          g.add(win);
        });

        // Vintage Streetlamps
        if (i % 2 === 0) {
          const lx = (i % 4 === 0) ? 2.1 : -2.1;
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.6, 8), new THREE.MeshToonMaterial({ color: "#0F172A" }));
          post.position.set(lx, 1.8, z); g.add(post);
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), new THREE.MeshBasicMaterial({ color: "#FDE047" }));
          bulb.position.set(lx, 3.65, z); g.add(bulb);
          const halo = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3.6, 16, 1, true), new THREE.MeshBasicMaterial({ color: "#FBBF24", transparent: true, opacity: isSunrise ? 0.04 : 0.10, depthWrite: false, side: THREE.DoubleSide }));
          halo.position.set(lx, 1.8, z); g.add(halo);
          const pt = new THREE.PointLight("#FBBF24", isSunrise ? 0.6 : 2.8, 10);
          pt.position.set(lx, 3.5, z); g.add(pt);
          lamps.push({ bulb, halo, pt });
        }
      }

      // Distant Clock Tower
      const tower = new THREE.Mesh(new THREE.BoxGeometry(2.8, 13, 2.8), new THREE.MeshToonMaterial({ color: isSunrise ? "#92400E" : "#1E293B" }));
      tower.position.set(-5.5, 6.5, -26); g.add(tower);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(2.1, 4.5, 4), new THREE.MeshToonMaterial({ color: "#0F172A" }));
      spire.position.set(-5.5, 15.2, -26); spire.rotation.y = Math.PI / 4; g.add(spire);

      // LUMEN CINEMA Facade at z = -19.5
      const cinema = new THREE.Mesh(new THREE.BoxGeometry(6.8, 7.2, 4.0), new THREE.MeshToonMaterial({ color: isSunrise ? "#78350F" : "#1E1B2E" }));
      cinema.position.set(0, 3.6, -21); g.add(cinema);
      const marquee = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.0, 1.2), new THREE.MeshBasicMaterial({ color: isSunrise ? "#F59E0B" : "#1E293B" }));
      marquee.position.set(0, 4.3, -18.6); g.add(marquee);
      const signTextCanvas = document.createElement("canvas");
      signTextCanvas.width = 512; signTextCanvas.height = 128;
      const sctx = signTextCanvas.getContext("2d");
      sctx.fillStyle = "#0F172A"; sctx.fillRect(0, 0, 512, 128);
      sctx.strokeStyle = "#F59E0B"; sctx.lineWidth = 6; sctx.strokeRect(6, 6, 500, 116);
      sctx.fillStyle = "#FEF08A"; sctx.font = "bold 46px Georgia, serif"; sctx.textAlign = "center";
      sctx.fillText("LUMEN CINEMA", 256, 80);
      const signPlate = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.85), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(signTextCanvas) }));
      signPlate.position.set(0, 4.3, -17.98); g.add(signPlate);

      if (isSunrise) {
        const sunOrb = new THREE.Mesh(new THREE.SphereGeometry(4.5, 24, 24), new THREE.MeshBasicMaterial({ color: "#FEF08A" }));
        sunOrb.position.set(2, 7.5, -45); g.add(sunOrb);
      }
      g.userData = { lamps, marquee };
      return g;
    };

    envs.old_town_night = buildStreet(false);
    envs.sunrise_street = buildStreet(true);

    // 2. KITCHEN / HOUSE INTERIOR (Cozy Dark Oak + Window Mullions + Teacups + Photo)
    const buildKitchen = () => {
      const g = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ color: "#3B2820", roughness: 0.75 }));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(10, 5, 0.3), new THREE.MeshToonMaterial({ color: "#2D3B4E" }));
      backWall.position.set(0, 2.5, -2.5); g.add(backWall);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.8), new THREE.MeshBasicMaterial({ color: "#FEF3C7" }));
      win.position.set(1.5, 2.1, -2.33); g.add(win);
      // Window frame mullions
      const barH = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.06, 0.05), new THREE.MeshToonMaterial({ color: "#1E293B" }));
      barH.position.set(1.5, 2.1, -2.30); g.add(barH);
      const barV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.85, 0.05), new THREE.MeshToonMaterial({ color: "#1E293B" }));
      barV.position.set(1.5, 2.1, -2.30); g.add(barV);
      // Table + 2 Cups + Saucers
      const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.09, 1.2), new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.52 }));
      tableTop.position.set(0, 0.78, 0); tableTop.receiveShadow = true; g.add(tableTop);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.78, 0.9), new THREE.MeshToonMaterial({ color: "#3E2519" }));
      leg.position.set(0, 0.39, 0); g.add(leg);
      [-0.35, 0.35].forEach((cx) => {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.11, 12), new THREE.MeshToonMaterial({ color: "#F1F5F9" }));
        cup.position.set(cx, 0.89, 0); g.add(cup);
      });
      // Shelf with turned Family Photo Frame
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.35), new THREE.MeshToonMaterial({ color: "#451A03" }));
      shelf.position.set(-2.5, 1.35, -2.2); g.add(shelf);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.04), new THREE.MeshToonMaterial({ color: "#B45309" }));
      frame.position.set(-2.5, 1.56, -2.2); g.add(frame);
      // Wall Screen projection plane for Scene 10
      const wallProj = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.9), new THREE.MeshBasicMaterial({ map: screenTex }));
      wallProj.position.set(-0.2, 1.65, -2.32); wallProj.visible = false; g.add(wallProj);
      g.userData = { wallProj };
      return g;
    };
    envs.kitchen_morning = buildKitchen();

    // 3. BEDROOM EVENING + "L-U-M" WALL
    const buildBedroom = () => {
      const g = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshStandardMaterial({ color: "#3E2723", roughness: 0.7 }));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(9, 4.5, 0.25), new THREE.MeshToonMaterial({ color: "#334155" }));
      wall.position.set(0, 2.25, -2.0); g.add(wall);
      const lumPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshBasicMaterial({ map: wallLumTex, transparent: true }));
      lumPlane.position.set(-0.85, 1.55, -1.86); g.add(lumPlane);
      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 2.2), new THREE.MeshToonMaterial({ color: "#1E3A8A" }));
      bed.position.set(-2.2, 0.28, -0.5); g.add(bed);
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.4, 0.1), new THREE.MeshToonMaterial({ color: "#451A03" }));
      door.position.set(1.8, 1.2, -1.85); g.add(door);
      const lamp = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.28, 12), new THREE.MeshBasicMaterial({ color: "#FDE047" }));
      lamp.position.set(1.1, 0.85, 0.2); g.add(lamp);
      g.userData = { lumPlane, lamp };
      return g;
    };
    envs.bedroom_evening = buildBedroom();

    // 4. PLAYGROUND NIGHT
    const buildPlayground = () => {
      const g = new THREE.Group();
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.25, color: "#475569" }));
      ground.rotation.x = -Math.PI / 2; g.add(ground);
      // Swing Frame
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.8, 10), new THREE.MeshToonMaterial({ color: "#475569" }));
      bar.rotation.z = Math.PI / 2; bar.position.set(-1.0, 2.8, -1.0); g.add(bar);
      [-2.2, 0.2].forEach((px) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 3.0, 10), new THREE.MeshToonMaterial({ color: "#334155" }));
        post.position.set(px, 1.45, -1.0); g.add(post);
      });
      const swingPivot = new THREE.Group();
      swingPivot.position.set(-1.0, 2.8, -1.0); g.add(swingPivot);
      [-0.25, 0.25].forEach((rx) => {
        const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 2.1, 6), new THREE.MeshBasicMaterial({ color: "#94A3B8" }));
        chain.position.set(rx, -1.05, 0); swingPivot.add(chain);
      });
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.05, 0.28), new THREE.MeshToonMaterial({ color: "#78350F" }));
      seat.position.set(0, -2.1, 0); swingPivot.add(seat);
      const shell = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.07, 7), new THREE.MeshBasicMaterial({ color: "#FFFFFF" }));
      shell.position.set(0, -2.04, 0); swingPivot.add(shell);
      g.userData = { swingPivot, shell };
      return g;
    };
    envs.playground_night = buildPlayground();

    // 5. LUMEN CINEMA HALL + SCREEN + BEAM
    const buildCinema = () => {
      const g = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 26), new THREE.MeshStandardMaterial({ color: "#1E1B24", roughness: 0.8 }));
      floor.rotation.x = -Math.PI / 2; g.add(floor);
      const aisle = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 24), new THREE.MeshStandardMaterial({ color: "#7F1D1D", roughness: 0.9 }));
      aisle.rotation.x = -Math.PI / 2; aisle.position.y = 0.01; g.add(aisle);
      // Cinema Screen at z = -10.0 + Frame Border
      const frame = new THREE.Mesh(new THREE.BoxGeometry(10.1, 5.8, 0.2), new THREE.MeshToonMaterial({ color: "#090D16" }));
      frame.position.set(0, 3.2, -9.95); g.add(frame);
      const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 5.4), new THREE.MeshBasicMaterial({ map: screenTex }));
      screenMesh.position.set(0, 3.2, -9.8); g.add(screenMesh);
      // Velvet Seat Rows with backrests & cushions
      const seatMat = new THREE.MeshToonMaterial({ color: "#6B1A23" });
      for (let r = 0; r < 6; r++) {
        const z = -6.0 + r * 2.2;
        [-4.0, -2.8, 2.8, 4.0].forEach((x) => {
          const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.42, 0.56), seatMat);
          base.position.set(x, 0.24, z); g.add(base);
          const back = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, 0.14), seatMat);
          back.position.set(x, 0.62, z + 0.22); back.rotation.x = 0.08; g.add(back);
        });
      }
      // Side Arched Walls & Sconces
      [-7.2, 7.2].forEach((x) => {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.5, 8, 26), new THREE.MeshToonMaterial({ color: "#1F1D2B" }));
        w.position.set(x, 4, 0); g.add(w);
      });
      // Overhead Projector + Volumetric Light Beam
      const proj = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 1.2), new THREE.MeshToonMaterial({ color: "#334155" }));
      proj.position.set(0, 4.8, 8.6); g.add(proj);
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(4.6, 18.6, 24, 1, true),
        new THREE.MeshBasicMaterial({ color: "#FDE68A", transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
      );
      beam.rotation.x = Math.PI / 2 + 0.08;
      beam.position.set(0, 4.0, -0.5);
      g.add(beam);
      g.userData = { screenMesh, beam };
      return g;
    };
    envs.cinema_hall = buildCinema();

    // 6. PROJECTION BOOTH
    const buildBooth = () => {
      const g = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshStandardMaterial({ color: "#1E1B24" }));
      floor.rotation.x = -Math.PI / 2; g.add(floor);
      const desk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.85, 1.0), new THREE.MeshToonMaterial({ color: "#451A03" }));
      desk.position.set(-0.2, 0.42, -0.6); g.add(desk);
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 20), new THREE.MeshToonMaterial({ color: "#94A3B8" }));
      can.position.set(-0.2, 0.89, -0.6); g.add(can);
      return g;
    };
    envs.projection_booth = buildBooth();

    // 7 & 8. BASEMENT & STORM MEMORY (with rising flood water + height marks + exit light slit)
    const buildBasement = (isMemory) => {
      const g = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ color: isMemory ? "#422006" : "#0F172A" }));
      floor.rotation.x = -Math.PI / 2; g.add(floor);
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 3.8, 1.6),
        new THREE.MeshToonMaterial({ map: createHeightMarksTex() })
      );
      pillar.position.set(-1.3, 1.9, -2.0); g.add(pillar);
      const redDoor = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.3, 0.15), new THREE.MeshToonMaterial({ color: "#991B1B" }));
      redDoor.position.set(1.8, 1.15, -3.0); g.add(redDoor);
      const exitSlit = new THREE.Mesh(
        new THREE.PlaneGeometry(1.4, 0.12),
        new THREE.MeshBasicMaterial({ color: "#FEF9C3" })
      );
      exitSlit.position.set(1.8, 0.07, -2.9); exitSlit.visible = !isMemory; g.add(exitSlit);

      const water = new THREE.Mesh(
        new THREE.PlaneGeometry(14, 14),
        new THREE.MeshStandardMaterial({ color: isMemory ? "#0284C7" : "#0369A1", transparent: true, opacity: 0.72, roughness: 0.08 })
      );
      water.rotation.x = -Math.PI / 2; water.position.y = 0.05; g.add(water);
      g.userData = { water, exitSlit };
      return g;
    };
    envs.cinema_basement = buildBasement(false);
    envs.storm_memory = buildBasement(true);

    // 9. EMPTY TITLE / CREDITS STAGE
    envs.title_card = new THREE.Group();

    Object.values(envs).forEach((grp) => { grp.visible = false; scene.add(grp); });
    return { envs, screenCanvas, screenCtx, screenTex, wallLumCanvas, wallLumCtx, wallLumTex };
  }

  return { createAllEnvironments };
})();
