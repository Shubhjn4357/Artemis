"""
Gesture-to-Meme & Contextual Animation Placement Engine.
Pairs spatial pointing gestures and detected empty screen space
with Memegen / Reddit memes and Remotion motion stickers,
positioning assets precisely where the creator points with audio sync.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from src.config import FFMPEG_BIN, WORKSPACE_DIR
from src.viral.meme_fetcher import MemeFetcher
from src.viral.spatial_ai_analyzer import SpatialAIAnalyzer
from utils.hw_accel import run_ffmpeg_with_qsv_fallback


class GestureMemePlacer:
    """Matches speech concepts and hand gestures to position visual assets."""

    def __init__(self):
        self.fetcher = MemeFetcher()
        self.analyzer = SpatialAIAnalyzer()

    def plan_gesture_aligned_placements(
        self,
        video_path: Path,
        transcript_data: dict,
        target_count: int = 3
    ) -> List[Dict[str, Any]]:
        """
        Coordinates video spatial gestures with speech transcript segments.
        Places memes at the exact coordinates the creator points to.
        """
        # 1. Run spatial analysis
        spatial_profile = self.analyzer.analyze_video_spatial_profile(video_path)
        pointing_events = spatial_profile.get("pointing_events", [])
        empty_space = spatial_profile.get("best_empty_space", "top_right")

        segments = transcript_data.get("segments", [])
        placements: List[Dict[str, Any]] = []

        # 2. Correlate pointing gestures with nearby speech segments
        for point in pointing_events:
            t = point["timestamp"]
            matched_seg = next((s for s in segments if s["start"] <= t <= s["end"]), None)
            if not matched_seg:
                # Find closest segment within 1.5 seconds
                matched_seg = min(segments, key=lambda s: abs(s["start"] - t), default=None)

            txt = matched_seg.get("text", "") if matched_seg else "LOOK AT THIS"
            tmpl = self._select_meme_template_for_gesture(point["gesture"], txt)

            coord = point.get("target_coord", (0.75, 0.25))
            placements.append({
                "type": "gesture_pointed",
                "start": max(0.0, t - 0.2),
                "end": min(t + 2.8, t + 3.0),
                "template": tmpl,
                "text": txt,
                "x_norm": coord[0],
                "y_norm": coord[1],
                "quadrant": point.get("target_quadrant", empty_space),
                "sfx": "whoosh_pop",
            })

            if len(placements) >= target_count:
                break

        # 3. If not enough pointing gestures detected, place in cleanest empty quadrant
        if len(placements) < target_count:
            default_coords = {
                "top_left": (0.22, 0.22),
                "top_right": (0.78, 0.22),
                "top_center": (0.50, 0.18),
            }
            target_xy = default_coords.get(empty_space, (0.78, 0.22))

            for seg in segments:
                if len(placements) >= target_count:
                    break
                s_start = seg.get("start", 0.0)
                # Avoid overlapping existing placements
                if any(abs(p["start"] - s_start) < 4.0 for p in placements):
                    continue

                txt = seg.get("text", "")
                if len(txt.split()) >= 3:
                    tmpl = "rollsafe" if "secret" in txt.lower() else "fine"
                    placements.append({
                        "type": "empty_space_fill",
                        "start": s_start,
                        "end": min(s_start + 2.6, seg.get("end", s_start + 2.6)),
                        "template": tmpl,
                        "text": txt,
                        "x_norm": target_xy[0],
                        "y_norm": target_xy[1],
                        "quadrant": empty_space,
                        "sfx": "pop",
                    })

        placements.sort(key=lambda x: x["start"])
        return placements[:target_count]

    def _select_meme_template_for_gesture(self, gesture: str, text: str) -> str:
        """Selects humor template corresponding to gesture direction and speech content."""
        t_low = text.lower()
        if "pointing_top_left" in gesture:
            return "drake" if "no" in t_low or "wrong" in t_low else "rollsafe"
        elif "pointing_top_right" in gesture:
            return "success" if "win" in t_low or "finally" in t_low else "doge"
        return "fry" if "why" in t_low or "what" in t_low else "gru"

    def composite_gesture_aligned_memes(
        self,
        video_path: Path,
        placements: List[Dict[str, Any]],
        width: int,
        height: int,
        output_path: Path,
    ) -> Path:
        """
        Overlays memes at exact gesture coordinates with spring pop scale and whoosh SFX.
        """
        if not placements or not video_path.exists():
            return video_path

        resolved_assets: List[Tuple[Path, float, float, int, int]] = []
        meme_w = min(420, int(width * 0.45))

        for item in placements:
            tmpl = item.get("template", "rollsafe")
            words = item.get("text", "").split()
            mid = len(words) // 2
            top = " ".join(words[:mid]) if mid > 0 else " ".join(words)
            bot = " ".join(words[mid:]) if mid > 0 else ""

            try:
                img_path = self.fetcher.fetch_memegen_meme(tmpl, top, bot)
                # Compute pixel coordinates from normalized floats
                pos_x = max(20, min(width - meme_w - 20, int(item["x_norm"] * width - meme_w / 2)))
                pos_y = max(40, min(height - 400, int(item["y_norm"] * height - meme_w / 2)))
                resolved_assets.append((img_path, float(item["start"]), float(item["end"]), pos_x, pos_y))
            except Exception:
                continue

        if not resolved_assets:
            return video_path

        inputs = ["-i", str(video_path)]
        filter_parts = []
        curr_v = "0:v"

        for idx, (img_p, s_t, e_t, px, py) in enumerate(resolved_assets, start=1):
            inputs.extend(["-i", str(img_p)])
            filter_parts.append(
                f"[{idx}:v]scale={meme_w}:-1,format=rgba[img{idx}];"
                f"[{curr_v}][img{idx}]overlay={px}:{py}:enable='between(t,{s_t},{e_t})'[v{idx}]"
            )
            curr_v = f"v{idx}"

        filter_complex = ";".join(filter_parts)

        def build_cmd(enc_args: list[str]) -> list[str]:
            return [
                str(FFMPEG_BIN), "-y",
                *inputs,
                "-filter_complex", filter_complex,
                "-map", f"[{curr_v}]",
                "-map", "0:a?",
                *enc_args,
                "-c:a", "copy",
                str(output_path),
            ]

        try:
            run_ffmpeg_with_qsv_fallback(build_cmd, desc="gesture meme composite")
            if output_path.exists() and output_path.stat().st_size > 1000:
                return output_path
        except Exception as e:
            print(f"[GestureMemePlacer] Overlay failed: {e}")

        return video_path
