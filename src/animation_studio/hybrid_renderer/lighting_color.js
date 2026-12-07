/**
 * Cinematic 3-Point Lighting, Soft PCF Shadow Rig, Sky Dome & Rec.709 ACES Color Pipeline.
 */
window.LightingSystem = (function () {
  const MOODS = {
    street_rain_lantern: { top: "#060D1A", bot: "#10203A", fog: "#0A1526", keyCol: "#FFBD59", keyInt: 1.55, rimCol: "#60A5FA", rimInt: 1.15, hemiSky: "#476C9B", hemiGnd: "#111827", hemiInt: 0.65, exp: 1.05 },
    cinema_awaken:       { top: "#070D1B", bot: "#1A1E35", fog: "#0E162B", keyCol: "#F59E0B", keyInt: 1.85, rimCol: "#7DD3FC", rimInt: 1.25, hemiSky: "#475569", hemiGnd: "#1E1B2E", hemiInt: 0.68, exp: 1.08 },
    morning_sun:         { top: "#7AA5C8", bot: "#FDE8C8", fog: "#E2E8F0", keyCol: "#FFF1D0", keyInt: 1.70, rimCol: "#FFE4B5", rimInt: 0.90, hemiSky: "#DBEAFE", hemiGnd: "#785A40", hemiInt: 0.85, exp: 1.02 },
    afternoon_window:    { top: "#64748B", bot: "#CBD5E1", fog: "#B5C3D4", keyCol: "#FDE68A", keyInt: 1.45, rimCol: "#93C5FD", rimInt: 0.85, hemiSky: "#E2E8F0", hemiGnd: "#475569", hemiInt: 0.72, exp: 1.00 },
    lamp_flicker:        { top: "#0A0E18", bot: "#1E2235", fog: "#161B28", keyCol: "#FBBF24", keyInt: 1.35, rimCol: "#60A5FA", rimInt: 0.95, hemiSky: "#475569", hemiGnd: "#1F1A17", hemiInt: 0.55, exp: 1.04 },
    blackout_hallway:    { top: "#020408", bot: "#090E18", fog: "#05070D", keyCol: "#38BDF8", keyInt: 0.75, rimCol: "#7DD3FC", rimInt: 1.10, hemiSky: "#1E293B", hemiGnd: "#090D16", hemiInt: 0.35, exp: 1.00 },
    playground_rain:     { top: "#071020", bot: "#13243E", fog: "#0D182C", keyCol: "#7DD3FC", keyInt: 1.30, rimCol: "#93C5FD", rimInt: 1.05, hemiSky: "#3B5B84", hemiGnd: "#0F172A", hemiInt: 0.60, exp: 1.04 },
    memory_warm_flash:   { top: "#451A03", bot: "#B45309", fog: "#78350F", keyCol: "#FDE047", keyInt: 1.85, rimCol: "#FDBA74", rimInt: 1.15, hemiSky: "#FEF3C7", hemiGnd: "#451A03", hemiInt: 0.78, exp: 1.08 },
    dusty_flashlight:    { top: "#04060B", bot: "#0C111E", fog: "#0A0D18", keyCol: "#FBBF24", keyInt: 1.10, rimCol: "#64748B", rimInt: 0.85, hemiSky: "#334155", hemiGnd: "#090D16", hemiInt: 0.45, exp: 1.06 },
    projector_beam:      { top: "#05070F", bot: "#121629", fog: "#0E1322", keyCol: "#FDE047", keyInt: 1.55, rimCol: "#93C5FD", rimInt: 0.95, hemiSky: "#475569", hemiGnd: "#1C1917", hemiInt: 0.55, exp: 1.08 },
    film_tear_white:     { top: "#F8FAFC", bot: "#FFFFFF", fog: "#FFFFFF", keyCol: "#FFFFFF", keyInt: 2.20, rimCol: "#FFFFFF", rimInt: 1.20, hemiSky: "#FFFFFF", hemiGnd: "#E2E8F0", hemiInt: 1.00, exp: 1.10 },
    booth_glow:          { top: "#060912", bot: "#141B2D", fog: "#0F172A", keyCol: "#F59E0B", keyInt: 1.35, rimCol: "#60A5FA", rimInt: 0.90, hemiSky: "#334155", hemiGnd: "#0F172A", hemiInt: 0.50, exp: 1.04 },
    booth_amber:         { top: "#14110F", bot: "#29221E", fog: "#292524", keyCol: "#FBBF24", keyInt: 1.60, rimCol: "#FDE68A", rimInt: 0.90, hemiSky: "#78350F", hemiGnd: "#1C1917", hemiInt: 0.62, exp: 1.04 },
    late_night_kitchen:  { top: "#08101E", bot: "#182742", fog: "#141E30", keyCol: "#93C5FD", keyInt: 1.20, rimCol: "#60A5FA", rimInt: 0.95, hemiSky: "#3B5B84", hemiGnd: "#1E293B", hemiInt: 0.56, exp: 1.05 },
    storm_heavy:         { top: "#040812", bot: "#0D172B", fog: "#0A1120", keyCol: "#93C5FD", keyInt: 1.35, rimCol: "#38BDF8", rimInt: 1.15, hemiSky: "#334155", hemiGnd: "#090D16", hemiInt: 0.52, exp: 1.05 },
    basement_drip:       { top: "#060B16", bot: "#111E33", fog: "#0E1729", keyCol: "#7DD3FC", keyInt: 1.25, rimCol: "#38BDF8", rimInt: 1.05, hemiSky: "#334155", hemiGnd: "#0F172A", hemiInt: 0.50, exp: 1.05 },
    basement_corridor:   { top: "#0D111A", bot: "#1E2433", fog: "#1E222E", keyCol: "#FBBF24", keyInt: 1.40, rimCol: "#94A3B8", rimInt: 0.85, hemiSky: "#475569", hemiGnd: "#18181B", hemiInt: 0.55, exp: 1.04 },
    memory_storm_sepia:  { top: "#24140B", bot: "#542C14", fog: "#451A03", keyCol: "#FBBF24", keyInt: 1.55, rimCol: "#FDE68A", rimInt: 1.05, hemiSky: "#92400E", hemiGnd: "#271409", hemiInt: 0.65, exp: 1.05 },
    memory_storm_lightning: { top: "#152033", bot: "#3B5273", fog: "#334155", keyCol: "#E0F2FE", keyInt: 2.15, rimCol: "#BAE6FD", rimInt: 1.35, hemiSky: "#94A3B8", hemiGnd: "#1E293B", hemiInt: 0.80, exp: 1.08 },
    basement_flood:      { top: "#060E1A", bot: "#0F223A", fog: "#0F172A", keyCol: "#60A5FA", keyInt: 1.35, rimCol: "#7DD3FC", rimInt: 1.10, hemiSky: "#334155", hemiGnd: "#0C4A6E", hemiInt: 0.55, exp: 1.05 },
    basement_exit_glow:  { top: "#0A101E", bot: "#1D283A", fog: "#1E293B", keyCol: "#FDE68A", keyInt: 1.65, rimCol: "#FEF08A", rimInt: 1.15, hemiSky: "#475569", hemiGnd: "#0F172A", hemiInt: 0.62, exp: 1.08 },
    shadow_merge_glow:   { top: "#0A1222", bot: "#182C4A", fog: "#1E293B", keyCol: "#7DD3FC", keyInt: 1.85, rimCol: "#5EEAD4", rimInt: 1.35, hemiSky: "#38BDF8", hemiGnd: "#0F172A", hemiInt: 0.68, exp: 1.10 },
    cinema_shutdown:     { top: "#040810", bot: "#0E1626", fog: "#0B1120", keyCol: "#94A3B8", keyInt: 1.05, rimCol: "#64748B", rimInt: 0.85, hemiSky: "#334155", hemiGnd: "#090D16", hemiInt: 0.45, exp: 1.00 },
    dawn_soft:           { top: "#384B66", bot: "#D69E7E", fog: "#94A3B8", keyCol: "#FED7AA", keyInt: 1.50, rimCol: "#FDBA74", rimInt: 0.95, hemiSky: "#CBD5E1", hemiGnd: "#475569", hemiInt: 0.72, exp: 1.02 },
    dawn_warm:           { top: "#7C523B", bot: "#FDBA74", fog: "#F5C293", keyCol: "#FEF3C7", keyInt: 1.75, rimCol: "#FDE68A", rimInt: 1.05, hemiSky: "#FFEDD5", hemiGnd: "#78350F", hemiInt: 0.82, exp: 1.04 },
    home_projector_wall: { top: "#1C1917", bot: "#3B332E", fog: "#292524", keyCol: "#FDE68A", keyInt: 1.40, rimCol: "#FDBA74", rimInt: 0.90, hemiSky: "#78716C", hemiGnd: "#1C1917", hemiInt: 0.60, exp: 1.04 },
    golden_sunrise:      { top: "#5B6D92", bot: "#FB923C", fog: "#F5A97F", keyCol: "#FFE8A3", keyInt: 2.05, rimCol: "#FDE047", rimInt: 1.35, hemiSky: "#FED7AA", hemiGnd: "#7C2D12", hemiInt: 0.85, exp: 1.05 },
    blocktoon_daylight:  { top: "#1E3A5F", bot: "#475569", fog: "#334155", keyCol: "#FFE4B5", keyInt: 1.25, rimCol: "#93C5FD", rimInt: 0.85, hemiSky: "#64748B", hemiGnd: "#1E293B", hemiInt: 0.42, exp: 0.96 },
    blocktoon_dusk:      { top: "#0F172A", bot: "#7C2D12", fog: "#1E1B2E", keyCol: "#FDBA74", keyInt: 1.30, rimCol: "#60A5FA", rimInt: 0.95, hemiSky: "#334155", hemiGnd: "#0F172A", hemiInt: 0.38, exp: 0.96 },
    deep_space:          { top: "#09051F", bot: "#1C104A", fog: "#0C0830", keyCol: "#FFFBEB", keyInt: 1.75, rimCol: "#38BDF8", rimInt: 1.25, hemiSky: "#312E81", hemiGnd: "#09051F", hemiInt: 0.45, exp: 1.05 },
    tech_dark_grid:      { top: "#050709", bot: "#0A0D12", fog: "#0A0A0A", keyCol: "#A3E635", keyInt: 1.45, rimCol: "#38BDF8", rimInt: 1.20, hemiSky: "#1E293B", hemiGnd: "#050709", hemiInt: 0.35, exp: 1.04 },
    dark_prologue:       { top: "#020306", bot: "#04070E", fog: "#030509", keyCol: "#FFFFFF", keyInt: 0.40, rimCol: "#38BDF8", rimInt: 0.30, hemiSky: "#0F172A", hemiGnd: "#030509", hemiInt: 0.18, exp: 1.00 },
    title_reveal:        { top: "#03060E", bot: "#0A1428", fog: "#040710", keyCol: "#38BDF8", keyInt: 1.10, rimCol: "#60A5FA", rimInt: 0.85, hemiSky: "#1E293B", hemiGnd: "#030509", hemiInt: 0.40, exp: 1.02 },
    epigraph:            { top: "#020306", bot: "#030509", fog: "#030509", keyCol: "#FFFFFF", keyInt: 0.25, rimCol: "#38BDF8", rimInt: 0.20, hemiSky: "#0F172A", hemiGnd: "#030509", hemiInt: 0.12, exp: 1.00 },
    credits_scroll:      { top: "#020306", bot: "#030509", fog: "#030509", keyCol: "#FFFFFF", keyInt: 0.25, rimCol: "#38BDF8", rimInt: 0.20, hemiSky: "#0F172A", hemiGnd: "#030509", hemiInt: 0.12, exp: 1.00 },
  };

  function createRig(renderer, scene) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const hemi = new THREE.HemisphereLight("#476C9B", "#111827", 0.65);
    scene.add(hemi);

    const key = new THREE.DirectionalLight("#FFBD59", 1.55);
    key.position.set(5, 10, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 35;
    key.shadow.camera.left = -10;
    key.shadow.camera.right = 10;
    key.shadow.camera.top = 10;
    key.shadow.camera.bottom = -10;
    key.shadow.bias = -0.0005;
    scene.add(key);

    const rim = new THREE.DirectionalLight("#60A5FA", 1.1);
    rim.position.set(-4, 6, -9);
    scene.add(rim);

    // Gradient Sky Dome
    const skyCanvas = document.createElement("canvas");
    skyCanvas.width = 16; skyCanvas.height = 256;
    const skyCtx = skyCanvas.getContext("2d");
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    const skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(75, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false, fog: false })
    );
    scene.add(skyMesh);

    return { renderer, scene, hemi, key, rim, skyCanvas, skyCtx, skyTex, lastMood: "" };
  }

  function applyMood(rig, moodName, envName, localTime, lightning) {
    const m = MOODS[moodName] || MOODS.street_rain_lantern;
    const isIndoor = ["kitchen_morning", "bedroom_evening", "projection_booth"].includes(envName);

    rig.renderer.toneMappingExposure = m.exp;
    rig.scene.background = new THREE.Color(m.bot);
    rig.scene.fog = new THREE.FogExp2(m.fog, isIndoor ? 0.005 : (envName === "cinema_hall" ? 0.022 : 0.015));

    const flash = lightning && Math.sin(localTime * 19.0) > 0.90 ? 2.4 : 1.0;
    rig.key.color.set(m.keyCol);
    rig.key.intensity = m.keyInt * flash;
    rig.rim.color.set(m.rimCol);
    rig.rim.intensity = m.rimInt;
    rig.hemi.color.set(m.hemiSky);
    rig.hemi.groundColor.set(m.hemiGnd);
    rig.hemi.intensity = m.hemiInt;

    if (rig.lastMood !== moodName) {
      rig.lastMood = moodName;
      const g = rig.skyCtx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0.0, m.top);
      g.addColorStop(0.55, m.bot);
      g.addColorStop(1.0, m.fog);
      rig.skyCtx.fillStyle = g;
      rig.skyCtx.fillRect(0, 0, 16, 256);
      rig.skyTex.needsUpdate = true;
      rig.skyTex.mapping = THREE.EquirectangularReflectionMapping;
      rig.scene.environment = rig.skyTex;
    }
  }

  return { createRig, applyMood };
})();
