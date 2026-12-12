/**
 * BLOCKTOON STORYTIME 3D — 10 Reusable Low-Poly Suburban & Indoor 3D Environments.
 * Bright saturated colors, modular props, trees, sidewalks, roads, and clean geometry.
 */
window.BlocktoonEnvs = (function () {
  function mat(hex, roughness = 0.72) {
    return new THREE.MeshStandardMaterial({ color: hex, roughness, metalness: 0.02 });
  }

  function addLowPolyTree(g, x, z, scale = 1.0) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.20 * scale, 1.1 * scale, 7), mat("#5C3A21"));
    trunk.position.set(x, 0.55 * scale, z); trunk.castShadow = true; g.add(trunk);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.85 * scale, 1.5 * scale, 7), mat("#166534"));
    crown.position.set(x, 1.65 * scale, z); crown.castShadow = true; g.add(crown);
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.62 * scale, 1.1 * scale, 7), mat("#15803D"));
    top.position.set(x, 2.35 * scale, z); top.castShadow = true; g.add(top);
  }

  function addHouse(g, x, z, wallCol, roofCol) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.6, 3.2), mat(wallCol));
    body.position.set(x, 1.3, z); body.castShadow = true; body.receiveShadow = true; g.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.7, 1.5, 4), mat(roofCol));
    roof.position.set(x, 3.35, z); roof.rotation.y = Math.PI / 4; roof.castShadow = true; g.add(roof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.3, 0.1), mat("#451A03"));
    door.position.set(x, 0.65, z + 1.62); g.add(door);
    const winMat = new THREE.MeshStandardMaterial({ color: "#FBBF24", emissive: "#F59E0B", emissiveIntensity: 0.45, roughness: 0.4 });
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.7, 0.1), winMat);
    win.position.set(x + 0.95, 1.45, z + 1.62); g.add(win);
  }

  function createAllBlocktoonEnvs(scene) {
    const envs = {};

    // 1. SUBURBAN STREET (Muted Dusk-Lit Palette)
    {
      const g = new THREE.Group();
      const grass = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), mat("#24472B", 0.88));
      grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; g.add(grass);
      const road = new THREE.Mesh(new THREE.PlaneGeometry(36, 4.2), mat("#1E293B", 0.85));
      road.rotation.x = -Math.PI / 2; road.position.set(0, 0.01, 1.2); road.receiveShadow = true; g.add(road);
      const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(36, 0.08, 1.6), mat("#64748B", 0.85));
      sidewalk.position.set(0, 0.04, -1.6); sidewalk.receiveShadow = true; g.add(sidewalk);
      addHouse(g, -4.5, -5.2, "#8D7B68", "#7F1D1D");
      addHouse(g, 0.2, -5.4, "#4A6572", "#1E3A8A");
      addHouse(g, 4.9, -5.2, "#6D4C5E", "#831843");
      addLowPolyTree(g, -2.3, -3.4, 1.0);
      addLowPolyTree(g, 2.7, -3.5, 1.1);
      addLowPolyTree(g, 6.8, -3.2, 0.9);
      envs.suburban_street = g;
    }

    // 2. CLASSROOM
    {
      const g = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), mat("#78350F"));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(14, 5, 0.3), mat("#334155"));
      wall.position.set(0, 2.5, -3.2); wall.receiveShadow = true; g.add(wall);
      const board = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.7, 0.1), mat("#14532D"));
      board.position.set(0, 2.1, -3.02); g.add(board);
      [-1.8, 0, 1.8].forEach((dx) => {
        const desk = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.68, 0.7), mat("#92400E"));
        desk.position.set(dx, 0.34, 0.5); desk.castShadow = true; g.add(desk);
      });
      envs.classroom = g;
    }

    // 3. PLAYGROUND
    {
      const g = new THREE.Group();
      const grass = new THREE.Mesh(new THREE.PlaneGeometry(32, 32), mat("#24472B"));
      grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; g.add(grass);
      const sandbox = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 3.2), mat("#B45309"));
      sandbox.position.set(-2.2, 0.06, -1.8); g.add(sandbox);
      const slideRamp = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.12, 2.6), mat("#991B1B"));
      slideRamp.position.set(2.0, 0.85, -1.5); slideRamp.rotation.x = 0.52; slideRamp.castShadow = true; g.add(slideRamp);
      addLowPolyTree(g, -4.5, -4.0, 1.2);
      addLowPolyTree(g, 4.5, -4.2, 1.1);
      envs.playground = g;
    }

    // 4. HOUSE INTERIOR
    {
      const g = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), mat("#5C3A21"));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(14, 5, 0.3), mat("#334155"));
      wall.position.set(0, 2.5, -3.2); g.add(wall);
      const rug = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.04, 2.6), mat("#1E3A8A"));
      rug.position.set(0, 0.02, 0.2); g.add(rug);
      const sofa = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 1.0), mat("#831843"));
      sofa.position.set(0, 0.42, -1.8); sofa.castShadow = true; g.add(sofa);
      envs.house_interior = g;
    }

    // 5. BEDROOM
    {
      const g = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), mat("#5C3A21"));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(12, 5, 0.3), mat("#1E293B"));
      wall.position.set(0, 2.5, -3.0); g.add(wall);
      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.55, 2.4), mat("#6366F1"));
      bed.position.set(-1.6, 0.28, -1.4); bed.castShadow = true; g.add(bed);
      const desk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.72, 0.8), mat("#F8FAFC"));
      desk.position.set(1.8, 0.36, -2.1); g.add(desk);
      envs.bedroom = g;
    }

    // 6. KITCHEN
    {
      const g = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), mat("#E2E8F0"));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(12, 5, 0.3), mat("#DCFCE7"));
      wall.position.set(0, 2.5, -3.0); g.add(wall);
      const counter = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.9, 0.9), mat("#38BDF8"));
      counter.position.set(0, 0.45, -2.3); g.add(counter);
      const table = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.75, 1.1), mat("#B45309"));
      table.position.set(0, 0.38, 0.5); g.add(table);
      envs.kitchen = g;
    }

    // 7. PARK
    {
      const g = new THREE.Group();
      const grass = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), mat("#22C55E"));
      grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; g.add(grass);
      const path = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 24), mat("#FDE68A"));
      path.rotation.x = -Math.PI / 2; path.position.y = 0.01; g.add(path);
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.55, 0.6), mat("#92400E"));
      bench.position.set(-2.1, 0.28, -1.2); g.add(bench);
      addLowPolyTree(g, -3.5, -4.0, 1.3);
      addLowPolyTree(g, 3.2, -3.2, 1.2);
      addLowPolyTree(g, 2.8, -7.0, 1.4);
      envs.park = g;
    }

    // 8. CITY STREET
    {
      const g = new THREE.Group();
      const road = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), mat("#334155"));
      road.rotation.x = -Math.PI / 2; road.receiveShadow = true; g.add(road);
      const curb = new THREE.Mesh(new THREE.BoxGeometry(36, 0.1, 3.5), mat("#CBD5E1"));
      curb.position.set(0, 0.05, -2.5); g.add(curb);
      [[-4.5, "#3B82F6", 6.5], [0.0, "#F59E0B", 8.0], [4.5, "#10B981", 5.8]].forEach(([bx, col, bh]) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(3.8, bh, 3.4), mat(col));
        b.position.set(bx, bh / 2, -6.0); b.castShadow = true; g.add(b);
      });
      envs.city_street = g;
    }

    // 9. RESTAURANT
    {
      const g = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), mat("#FFFBEB"));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(14, 5, 0.3), mat("#FEE2E2"));
      wall.position.set(0, 2.5, -3.2); g.add(wall);
      [-1.8, 1.8].forEach((tx) => {
        const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.75, 16), mat("#EF4444"));
        tbl.position.set(tx, 0.38, -0.5); g.add(tbl);
      });
      envs.restaurant = g;
    }

    // 10. OFFICE
    {
      const g = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), mat("#CBD5E1"));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(14, 5, 0.3), mat("#F8FAFC"));
      wall.position.set(0, 2.5, -3.2); g.add(wall);
      const desk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.74, 1.0), mat("#0EA5E9"));
      desk.position.set(0, 0.37, -1.0); g.add(desk);
      const mon = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.06), mat("#0F172A"));
      mon.position.set(0, 1.05, -1.2); g.add(mon);
      envs.office = g;
    }

    // 11. RAILWAY PLATFORM / NIGHT STATION
    // Keep the protagonist on a clear platform while the track, columns, clock,
    // and arrival board establish the location behind them without intersecting
    // the character's ground plane.
    {
      const g = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), mat("#334155", 0.9));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(18, 5.5, 0.35), mat("#334155"));
      wall.position.set(0, 2.75, -5.55); wall.receiveShadow = true; g.add(wall);
      const train = new THREE.Mesh(new THREE.BoxGeometry(12, 2.15, 1.15), mat("#0F4C5C", 0.46));
      train.position.set(0, 1.45, -4.35); train.castShadow = true; train.receiveShadow = true; g.add(train);
      const trainStripe = new THREE.Mesh(new THREE.BoxGeometry(12.02, 0.18, 1.17), mat("#F59E0B", 0.45));
      trainStripe.position.set(0, 0.78, -4.34); g.add(trainStripe);
      [-4.4, -2.2, 0, 2.2, 4.4].forEach((x) => {
        const glassMat = new THREE.MeshStandardMaterial({ color: "#BFDBFE", emissive: "#2563EB", emissiveIntensity: 0.3, roughness: 0.2 });
        const windowMesh = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.78, 0.035), glassMat);
        windowMesh.position.set(x, 1.78, -3.755); g.add(windowMesh);
      });
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(17, 0.22, 4.2), mat("#475569"));
      canopy.position.set(0, 5.15, -3.35); canopy.castShadow = true; g.add(canopy);
      const platformEdge = new THREE.Mesh(new THREE.BoxGeometry(16, 0.08, 0.22), mat("#FBBF24"));
      platformEdge.position.set(0, 0.06, -1.55); g.add(platformEdge);
      const trackBed = new THREE.Mesh(new THREE.BoxGeometry(16, 0.14, 2.2), mat("#0F172A"));
      trackBed.position.set(0, -0.02, -3.05); g.add(trackBed);
      [-0.62, 0.62].forEach((x) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 2.35), mat("#94A3B8", 0.32));
        rail.position.set(x, 0.08, -3.05); rail.castShadow = true; g.add(rail);
      });
      [-7.2, 7.2].forEach((x) => {
        const column = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.8, 0.42), mat("#475569"));
        column.position.set(x, 2.4, -3.55); column.castShadow = true; g.add(column);
      });
      const board = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.72, 0.16), mat("#0F766E"));
      board.position.set(0, 3.45, -3.88); board.castShadow = true; g.add(board);
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 0.58), mat("#92400E"));
      bench.position.set(-2.2, 0.72, -2.35); bench.castShadow = true; g.add(bench);
      [-2.85, -1.55].forEach((x) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.65, 0.12), mat("#64748B"));
        leg.position.set(x, 0.34, -2.35); g.add(leg);
      });
      const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.54, 24), mat("#F8FAFC"));
      clockFace.position.set(3.6, 3.35, -3.96); g.add(clockFace);
      envs.train_station = g;
    }

    // Story-specific reusable locations prevent every unknown setting from
    // collapsing into the default office set.
    {
      const g = new THREE.Group();
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 26), mat("#765B45"));
      ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(30, 15), new THREE.MeshStandardMaterial({ color: "#176B87", roughness: 0.35, metalness: 0.12 }));
      sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.02, -7); g.add(sea);
      const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(5.8, 1), mat("#665047"));
      // Keep the rock face behind the dialogue plane. Its former position at
      // z=-1.5 put a wide, opaque boulder between the camera and protagonist,
      // producing a full-frame brown shot in both coastal story beats.
      // A single centered cliff read as a giant brown foreground mound and
      // created a black horizon band. Place a smaller headland to one side so
      // the keeper, sea and lighthouse remain the visual focus.
      cliff.scale.set(0.62, 0.26, 0.38); cliff.position.set(-7.0, 1.2, -7.0); cliff.castShadow = false; g.add(cliff);
      envs.coastal_cliff = g;
    }
    {
      const g = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), mat("#D8CDBB"));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
      // A rear wall and lantern windows read as the inside of the tower. The
      // former 10 m hollow cylinder wrapped around the camera and filled the
      // top of the vertical frame with a cropped ceiling-like yellow shape.
      const wall = new THREE.Mesh(new THREE.BoxGeometry(10, 5.2, 0.25), mat("#E6E0D2"));
      wall.position.set(0, 2.6, -4.0); wall.receiveShadow = true; g.add(wall);
      [-2.5, 2.5].forEach((x) => {
        const window = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.8, 0.08), mat("#527C91"));
        window.position.set(x, 2.9, -3.84); g.add(window);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.14, 0.3), mat("#263746", 0.4));
        sill.position.set(x, 1.45, -3.72); g.add(sill);
      });
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.9, 12), new THREE.MeshStandardMaterial({ color: "#FDE68A", emissive: "#F59E0B", emissiveIntensity: 0.7, transparent: true, opacity: 0.82 }));
      lens.position.set(0, 2.8, -3.45); g.add(lens);
      envs.lighthouse_interior = g;
    }
    {
      const g = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), mat("#594637"));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(16, 5.4, 0.3), mat("#334155"));
      wall.position.set(0, 2.7, -4.1); g.add(wall);
      [-4.5, 0, 4.5].forEach((x) => {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.7, 3.3, 0.55), mat("#70452D"));
        shelf.position.set(x, 1.7, -3.65); g.add(shelf);
        [0.6, 1.45, 2.3].forEach((y, row) => {
          const books = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.62, 0.38), mat(["#8D3A32", "#355C68", "#A6783F"][row]));
          books.position.set(x, y, -3.28); g.add(books);
        });
      });
      envs.archive_room = g;
    }
    {
      const g = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), mat("#71624B"));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(14, 5.5, 0.28), mat("#374151"));
      wall.position.set(0, 2.75, -4); g.add(wall);
      const board = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.6, 0.15), mat("#D7C69A"));
      board.position.set(0, 3.95, -3.8); g.add(board);
      envs.map_room = g;
    }
    {
      const g = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), mat("#75624D"));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(16, 5.5, 0.25), mat("#46515A"));
      backWall.position.set(0, 2.75, -4.8); backWall.receiveShadow = true; g.add(backWall);
      const bench = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 0.8), mat("#805333"));
      bench.position.set(0, 0.82, -3.6); bench.castShadow = true; g.add(bench);
      const benchLegs = [-1.35, 1.35].map((x) => new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 0.14), mat("#59391F")));
      benchLegs.forEach((leg, i) => { leg.position.set(i ? 1.35 : -1.35, 0.39, -3.6); g.add(leg); });
      const pegboard = new THREE.Mesh(new THREE.BoxGeometry(3.7, 1.55, 0.12), mat("#B78B5F"));
      pegboard.position.set(0, 2.55, -4.55); g.add(pegboard);
      envs.workshop = g;
    }

    Object.values(envs).forEach((grp) => { grp.visible = false; scene.add(grp); });
    return envs;
  }

  return { createAllBlocktoonEnvs };
})();
