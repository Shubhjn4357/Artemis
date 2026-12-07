"""
Phase F-G: Separate Lip-Sync Providers (Modes A-D), Subject-Aware Compositing Layers,
and GLSL Shader / Caption Registry metadata.
"""

from __future__ import annotations

import os
from typing import Any, Dict, List

SHADER_PRESETS: List[Dict[str, Any]] = [
    {"id": "neon_glow", "name": "Neon Glow", "family": "futuristic", "uniforms": ["uIntensity", "uColor", "uSpeed", "uTime"]},
    {"id": "holographic", "name": "Holographic Scan", "family": "futuristic", "uniforms": ["uIntensity", "uColor", "uSpeed", "uTime"]},
    {"id": "rgb_split", "name": "RGB Chromatic Split", "family": "kinetic", "uniforms": ["uIntensity", "uDirection", "uTime"]},
    {"id": "scanlines", "name": "CRT Scanlines", "family": "technical", "uniforms": ["uIntensity", "uSpeed", "uTime"]},
    {"id": "liquid_wave", "name": "Liquid Distortion", "family": "cinematic", "uniforms": ["uIntensity", "uSpeed", "uSeed", "uTime"]},
    {"id": "gradient_sweep", "name": "Animated Gradient Sweep", "family": "editorial", "uniforms": ["uColor", "uSpeed", "uTime"]},
]

CAPTION_STYLE_FAMILIES: Dict[str, Dict[str, Any]] = {
    "minimal": {"font": "Inter", "shader": "none", "highlight": False},
    "kinetic": {"font": "Outfit", "shader": "rgb_split", "highlight": True},
    "cinematic": {"font": "Playfair Display", "shader": "gradient_sweep", "highlight": False},
    "documentary": {"font": "Merriweather", "shader": "none", "highlight": False},
    "social": {"font": "Bricolage Grotesque", "shader": "neon_glow", "highlight": True},
    "technical": {"font": "JetBrains Mono", "shader": "scanlines", "highlight": True},
    "futuristic": {"font": "Space Grotesk", "shader": "holographic", "highlight": True},
    "editorial": {"font": "Instrument Serif", "shader": "gradient_sweep", "highlight": False},
}

MOTION_GRAPHICS_SKILL_TREE: Dict[str, Dict[str, Any]] = {
    "master": {"skill": "motion-graphics-pro", "path": ".agents/skills/motion-graphics-pro/SKILL.md", "focus": "Antigravity/Gemini pure renderAt(t), closed-form springs, contact-sheet review"},
    "cinematic_effects": {"skill": "cinematic-effects-engine", "path": ".agents/skills/cinematic-effects-engine/SKILL.md", "focus": "Dynamic cut-synced multi-beat editing, 7 effect families, clean subject-matte occlusion"},
    "awesomeclaude": {"skill": "awesomeclaude-motion-graphics", "path": ".agents/skills/awesomeclaude-motion-graphics/SKILL.md", "focus": "All 17 AwesomeClaude motion graphics styles, rules, palettes, and customizable templates"},
    "ui_morph": {"skill": "mg-ui-morph", "path": ".agents/skills/mg-ui-morph/SKILL.md", "focus": "Dribbble 1-shape UI morph, 120 BPM beat-grid, edge-split springs, tmix blur"},
    "editorial_comic": {"skill": "mg-editorial-comic", "path": ".agents/skills/mg-editorial-comic/SKILL.md", "focus": "Risograph comic, dry-brush ink, watercolor storybook, torn-paper collage"},
    "pixel_tech": {"skill": "mg-pixel-tech", "path": ".agents/skills/mg-pixel-tech/SKILL.md", "focus": "Pixel-art MNIST neural net, retro PC-98, formal logic proof, Swiss web scroll"},
    "launch_film": {"skill": "mg-launch-film", "path": ".agents/skills/mg-launch-film/SKILL.md", "focus": "Tech launch benchmark grid, Da Vinci sketch-to-SVG, DfeqVDfRVSu frame-shrink"},
    "kinetic_type": {"skill": "motion-graphics-kinetic-type", "path": ".agents/skills/motion-graphics-kinetic-type/SKILL.md", "focus": "3-tier morph lockups, depth-behind-subject masking"},
    "code_film": {"skill": "motion-graphics-code-film", "path": ".agents/skills/motion-graphics-code-film/SKILL.md", "focus": "HyperFrames deterministic Canvas/SVG Playwright+FFmpeg"},
    "remotion": {"skill": "motion-graphics-remotion", "path": ".agents/skills/motion-graphics-remotion/SKILL.md", "focus": "React/TypeScript programmatic motion in remotion-studio"},
    "openmontage": {"skill": "motion-graphics-openmontage", "path": ".agents/skills/motion-graphics-openmontage/SKILL.md", "focus": "Drop/stack/flip/slide cards, UI cursor & whip-slide"},
    "oversimplified_science": {"skill": "oversimplified-science", "path": ".agents/skills/oversimplified-science/SKILL.md", "focus": "10-min 16:9 8-part stitched OverSimplified Science explainers"},
    "editing_pack": {"skill": "claude-editing-skills", "path": "external_repos/claude-editing-skills", "focus": "behind-the-person, explainer, orbit-reel, picture-stack, ranking-list, scene-switch, shape-shift, split-screen, storytelling, trial-reels, visual-notes"},
}


def list_lip_sync_providers() -> List[Dict[str, Any]]:
    """Distinguish the 4 separate lip-sync processing modes (A-D)."""
    return [
        {"mode": "caption_sync", "name": "Mode A: Caption Synchronization", "available": True, "description": "Word-level timestamp highlighting synced to speech"},
        {"mode": "viseme_2d", "name": "Mode B: 2D Character Viseme Sync", "available": True, "description": "Phoneme-to-viseme 2D mouth shapes, jaw, blink, and expression"},
        {"mode": "rigged_3d", "name": "Mode C: 3D Character Blendshapes", "available": True, "description": "Three.js rigged character jaw & viseme weights"},
        {"mode": "photoreal_face", "name": "Mode D: Photorealistic Face (MuseTalk)", "available": bool(os.environ.get("MUSETALK_API_URL")), "description": "Configurable audio-driven face lip-sync provider (requires MUSETALK_API_URL)"},
    ]


def plan_subject_aware_compositing(
    subject_positions: List[Dict[str, float]],
    has_stickers: bool = True,
    has_3d_title: bool = True,
) -> Dict[str, Any]:
    """
    Build 5-layer depth compositing plan & face-aware caption safe zones.
    Layer 5: Foreground tracked object -> Layer 4: Foreground subject -> Layer 3: 3D title
    -> Layer 2: Background sticker/object -> Layer 1: Original footage.
    """
    caption_zone = "bottom_safe"
    if subject_positions:
        face = subject_positions[0]
        if face.get("y", 0.3) > 0.55:
            caption_zone = "top_safe"
        elif face.get("x", 0.5) < 0.35:
            caption_zone = "right_beside_speaker"

    layers = [
        {"layer": 1, "role": "original_footage", "visible": True},
        {"layer": 2, "role": "background_sticker_or_broll", "visible": has_stickers},
        {"layer": 3, "role": "animated_3d_title", "visible": has_3d_title},
        {"layer": 4, "role": "foreground_segmented_subject", "visible": bool(subject_positions) or True},
        {"layer": 5, "role": "foreground_tracked_object", "visible": has_stickers},
    ]
    return {"layers": layers, "caption_safe_zone": caption_zone, "avoid_face_overlap": True}
