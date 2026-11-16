"use client";

import { useEffect, useRef } from "react";

export function CanvasViewport({
  videoSrc,
  hookTitle,
  activeStyle,
  splitGameplay,
  gameplayTheme,
  onTimeUpdate,
  onLoadedMetadata,
  videoRef,
}: {
  videoSrc: string;
  hookTitle: string;
  activeStyle: string;
  splitGameplay: boolean;
  gameplayTheme: string;
  onTimeUpdate: (currentTime: number, duration: number) => void;
  onLoadedMetadata: (duration: number) => void;
  videoRef: React.RefObject<HTMLVideoElement | null>;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;

    const render = () => {
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const t = video.currentTime;

      // 1. Draw Simulated Gameplay Loop Bottom Split
      if (splitGameplay) {
        const midY = canvas.height * 0.5;
        const grad = ctx.createLinearGradient(0, midY, canvas.width, canvas.height);
        if (gameplayTheme === "subway") {
          grad.addColorStop(0, "#1e1b4b");
          grad.addColorStop(1, "#312e81");
        } else if (gameplayTheme === "asmr") {
          grad.addColorStop(0, "#4a044e");
          grad.addColorStop(1, "#831843");
        } else {
          grad.addColorStop(0, "#064e3b");
          grad.addColorStop(1, "#022c22");
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, midY, canvas.width, canvas.height - midY);

        // 4px black seam line
        ctx.fillStyle = "#000000";
        ctx.fillRect(0, midY - 2, canvas.width, 4);

        // Gameplay theme badge
        ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
        ctx.fillRect(12, midY + 12, 120, 22);
        ctx.fillStyle = "#34d399";
        ctx.font = "bold 10px monospace";
        ctx.fillText(`${gameplayTheme.toUpperCase()} LOOP`, 18, midY + 27);
      }

      // 2. Draw Opening Curiosity Hook (0 to 3.5s)
      if (t < 3.5 && hookTitle) {
        const alpha = t > 3.0 ? Math.max(0, (3.5 - t) / 0.5) : Math.min(1.0, t / 0.25);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textAlign = "center";
        const fontSize = Math.max(14, Math.round(canvas.width * 0.052));
        ctx.font = `900 ${fontSize}px Arial, sans-serif`;

        const hookY = canvas.height * 0.12;
        const text = hookTitle.toUpperCase();
        const metrics = ctx.measureText(text);

        // Pill container
        ctx.fillStyle = "rgba(0, 0, 0, 0.85)";
        ctx.beginPath();
        ctx.roundRect(canvas.width / 2 - metrics.width / 2 - 16, hookY - fontSize - 4, metrics.width + 32, fontSize + 12, 6);
        ctx.fill();

        ctx.fillStyle = "#FFE000";
        ctx.fillText(text, canvas.width / 2, hookY);
        ctx.restore();
      }

      // 3. Draw Styled Animated Subtitles
      const captionY = canvas.height * 0.76;
      const fontSize = Math.max(16, Math.round(canvas.width * 0.055));
      ctx.save();
      ctx.textAlign = "center";
      ctx.font = `900 ${fontSize}px Arial, sans-serif`;

      if (activeStyle === "hormozi") {
        const activeWord = "VIRAL";
        const rest = "SHORT CLIPS";
        const wm = ctx.measureText(activeWord);
        ctx.fillStyle = "#00BF49";
        ctx.beginPath();
        ctx.roundRect(canvas.width / 2 - 70, captionY - fontSize, wm.width + 20, fontSize + 8, 6);
        ctx.fill();
        ctx.fillStyle = "#000000";
        ctx.fillText(activeWord, canvas.width / 2 - 70 + (wm.width + 20) / 2, captionY);
        ctx.fillStyle = "#FFFFFF";
        ctx.fillText(rest, canvas.width / 2 + 50, captionY);
      } else if (activeStyle === "mrbeast") {
        ctx.strokeStyle = "#000000";
        ctx.lineWidth = 6;
        ctx.strokeText("THIS IS INSANE!", canvas.width / 2, captionY);
        ctx.fillStyle = "#FF2D2D";
        ctx.fillText("THIS IS INSANE!", canvas.width / 2, captionY);
      } else if (activeStyle === "neon") {
        ctx.shadowColor = "#FF00FF";
        ctx.shadowBlur = 18;
        ctx.fillStyle = "#00FFFF";
        ctx.fillText("FUTURE OF AI", canvas.width / 2, captionY);
      } else {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillText("CLEAN SUBTITLES", canvas.width / 2, captionY);
      }
      ctx.restore();

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [hookTitle, activeStyle, splitGameplay, gameplayTheme, videoRef]);

  return (
    <div className="flex-1 flex items-center justify-center p-4 bg-black/50 relative overflow-hidden">
      <div className="relative aspect-[9/16] h-[92%] rounded-xl overflow-hidden shadow-2xl border border-white/10 bg-black flex items-center justify-center">
        <video
          ref={videoRef as any}
          src={videoSrc}
          className="w-full h-full object-cover"
          playsInline
          onTimeUpdate={() => {
            const v = videoRef.current;
            if (v) onTimeUpdate(v.currentTime, v.duration || 0);
          }}
          onLoadedMetadata={() => {
            const v = videoRef.current;
            if (v) onLoadedMetadata(v.duration || 0);
          }}
        />
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />
      </div>
    </div>
  );
}
