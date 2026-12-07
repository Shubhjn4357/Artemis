"""
Story Animation & Dual-Screen Transact Engine for ArtemisStudio.
Detects narrative storytelling arcs in spoken audio and synthesizes
dual-screen vertical layouts with story animations on top and speaker on bottom.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np

from src.auto_cut import get_video_dimensions
from src.config import ASSETS_DIR, FFMPEG_BIN, WORKSPACE_DIR
from utils.hw_accel import run_ffmpeg_with_qsv_fallback

STORY_KEYWORDS = [
    "story", "once upon a time", "imagine", "what happened", "years ago",
    "suddenly", "believe it or not", "true story", "case study", "lesson learned",
    "the reason why", "secret behind", "how it started", "flashback"
]


class StoryAnimationEngine:
    """Manages story arc detection and dual-screen animation stacking."""

    def detect_story_arc(self, transcript_data: dict) -> Tuple[bool, List[Dict[str, Any]]]:
        """
        Scans transcript segments for storytelling narrative cues.
        
        Returns:
            Tuple[bool, List[Dict[str, Any]]]: (is_story, detected_story_moments)
        """
        segments = transcript_data.get("segments", [])
        story_moments = []

        for seg in segments:
            txt = seg.get("text", "").lower()
            for kw in STORY_KEYWORDS:
                if kw in txt:
                    story_moments.append({
                        "start": seg.get("start", 0.0),
                        "end": seg.get("end", seg.get("start", 0.0) + 4.0),
                        "keyword": kw,
                        "text": seg.get("text", ""),
                    })
                    break

        is_story = len(story_moments) >= 1 or len(segments) > 10
        return is_story, story_moments

    def ensure_story_visual_card(
        self,
        headline: str,
        subtitle: str,
        output_path: Path,
        width: int = 1080,
        height: int = 960,
    ) -> Path:
        """Generates a high-contrast animated aesthetic story canvas card."""
        img = np.zeros((height, width, 3), dtype=np.uint8)

        # Gradient dark blue/purple background
        y_coords = np.linspace(0, 1, height)[:, None]
        c_top = np.array([25, 15, 45], dtype=np.float32)
        c_bot = np.array([10, 8, 20], dtype=np.float32)
        bg = (1.0 - y_coords) * c_top + y_coords * c_bot
        img = bg.astype(np.uint8)

        # Border and divider
        cv2.rectangle(img, (24, 24), (width - 24, height - 24), (255, 200, 0), 4)

        # Text labels
        cv2.putText(
            img, "STORY MODE", (50, 110),
            cv2.FONT_HERSHEY_DUPLEX, 1.4, (255, 215, 0), 3, cv2.LINE_AA
        )
        # Headline wrap
        cv2.putText(
            img, headline[:35], (50, 240),
            cv2.FONT_HERSHEY_DUPLEX, 1.8, (255, 255, 255), 4, cv2.LINE_AA
        )
        if len(headline) > 35:
            cv2.putText(
                img, headline[35:70], (50, 320),
                cv2.FONT_HERSHEY_DUPLEX, 1.6, (255, 255, 255), 3, cv2.LINE_AA
            )

        cv2.putText(
            img, subtitle[:55], (50, 440),
            cv2.FONT_HERSHEY_SIMPLEX, 1.1, (200, 200, 220), 2, cv2.LINE_AA
        )

        cv2.imwrite(str(output_path), img)
        return output_path

    def compose_dual_screen(
        self,
        speaker_video: Path,
        top_asset_path: Path,
        output_path: Path,
        target_w: int = 1080,
        target_h: int = 1920,
    ) -> Path:
        """
        Stacks story animation on top (1080x960) and reframed speaker on bottom (1080x960).
        """
        half_h = target_h // 2
        src_w, src_h = get_video_dimensions(speaker_video)
        crop_w = int(round(src_h * (float(target_w) / half_h)))
        crop_w = crop_w - (crop_w % 2)
        crop_x = max(0, int((src_w - crop_w) / 2))

        # Check if top asset is image or video
        is_img = top_asset_path.suffix.lower() in [".png", ".jpg", ".jpeg"]
        input_args = ["-i", str(speaker_video)]
        if is_img:
            input_args.extend(["-loop", "1", "-i", str(top_asset_path)])
        else:
            input_args.extend(["-stream_loop", "-1", "-i", str(top_asset_path)])

        vf = (
            f"[1:v]scale={target_w}:{half_h}:force_original_aspect_ratio=increase,crop={target_w}:{half_h}[top];"
            f"[0:v]crop={crop_w}:{src_h}:{crop_x}:0,scale={target_w}:{half_h}:flags=lanczos[bottom];"
            f"[top][bottom]vstack=inputs=2,drawbox=y={half_h-2}:color=black@0.9:width={target_w}:height=4:t=fill[v_out]"
        )

        def build_cmd(enc_args: list[str]) -> list[str]:
            return [
                str(FFMPEG_BIN), "-y",
                *input_args,
                "-filter_complex", vf,
                "-map", "[v_out]",
                "-map", "0:a?",
                *enc_args,
                "-c:a", "copy",
                "-shortest",
                str(output_path),
            ]

        try:
            run_ffmpeg_with_qsv_fallback(build_cmd, desc="dual screen story animation")
            if output_path.exists() and output_path.stat().st_size > 1000:
                return output_path
        except Exception as e:
            print(f"[StoryAnimationEngine] Dual screen compose failed: {e}")

        return speaker_video
