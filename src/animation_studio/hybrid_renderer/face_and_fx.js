/**
 * Controlled 2D Facial Design Engine (Transparent Alpha Overlay — Zero Cheek Seams!),
 * 8mm Home-Movie Screen Canvas, Wall Letter Drawing, and Rec.709 HUD / Subtitles.
 */
window.HybridFX = (function () {
  function drawFaceCanvas(ctx, palette, state) {
    const w = 512, h = 512;
    // Transparent background so 3D skin shading & rim light show naturally!
    ctx.clearRect(0, 0, w, h);

    const blushCol = palette.blush || "#E58B73";
    ctx.save();
    ctx.globalAlpha = state.face === "laughing" || state.face === "smiling" ? 0.38 : 0.22;
    [152, 360].forEach((cx) => {
      const g = ctx.createRadialGradient(cx, 314, 4, cx, 314, 48);
      g.addColorStop(0, blushCol);
      g.addColorStop(1, "rgba(229,139,115,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(cx, 314, 48, 30, 0, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();

    const emo = state.face || "neutral";
    const blink = state.blink || 0;
    const lx = (state.lookX || 0) * 9;
    const ly = (state.lookY || 0) * 5;
    const isShocked = emo === "shocked" || emo === "scared";
    const isSad = emo === "sad" || emo === "teary";
    const isHappy = emo === "smiling" || emo === "laughing" || emo === "hopeful";

    const eyeY = 262;
    const eyeSpan = 80;
    [256 - eyeSpan, 256 + eyeSpan].forEach((ex, idx) => {
      const openH = Math.max(2, (isShocked ? 44 : isSad ? 32 : 36) * (1 - blink));
      const eyeW = isShocked ? 36 : 34;

      if (blink > 0.85) {
        ctx.strokeStyle = "#181414";
        ctx.lineWidth = 6.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(ex, eyeY + 6, eyeW * 0.82, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
        return;
      }

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, eyeW, openH, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#FDFEFE";
      ctx.fill();
      ctx.clip();

      const irisR = isShocked ? 19 : 24;
      const ix = ex + lx;
      const iy = eyeY + ly + (isSad ? 4 : 0);
      const irisGrad = ctx.createRadialGradient(ix, iy - 4, 3, ix, iy, irisR);
      irisGrad.addColorStop(0, palette.eye_iris || "#5B371B");
      irisGrad.addColorStop(1, "#2A160B");
      ctx.fillStyle = irisGrad;
      ctx.beginPath(); ctx.arc(ix, iy, irisR, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = "#0D0908";
      ctx.beginPath(); ctx.arc(ix, iy, irisR * 0.46, 0, Math.PI * 2); ctx.fill();

      // Soft upper eyelid ambient occlusion inside eye
      ctx.fillStyle = "rgba(15, 23, 42, 0.14)";
      ctx.fillRect(ex - eyeW, eyeY - openH, eyeW * 2, openH * 0.34);

      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath(); ctx.arc(ix - 7, iy - 8, 6.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ix + 7, iy + 5, 3.0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      ctx.strokeStyle = "#181316";
      ctx.lineWidth = 6.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, eyeW, openH, 0, Math.PI * 1.04, Math.PI * 1.96);
      ctx.stroke();

      ctx.lineWidth = 2.2;
      ctx.strokeStyle = "rgba(24,19,22,0.45)";
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, eyeW * 0.82, openH, 0, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();

      if (emo === "teary") {
        ctx.fillStyle = "rgba(186, 230, 253, 0.88)";
        ctx.beginPath();
        ctx.ellipse(ex + (idx === 0 ? -12 : 12), eyeY + openH + 14 + (state.tearPhase || 0) * 18, 5.5, 9.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Expressive 2D Eyebrows
    ctx.strokeStyle = palette.hair || "#14161D";
    ctx.lineWidth = 8.5;
    ctx.lineCap = "round";
    [-1, 1].forEach((side) => {
      const bx = 256 + side * eyeSpan;
      let by = 208;
      let tilt = 0;
      if (isShocked) { by = 192; tilt = side * -12; }
      else if (isSad) { by = 212; tilt = side * -14; }
      else if (emo === "curious") { by = side === 1 ? 198 : 212; tilt = side * 6; }
      else if (isHappy) { by = 202; tilt = side * 5; }
      ctx.beginPath();
      ctx.moveTo(bx - side * 32, by + tilt * 0.5);
      ctx.quadraticCurveTo(bx, by - 9, bx + side * 32, by - tilt * 0.5);
      ctx.stroke();
    });

    // Subtle Nose Shadow Accent
    ctx.strokeStyle = "rgba(180, 105, 80, 0.55)";
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.arc(256, 314, 9, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();

    // Mouth + Lip Sync
    const openAmt = Math.min(1, Math.max(0, state.speech || 0));
    const my = 366;
    ctx.strokeStyle = "#2A1515";
    ctx.lineWidth = 5.0;
    ctx.lineCap = "round";

    if (openAmt > 0.08) {
      const mh = 7 + openAmt * 24;
      const mw = isHappy ? 32 : 24;
      ctx.fillStyle = "#5B1E24";
      ctx.beginPath(); ctx.ellipse(256, my + 3, mw, mh, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(256 - mw * 0.62, my - mh * 0.42, mw * 1.24, 5.5);
    } else if (isHappy) {
      ctx.beginPath();
      ctx.arc(256, my - 9, emo === "laughing" ? 34 : 26, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (isSad) {
      ctx.beginPath();
      ctx.arc(256, my + 22, 22, 1.2 * Math.PI, 1.8 * Math.PI);
      ctx.stroke();
    } else if (isShocked) {
      ctx.fillStyle = "#4A181D";
      ctx.beginPath(); ctx.ellipse(256, my + 4, 14, 18, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(236, my);
      ctx.quadraticCurveTo(256, my + 6, 276, my);
      ctx.stroke();
    }
  }

  function drawHomeMovieScreen(ctx, mode, t) {
    const w = 640, h = 360;
    ctx.clearRect(0, 0, w, h);

    if (mode === "white_tear") {
      ctx.fillStyle = "#FFFDF8"; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#18181B";
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * 0.46, 0);
      for (let y = 0; y <= h; y += 24) ctx.lineTo(w * 0.47 + Math.sin(y * 0.2 + t * 5) * 14, y);
      ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
      return;
    }

    if (mode === "storm_memory") {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "#1E293B"); grad.addColorStop(1, "#0F172A");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      const level = h * (0.45 + 0.12 * Math.sin(t * 2));
      ctx.fillStyle = "#334155"; ctx.fillRect(0, level, w, h - level);
      ctx.fillStyle = "rgba(253, 224, 71, 0.25)";
      ctx.beginPath(); ctx.moveTo(w * 0.45, 0); ctx.lineTo(w * 0.58, 0); ctx.lineTo(w * 0.72, h); ctx.lineTo(w * 0.28, h); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#2D8A78"; ctx.beginPath(); ctx.ellipse(w * 0.5, level + 25, 24, 52, 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#F5B700"; ctx.beginPath(); ctx.ellipse(w * 0.48, level - 45, 16, 30, -0.1, 0, Math.PI * 2); ctx.fill();
    } else {
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.65);
      sky.addColorStop(0, "#FCD34D"); sky.addColorStop(1, "#FB923C");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.beginPath(); ctx.arc(w * 0.22, h * 0.24, 38, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#0284C7"; ctx.fillRect(0, h * 0.54, w, h * 0.18);
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.fillRect(0, h * 0.70 + Math.sin(t * 2.5) * 4, w, 6);
      ctx.fillStyle = "#FDE68A"; ctx.fillRect(0, h * 0.71, w, h * 0.29);

      const jump = Math.abs(Math.sin(t * 4.2)) * 12;
      const runX = mode === "beach_run" ? ((t * 48) % (w + 180)) - 90 : w * 0.5;
      const scale = mode === "beach_closeup" ? 1.75 : mode === "beach_smile" ? 1.32 : 1.05;

      ctx.save();
      ctx.translate(runX, h * 0.77 - jump * (mode === "beach_run" ? 1 : 0.12));
      ctx.scale(scale, scale);
      ctx.fillStyle = "#2D8A78"; ctx.beginPath(); ctx.roundRect(-26, -78, 52, 74, 18); ctx.fill();
      ctx.fillStyle = "#1E293B"; ctx.fillRect(-10, -76, 20, 44);
      ctx.fillStyle = "#F8FAFC"; ctx.beginPath(); ctx.arc(0, -60, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#251917";
      ctx.beginPath(); ctx.ellipse(-18, -94, 14, 24, 0.15, 0, Math.PI * 2); ctx.ellipse(18, -94, 14, 24, -0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#F0B896"; ctx.fillRect(-6, -86, 12, 12);
      ctx.beginPath(); ctx.arc(0, -104, 23, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#251917"; ctx.beginPath(); ctx.arc(0, -110, 24, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
      ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.ellipse(-8, -103, 5, 5.5, 0, 0, Math.PI * 2); ctx.ellipse(8, -103, 5, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#3D2314"; ctx.beginPath(); ctx.arc(-8, -103, 3.2, 0, Math.PI * 2); ctx.arc(8, -103, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.arc(-9, -104.5, 1.3, 0, Math.PI * 2); ctx.arc(7, -104.5, 1.3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#4A1D1F"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, -95, 8.5, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();

      const waveAng = -0.85 + Math.sin(t * 6.0) * 0.42;
      ctx.save(); ctx.translate(22, -62); ctx.rotate(waveAng);
      ctx.fillStyle = "#2D8A78"; ctx.beginPath(); ctx.roundRect(0, -6, 38, 12, 6); ctx.fill();
      ctx.fillStyle = "#F0B896"; ctx.beginPath(); ctx.arc(38, 0, 6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      if (mode === "beach_run") {
        ctx.fillStyle = "#F5B700"; ctx.beginPath(); ctx.roundRect(-74, -56, 36, 52, 12); ctx.fill();
        ctx.fillStyle = "#F0B896"; ctx.beginPath(); ctx.arc(-56, -74, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#14161D"; ctx.beginPath(); ctx.arc(-56, -79, 17, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
      }
      ctx.restore();
    }

    ctx.fillStyle = `rgba(255, 240, 200, ${0.04 + 0.03 * Math.sin(t * 24)})`;
    ctx.fillRect(0, 0, w, h);
    const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, w * 0.65);
    vig.addColorStop(0, "rgba(0,0,0,0)"); vig.addColorStop(1, "rgba(0,0,0,0.62)");
    ctx.fillStyle = vig; ctx.fillRect(0, 0, w, h);
  }

  function renderHudOverlay(ctx, w, h, shot, localTime, dialogueLine, animaticMode) {
    ctx.clearRect(0, 0, w, h);

    // Subtle filmic vignette
    const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.72);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(2,4,9,0.42)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    const barH = Math.round(h * 0.052);
    ctx.fillStyle = "#030509";
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);

    const txt = shot.text;
    if (txt && (txt.main || txt.sub)) {
      const style = txt.style || "insert_card";
      if (style === "main_title" || style === "epigraph" || style === "prologue") {
        const alpha = Math.min(1, localTime / 1.2) * Math.min(1, (shot.dur - localTime) / 0.8 + 0.2);
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.textAlign = "center";
        if (txt.main) {
          ctx.font = `700 ${Math.round(h * 0.056)}px Georgia, serif`;
          ctx.fillStyle = "#FEF3C7";
          ctx.shadowColor = "rgba(0,0,0,0.9)"; ctx.shadowBlur = 18;
          ctx.fillText(txt.main, w / 2, h * 0.44);
        }
        if (txt.sub) {
          ctx.font = `italic 500 ${Math.round(h * 0.028)}px Georgia, serif`;
          ctx.fillStyle = "#CBD5E1";
          ctx.fillText(txt.sub, w / 2, h * (txt.main ? 0.53 : 0.50));
        }
        ctx.restore();
      } else if (style === "credits") {
        ctx.save();
        ctx.fillStyle = "rgba(4,6,12,0.88)"; ctx.fillRect(0, 0, w, h);
        ctx.textAlign = "center";
        const scrollY = h * 0.85 - (localTime / Math.max(1, shot.dur)) * (h * 0.95);
        ctx.font = `700 ${Math.round(h * 0.048)}px Georgia, serif`;
        ctx.fillStyle = "#FDE68A"; ctx.fillText(txt.main, w / 2, scrollY);
        const lines = (txt.sub || "").split("\n");
        ctx.font = `400 ${Math.round(h * 0.028)}px system-ui, sans-serif`;
        ctx.fillStyle = "#E2E8F0";
        lines.forEach((line, idx) => ctx.fillText(line, w / 2, scrollY + 68 + idx * 46));
        ctx.restore();
      } else if (style === "insert_card") {
        ctx.save();
        const cardW = w * 0.44, cardH = h * 0.14;
        const cx = (w - cardW) / 2, cy = h * 0.14;
        ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
        ctx.strokeStyle = "#F59E0B"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(cx, cy, cardW, cardH, 12); ctx.fill(); ctx.stroke();
        ctx.textAlign = "center";
        ctx.font = `700 ${Math.round(h * 0.017)}px system-ui, sans-serif`;
        ctx.fillStyle = "#FBBF24"; ctx.fillText(txt.sub || "", w / 2, cy + cardH * 0.34);
        ctx.font = `600 ${Math.round(h * 0.028)}px Georgia, serif`;
        ctx.fillStyle = "#FEF3C7"; ctx.fillText(txt.main || "", w / 2, cy + cardH * 0.72);
        ctx.restore();
      }
    }

    if (dialogueLine && dialogueLine.text) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.font = `600 ${Math.round(h * 0.028)}px system-ui, -apple-system, sans-serif`;
      const speakerPrefix = dialogueLine.char === "ARI_VO" ? "" : `${dialogueLine.char.replace("_", " ")}: `;
      const fullStr = `${speakerPrefix}"${dialogueLine.text}"`;
      const tw = ctx.measureText(fullStr).width;
      const py = h - barH - 58;
      ctx.fillStyle = "rgba(6, 10, 18, 0.80)";
      ctx.beginPath(); ctx.roundRect(w / 2 - tw / 2 - 22, py - 28, tw + 44, 46, 10); ctx.fill();
      ctx.fillStyle = dialogueLine.char === "MIRA" ? "#99F6E4" : dialogueLine.char === "LEENA" ? "#C7D2FE" : "#FDE68A";
      ctx.fillText(fullStr, w / 2, py + 4);
      ctx.restore();
    }

    if (animaticMode) {
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
      ctx.fillRect(18, barH + 14, 430, 62);
      ctx.strokeStyle = "#38BDF8"; ctx.lineWidth = 2; ctx.strokeRect(18, barH + 14, 430, 62);
      ctx.font = "700 18px monospace"; ctx.fillStyle = "#38BDF8";
      ctx.fillText(`LOCKED ANIMATIC | SHOT ${shot.id.toUpperCase()} (${shot.env})`, 32, barH + 38);
      ctx.font = "500 14px monospace"; ctx.fillStyle = "#E2E8F0";
      ctx.fillText(`T=${localTime.toFixed(2)}s / ${shot.dur.toFixed(1)}s | SHADOW=${shot.shadows?.ari?.mode || 'follow'}`, 32, barH + 62);
      ctx.restore();
    }
  }

  function renderStorytimeSubtitles(ctx, w, h, dialogueLine, localTime, subConfig, shot) {
    ctx.clearRect(0, 0, w, h);

    // 1. Optional 9:16 Universal Safe Zone Guide (900x1400 center box)
    if (shot && shot.show_safe_zone) {
      ctx.save();
      ctx.strokeStyle = "rgba(56, 189, 248, 0.7)";
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2;
      ctx.strokeRect(w * 0.083, h * 0.062, w * 0.834, h * 0.73);
      ctx.restore();
    }

    // 2. Optional Title Card / Badges (disabled by default to keep frame clean without HUD slop)
    if (shot && shot.show_badges && shot.hook_banner) {
      ctx.save();
      ctx.font = `900 ${Math.round(h * 0.028)}px "Rubik", system-ui, sans-serif`;
      ctx.fillStyle = "#FFFFFF"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,0.85)"; ctx.shadowBlur = 12; ctx.shadowOffsetY = 3;
      ctx.fillText(shot.hook_banner.slice(0, 44), w / 2, Math.round(h * 0.14));
      ctx.restore();
    }

    // 3. Optional Lower-Third (only if explicitly enabled via show_badges)
    if (shot && shot.show_badges && shot.lower_third) {
      const slide = window.AnimCore ? window.AnimCore.evalEasing("spring", Math.min(1, localTime * 2.2)) : 1;
      ctx.save();
      ctx.translate((1 - slide) * -w * 0.3, 0);
      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.beginPath(); ctx.roundRect(w * 0.09, h * 0.56, w * 0.68, h * 0.040, 10); ctx.fill();
      ctx.fillStyle = "#38BDF8"; ctx.fillRect(w * 0.09, h * 0.56, 6, h * 0.040);
      ctx.font = `700 ${Math.round(h * 0.017)}px system-ui, sans-serif`;
      ctx.fillStyle = "#E0F2FE"; ctx.textBaseline = "middle";
      ctx.fillText(shot.lower_third, w * 0.12, h * 0.580);
      ctx.restore();
    }

    // 4. Countdown Timer (disabled by default; only rendered if show_timer is explicitly true)
    if (shot && shot.show_timer && shot.countdown_sec && shot.countdown_sec > 0) {
      const rem = Math.max(0, shot.countdown_sec - localTime);
      ctx.save();
      ctx.font = `800 ${Math.round(h * 0.020)}px monospace`;
      ctx.fillStyle = "#FFFFFF"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,0.8)"; ctx.shadowBlur = 8;
      ctx.fillText(`${rem.toFixed(1)}s`, w * 0.85, h * 0.095);
      ctx.restore();
    }

    // 4. TechSimplified Micro-HUD (top-left location dot + top-right tag, no timer)
    if (shot && shot.tech_loc) {
      ctx.save();
      ctx.fillStyle = "rgba(10, 10, 10, 0.72)";
      ctx.beginPath(); ctx.roundRect(w * 0.06, h * 0.055, w * 0.46, h * 0.032, 8); ctx.fill();
      ctx.fillStyle = "#A3E635";
      ctx.beginPath(); ctx.arc(w * 0.085, h * 0.071, 5, 0, Math.PI * 2); ctx.fill();
      ctx.font = `700 ${Math.round(h * 0.014)}px monospace`;
      ctx.fillStyle = "#E2E8F0"; ctx.textBaseline = "middle";
      ctx.fillText(shot.tech_loc.toUpperCase(), w * 0.105, h * 0.071);
      ctx.restore();
    }
    if (shot && shot.tech_tag) {
      ctx.save();
      ctx.fillStyle = "rgba(163, 230, 53, 0.18)";
      ctx.beginPath(); ctx.roundRect(w * 0.64, h * 0.055, w * 0.30, h * 0.032, 8); ctx.fill();
      ctx.strokeStyle = "#A3E635"; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.font = `800 ${Math.round(h * 0.014)}px monospace`;
      ctx.fillStyle = "#A3E635"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(shot.tech_tag.toUpperCase(), w * 0.79, h * 0.071);
      ctx.restore();
    }

    if (!dialogueLine || !dialogueLine.text) return;

    const cfg = subConfig || {};
    const maxSafeW = w * 0.82;
    let fontSize = Math.round(h * (cfg.sizeRatio || 0.027));
    const maxWords = cfg.maxWordsPerLine || 3;
    const words = dialogueLine.text.trim().split(/\s+/);
    const startT = dialogueLine.start_in_shot ?? 0;
    const endT = dialogueLine.end_in_shot ?? (startT + 2.5);
    const prog = Math.max(0, Math.min(1, (localTime - startT) / Math.max(0.2, endT - startT)));
    const activeIdx = Math.min(words.length - 1, Math.floor(prog * words.length));

    // Chunk into mobile-friendly lines
    const chunkIdx = Math.floor(activeIdx / maxWords);
    const lineWords = words.slice(chunkIdx * maxWords, (chunkIdx + 1) * maxWords);
    const localActive = activeIdx - chunkIdx * maxWords;

    ctx.save();
    ctx.font = `900 ${fontSize}px "Rubik", "Nunito", "Arial Rounded MT Bold", system-ui, sans-serif`;
    ctx.textBaseline = "middle";
    let gap = Math.round(fontSize * 0.42);
    let widths = lineWords.map((wd) => ctx.measureText(wd.toUpperCase()).width);
    let totalW = widths.reduce((a, b) => a + b, 0) + gap * Math.max(0, lineWords.length - 1);

    // Auto-fit font size if line exceeds 82% of frame width so subtitles never overflow
    if (totalW > maxSafeW && totalW > 0) {
      const fit = maxSafeW / (totalW * 1.12);
      fontSize = Math.max(18, Math.floor(fontSize * fit));
      ctx.font = `900 ${fontSize}px "Rubik", "Nunito", "Arial Rounded MT Bold", system-ui, sans-serif`;
      gap = Math.round(fontSize * 0.42);
      widths = lineWords.map((wd) => ctx.measureText(wd.toUpperCase()).width);
      totalW = widths.reduce((a, b) => a + b, 0) + gap * Math.max(0, lineWords.length - 1);
    }

    let cursorX = (w - totalW) / 2;
    const baseY = Math.round(h * (cfg.yRatio || 0.72)); // Mobile-safe lower-middle zone

    lineWords.forEach((wd, i) => {
      const upper = wd.toUpperCase();
      const wordW = widths[i];
      const isActive = i === localActive;
      const scale = isActive ? 1.12 : 1.0;

      ctx.save();
      ctx.translate(cursorX + wordW / 2, baseY);
      ctx.scale(scale, scale);
      ctx.textAlign = "center";

      ctx.shadowColor = "rgba(0,0,0,0.85)";
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      ctx.lineWidth = Math.max(6, Math.round(fontSize * 0.22));
      ctx.strokeStyle = cfg.outlineColor || "#090B10";
      ctx.lineJoin = "round";
      ctx.strokeText(upper, 0, 0);

      ctx.shadowColor = "transparent";
      const isTechLime = cfg.style === "tech_lime";
      ctx.fillStyle = isTechLime
        ? (isActive ? "#A3E635" : "#FFFFFF")
        : (isActive ? (cfg.activeColor || "#FFFFFF") : (cfg.textColor || "#FDE047"));
      ctx.fillText(upper, 0, 0);
      ctx.restore();

      cursorX += wordW + gap;
    });
    ctx.restore();
  }

  return { drawFaceCanvas, drawHomeMovieScreen, renderHudOverlay, renderStorytimeSubtitles };
})();
