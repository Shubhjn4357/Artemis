/**
 * Stylized 3D/2D Hybrid Articulated Character & Sentient Shadow Rigs.
 * Smooth organic Lathe/Capsule proportions, ACES-friendly soft stylized PBR shading,
 * thin subtle 2D ink contour outlines, grounded contact shadows, and seamless 2D faces.
 */
window.HybridChars = (function () {
  let contactTex = null;

  function getContactShadowTex() {
    if (contactTex) return contactTex;
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    g.addColorStop(0, "rgba(4, 7, 15, 0.72)");
    g.addColorStop(0.55, "rgba(4, 7, 15, 0.35)");
    g.addColorStop(1, "rgba(4, 7, 15, 0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    contactTex = new THREE.CanvasTexture(c);
    return contactTex;
  }

  function styleMat(hex, opts = {}) {
    if (opts.animatic) {
      return new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.75,
        metalness: 0.05,
        wireframe: Boolean(opts.wireframe),
      });
    }
    return new THREE.MeshStandardMaterial({
      color: hex,
      roughness: opts.roughness ?? 0.64,
      metalness: opts.metalness ?? 0.04,
      emissive: new THREE.Color(hex),
      emissiveIntensity: opts.emissive ?? 0.07,
      transparent: opts.opacity !== undefined && opts.opacity < 1.0,
      opacity: opts.opacity ?? 1.0,
    });
  }

  function addInkOutline(mesh, scale = 1.022, color = "#10141F") {
    const out = new THREE.Mesh(
      mesh.geometry,
      new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, transparent: true, opacity: 0.68 })
    );
    out.scale.setScalar(scale);
    mesh.add(out);
    return out;
  }

  function buildTorsoLathe(isLongCoat) {
    const pts = isLongCoat
      ? [
          new THREE.Vector2(0.01, -0.08),
          new THREE.Vector2(0.24, -0.06),
          new THREE.Vector2(0.20, 0.14),
          new THREE.Vector2(0.175, 0.32),
          new THREE.Vector2(0.165, 0.44),
          new THREE.Vector2(0.09, 0.49),
          new THREE.Vector2(0.01, 0.50),
        ]
      : [
          new THREE.Vector2(0.01, 0.02),
          new THREE.Vector2(0.185, 0.04),
          new THREE.Vector2(0.18, 0.22),
          new THREE.Vector2(0.175, 0.36),
          new THREE.Vector2(0.16, 0.45),
          new THREE.Vector2(0.09, 0.49),
          new THREE.Vector2(0.01, 0.50),
        ];
    return new THREE.LatheGeometry(pts, 20);
  }

  function buildCharacterRig(charId, charSpec, animaticMode = false) {
    const pal = charSpec.palette;
    const hRatio = (charSpec.height_m || 1.46) / 1.46;
    const root = new THREE.Group();
    root.name = `rig_${charId}`;

    // Contact shadow grounded under feet
    const contact = new THREE.Mesh(
      new THREE.PlaneGeometry(0.75 * hRatio, 0.75 * hRatio),
      new THREE.MeshBasicMaterial({ map: getContactShadowTex(), transparent: true, depthWrite: false })
    );
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = 0.008;
    root.add(contact);

    // 2D Transparent Facial Canvas Overlay
    const faceCanvas = document.createElement("canvas");
    faceCanvas.width = 512; faceCanvas.height = 512;
    const faceCtx = faceCanvas.getContext("2d");
    const faceTex = new THREE.CanvasTexture(faceCanvas);
    faceTex.colorSpace = THREE.SRGBColorSpace || undefined;
    window.HybridFX.drawFaceCanvas(faceCtx, pal, { face: "neutral", blink: 0, speech: 0 });
    faceTex.needsUpdate = true;

    const hips = new THREE.Group();
    hips.position.y = 0.72 * hRatio;
    root.add(hips);

    // Sculpted Organic Lathe Torso / Raincoat / Cardigan
    const torso = new THREE.Group();
    hips.add(torso);

    const isLongCoat = charId === "MIRA" || charId === "LEENA";
    const coatGeom = buildTorsoLathe(isLongCoat);
    const coatMesh = new THREE.Mesh(coatGeom, styleMat(pal.jacket, { animatic: animaticMode, roughness: 0.68 }));
    coatMesh.scale.set(1.0, 1.0, 0.76);
    coatMesh.castShadow = true;
    coatMesh.receiveShadow = true;
    addInkOutline(coatMesh, 1.022);
    torso.add(coatMesh);

    // Inner tee / sweater shirt opening
    const teeMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.072, 0.36, 12),
      styleMat(pal.inner_tee || "#F3F4F6", { animatic: animaticMode, roughness: 0.78 })
    );
    teeMesh.scale.set(1.0, 1.0, 0.45);
    teeMesh.position.set(0, 0.27, 0.115);
    torso.add(teeMesh);

    // Sculpted Hood Behind Collar for Ari / Mira
    if (charId !== "LEENA") {
      const hoodMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.145, 16, 12),
        styleMat(pal.jacket, { animatic: animaticMode })
      );
      hoodMesh.scale.set(1.12, 0.56, 0.86);
      hoodMesh.position.set(0, 0.47, -0.095);
      addInkOutline(hoodMesh, 1.025);
      torso.add(hoodMesh);
    }

    // Mira's Iconic Silver Shell Pendant Necklace
    if (charId === "MIRA") {
      const cord = new THREE.Mesh(
        new THREE.TorusGeometry(0.072, 0.007, 8, 20, Math.PI),
        styleMat("#CBD5E1", { metalness: 0.35 })
      );
      cord.position.set(0, 0.44, 0.128);
      cord.rotation.x = Math.PI * 0.24;
      torso.add(cord);
      const shellPendant = new THREE.Mesh(
        new THREE.ConeGeometry(0.028, 0.042, 8),
        styleMat("#F8FAFC", { emissive: 0.25 })
      );
      shellPendant.position.set(0, 0.36, 0.148);
      shellPendant.rotation.x = Math.PI;
      torso.add(shellPendant);
    }

    // Neck + Head Group
    const headPivot = new THREE.Group();
    headPivot.position.y = 0.49;
    torso.add(headPivot);

    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.050, 0.060, 0.10, 14),
      styleMat(pal.skin, { roughness: 0.58, emissive: 0.12 })
    );
    neck.position.y = 0.04;
    headPivot.add(neck);

    const headR = charSpec.head_radius || 0.22;
    const headMesh = new THREE.Mesh(
      new THREE.SphereGeometry(headR, 28, 24),
      styleMat(pal.skin, { animatic: animaticMode, roughness: 0.56, emissive: 0.11 })
    );
    headMesh.position.y = headR + 0.045;
    headMesh.scale.set(0.95, 1.02, 0.94);
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    addInkOutline(headMesh, 1.022);
    headPivot.add(headMesh);

    // Seamless Transparent 2D Facial Overlay (No skin-tone box seam!)
    const faceMat = new THREE.MeshBasicMaterial({
      map: faceTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const facePlane = new THREE.Mesh(
      new THREE.SphereGeometry(headR * 1.004, 28, 24, Math.PI * 0.12, Math.PI * 0.76, Math.PI * 0.18, Math.PI * 0.64),
      faceMat
    );
    headMesh.add(facePlane);

    // Ears
    [-1, 1].forEach((s) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 12), styleMat(pal.skin, { emissive: 0.1 }));
      ear.scale.set(0.55, 0.85, 0.65);
      ear.position.set(s * headR * 0.93, headR + 0.02, -0.01);
      addInkOutline(ear, 1.04);
      headPivot.add(ear);
    });

    // Locked Hair Style per Character (elevated smoothly above brows)
    const hairMat = styleMat(pal.hair, { animatic: animaticMode, roughness: 0.55 });
    const hairCrown = new THREE.Mesh(
      new THREE.SphereGeometry(headR * 1.06, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.45),
      hairMat
    );
    hairCrown.position.set(0, headR + 0.072, -0.025);
    hairCrown.rotation.x = 0.27;
    addInkOutline(hairCrown, 1.022);
    headPivot.add(hairCrown);

    const hairBack = new THREE.Mesh(
      new THREE.SphereGeometry(headR * 1.05, 18, 14, Math.PI * 0.90, Math.PI * 1.2, 0.0, Math.PI * 0.78),
      hairMat
    );
    hairBack.position.y = headR + 0.048;
    headPivot.add(hairBack);

    if (charId === "ARI" || charId === "YOUNG_ARI") {
      [
        [0.03, headR * 2.02, 0.04, 0.25, -0.35, 0.22],
        [-0.08, headR * 1.98, 0.02, 0.15, -0.25, -0.4],
        [0.10, headR * 1.94, 0.00, 0.15, -0.2, 0.5],
        [0.0, headR * 1.82, -0.14, -0.45, 0.3, 0.0],
      ].forEach(([x, y, z, rx, ry, rz]) => {
        const lock = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.17, 10), hairMat);
        lock.position.set(x, y, z);
        lock.rotation.set(rx, ry, rz);
        headPivot.add(lock);
      });
    } else if (charId === "MIRA") {
      const backHair = new THREE.Mesh(new THREE.CylinderGeometry(headR * 1.0, headR * 1.12, 0.34, 16, 1, false, Math.PI * 0.6, Math.PI * 0.8), hairMat);
      backHair.position.set(0, headR * 0.55, -0.05);
      headPivot.add(backHair);
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.015, 0.015), styleMat("#5EEAD4", { emissive: 0.2 }));
      clip.position.set(-0.14, headR * 1.55, 0.09);
      clip.rotation.z = 0.25;
      headPivot.add(clip);
    } else if (charId === "LEENA") {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.092, 14, 14), hairMat);
      bun.position.set(0, headR * 0.85, -headR * 0.98);
      addInkOutline(bun, 1.025);
      headPivot.add(bun);
    }

    // Articulated Rounded Capsule Arms & Hands
    const makeArm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.185, 0.43, 0);
      torso.add(shoulder);

      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.16, 6, 12), styleMat(pal.jacket));
      upper.position.y = -0.10;
      upper.castShadow = true;
      addInkOutline(upper, 1.025);
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.y = -0.22;
      shoulder.add(elbow);

      const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.15, 6, 12), styleMat(pal.jacket));
      fore.position.y = -0.095;
      fore.castShadow = true;
      addInkOutline(fore, 1.025);
      elbow.add(fore);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 12), styleMat(pal.skin, { emissive: 0.1 }));
      hand.scale.set(0.95, 1.15, 0.85);
      hand.position.y = -0.21;
      addInkOutline(hand, 1.03);
      elbow.add(hand);

      return { shoulder, elbow, hand };
    };
    const armL = makeArm(-1);
    const armR = makeArm(1);

    // Articulated Capsule Legs & Sneakers
    const makeLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.09, 0.0, 0);
      hips.add(hip);

      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.060, 0.22 * hRatio, 6, 12), styleMat(pal.pants));
      thigh.position.y = -0.15 * hRatio;
      thigh.castShadow = true;
      addInkOutline(thigh, 1.025);
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.32 * hRatio;
      hip.add(knee);

      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.050, 0.22 * hRatio, 6, 12), styleMat(pal.pants));
      shin.position.y = -0.15 * hRatio;
      shin.castShadow = true;
      addInkOutline(shin, 1.025);
      knee.add(shin);

      const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.11, 6, 12), styleMat(pal.shoes_main));
      foot.rotation.x = Math.PI / 2;
      foot.position.set(0, -0.34 * hRatio, 0.045);
      addInkOutline(foot, 1.03);
      knee.add(foot);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.106, 0.024, 0.11), styleMat(pal.shoes_accent));
      stripe.position.set(0, -0.34 * hRatio, 0.04);
      knee.add(stripe);

      return { hip, knee, foot };
    };
    const legL = makeLeg(-1);
    const legR = makeLeg(1);

    // Toggleable Props
    const props = {};
    const flashGrp = new THREE.Group();
    const flashBody = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.022, 0.18, 10), styleMat("#475569"));
    flashBody.rotation.x = Math.PI / 2;
    flashGrp.add(flashBody);
    const beamCone = new THREE.Mesh(
      new THREE.ConeGeometry(1.1, 4.8, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: "#FEF3C7", transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
    );
    beamCone.rotation.x = -Math.PI / 2;
    beamCone.position.z = 2.45;
    flashGrp.add(beamCone);
    flashGrp.visible = false;
    armR.hand.add(flashGrp);
    props.flashlight = flashGrp;

    const umbGrp = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.72, 8), styleMat("#94A3B8"));
    shaft.position.y = 0.28;
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.18, 8, 1, true), styleMat("#334155"));
    canopy.position.y = 0.58;
    canopy.rotation.z = 0.18;
    umbGrp.add(shaft, canopy);
    umbGrp.visible = false;
    armR.hand.add(umbGrp);
    props.broken_umbrella = umbGrp;

    const shellProp = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.075, 8), styleMat("#F8FAFC", { emissive: 0.25 }));
    shellProp.visible = false; armR.hand.add(shellProp); props.shell = shellProp;

    const canProp = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.045, 16), styleMat("#94A3B8", { metalness: 0.45 }));
    canProp.rotation.x = Math.PI / 2; canProp.visible = false; armR.hand.add(canProp); props.film_canister = canProp;

    const ticketProp = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.008), styleMat("#FDE68A"));
    ticketProp.visible = false; armR.hand.add(ticketProp); props.torn_ticket = ticketProp;

    const noteProp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.16), styleMat("#E2E8F0"));
    noteProp.visible = false; armR.hand.add(noteProp); props.notebook = noteProp;

    return {
      root, hips, torso, headPivot, headMesh, armL, armR, legL, legR, props, contact,
      faceCanvas, faceCtx, faceTex, palette: pal, hRatio,
      lastFaceKey: "",
      updateFace(state) {
        const key = `${state.face}_${Math.round(state.blink * 10)}_${Math.round((state.speech || 0) * 12)}_${Math.round((state.tearPhase || 0) * 5)}`;
        if (key !== this.lastFaceKey) {
          this.lastFaceKey = key;
          window.HybridFX.drawFaceCanvas(this.faceCtx, this.palette, state);
          this.faceTex.needsUpdate = true;
        }
      },
    };
  }

  function buildSentientShadowRig(scale = 1.0, isMira = false) {
    // Sleek soft-feathered human shadow silhouette (clean ink, zero rings)
    const root = new THREE.Group();
    const inkMat = new THREE.MeshBasicMaterial({
      color: isMira ? "#0B1628" : "#020408",
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const softMat = new THREE.MeshBasicMaterial({
      color: "#020306",
      transparent: true,
      opacity: 0.30,
      depthWrite: false,
    });

    const rigGroup = new THREE.Group();
    rigGroup.scale.set(scale * 0.92, 0.014, scale * 1.50);
    root.add(rigGroup);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.45, 6, 12), inkMat);
    torso.position.z = -0.44;
    torso.rotation.x = Math.PI / 2;
    rigGroup.add(torso);

    const torsoSoft = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.48, 6, 12), softMat);
    torsoSoft.position.z = -0.44;
    torsoSoft.rotation.x = Math.PI / 2;
    rigGroup.add(torsoSoft);

    const headPivot = new THREE.Group();
    headPivot.position.z = -0.92;
    rigGroup.add(headPivot);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), inkMat);
    headPivot.add(head);

    const makeShadowArm = (side) => {
      const sh = new THREE.Group();
      sh.position.set(side * 0.21, 0, -0.70);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.44, 4, 8), inkMat);
      arm.rotation.x = Math.PI / 2;
      arm.position.z = -0.25;
      sh.add(arm);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 8), inkMat);
      hand.position.z = -0.52;
      sh.add(hand);
      rigGroup.add(sh);
      return sh;
    };
    const armL = makeShadowArm(-1);
    const armR = makeShadowArm(1);

    const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.46, 4, 8), inkMat);
    legL.rotation.x = Math.PI / 2;
    legL.position.set(-0.095, 0, 0.14);
    const legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.46, 4, 8), inkMat);
    legR.rotation.x = Math.PI / 2;
    legR.position.set(0.095, 0, 0.14);
    rigGroup.add(legL, legR);

    return { root, rigGroup, headPivot, armL, armR, legL, legR, inkMat };
  }

  return { buildCharacterRig, buildSentientShadowRig };
})();
